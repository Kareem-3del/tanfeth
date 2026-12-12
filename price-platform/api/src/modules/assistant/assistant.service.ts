import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { coverage, headIn, normalizeArabic, tokens } from '../../shared/domain/arabic';
import { canonicalUnit } from '../../shared/domain/units';
import { DomainError } from '../../shared/domain/errors';
import { REGIONS, regionOf } from '../../shared/domain/regions';
import { AiClient } from '../../shared/infrastructure/ai';
import { PricingService } from '../pricing/application/pricing.service';

const QUESTION_WORDS = new Set(['كم', 'ما', 'ماهو', 'ماهي', 'هو', 'هي', 'سعر', 'اسعار', 'متوقع', 'توقع', 'تكلفه', 'بكم', 'منطقه', 'مدينه', 'الان', 'حاليا', 'عام', 'قادم', 'سنه', 'يكون', 'عن', 'كام', 'قيمه', 'تقديريه', 'شراء', 'نشتري']);

/**
 * "Ask about a price": retrieval over our own products and deals, then a
 * written answer. Every number in the answer comes from the platform's model
 * (the retrieved facts), never from the language model — it may only phrase
 * and cite them. Without a model a plain template answer is returned.
 */
@Injectable()
export class AssistantService {
  constructor(
    @Inject(DataSource) private readonly db: DataSource,
    @Inject(PricingService) private readonly pricing: PricingService,
    @Inject(AiClient) private readonly ai: AiClient,
  ) {}

  private detectRegion(q: string): string | null {
    const n = normalizeArabic(q);
    for (const r of REGIONS) for (const c of [r.name, ...r.cities]) if (n.includes(normalizeArabic(c)) && normalizeArabic(c).length > 2) return r.code;
    return regionOf(n);
  }

  async ask(question: string) {
    const q = (question ?? '').trim();
    if (q.length < 3 || q.length > 500) throw new DomainError('validation', 'Question must be 3–500 characters');
    const region = this.detectRegion(q);
    // Content words only: drop question words, place names and units, then rank products
    // by how much of what was asked they contain.
    const placeWords = new Set(REGIONS.flatMap((r) => [r.name, ...r.cities]).flatMap((c) => tokens(c)));
    const content = tokens(q).filter((t) => !QUESTION_WORDS.has(t) && !placeWords.has(t) && !canonicalUnit(t)?.match(/^(m|m2|m3|ton|kg|l|km)$/));
    const text = content.join(' ');
    if (!text) return { question: q, region, answer: 'حدّد اسم المنتج أو البند في سؤالك.', generatedBy: 'template' as const, facts: [] };
    const pool = await this.pricing.allProducts();
    const rows = pool
      .filter((p) => headIn(text, p.name))
      .map((p) => ({ ...p, score: coverage(p.name, text) + 0.5 * coverage(text, p.name) }))
      .filter((p) => p.score >= 0.6)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const est = rows.length ? await this.pricing.estimate({ lines: rows.map((r) => ({ productId: r.id })), region }) : null;
    const facts = (est?.lines ?? []).filter((l) => l.forecast?.unitPrice).map((l, i) => ({
      ref: i + 1,
      product: l.product?.name,
      unit: l.product?.unitLabel,
      expectedUnitPrice: Math.round(l.forecast!.unitPrice!.p50 * 100) / 100,
      range: [Math.round(l.forecast!.unitPrice!.p10), Math.round(l.forecast!.unitPrice!.p90)],
      typicalOffer: l.forecast!.offers ? Math.round(l.forecast!.offers.typical) : null,
      confidence: l.forecast!.confidence,
      basis: l.forecast!.basis,
      deals: l.forecast!.evidence.observations,
      newestDeal: l.forecast!.evidence.newest,
      productId: l.product?.id,
    }));

    let answer: string | null = null;
    let generatedBy: 'ai' | 'template' = 'template';
    if (facts.length && this.ai.available) {
      answer = await this.ai.ask(
        'أنت محلل أسعار في منصة أسعار المشتريات الحكومية السعودية. أجب بالعربية الفصحى المبسطة في 2–4 جمل. استخدم الأرقام الواردة في الحقائق فقط ولا تخترع رقمًا، واذكر رقم المرجع بين قوسين مثل [1]. اذكر درجة الثقة. العملة تكتب بالرمز ⃁ بعد الرقم. إن لم تجب الحقائق عن السؤال فقل ذلك صراحة.',
        JSON.stringify({ question: q, region: region ? REGIONS.find((r) => r.code === region)?.name : null, facts }),
      );
      if (answer) generatedBy = 'ai';
    }
    if (!answer)
      answer = facts.length
        ? facts.map((f) => `${f.product}: السعر المتوقع ${f.expectedUnitPrice.toLocaleString('ar-SA-u-nu-latn')} ⃁ لكل ${f.unit ?? 'وحدة'} (المدى ${f.range[0].toLocaleString('ar-SA-u-nu-latn')}–${f.range[1].toLocaleString('ar-SA-u-nu-latn')}) — ثقة ${f.confidence === 'high' ? 'عالية' : f.confidence === 'medium' ? 'متوسطة' : 'منخفضة'}، من ${f.deals} رصدة [${f.ref}].`).join('\n')
        : 'لم أجد منتجًا مطابقًا في بيانات المنصة. جرّب اسم البند كما يرد في جدول الكميات.';
    return { question: q, region, answer, generatedBy, facts };
  }
}
