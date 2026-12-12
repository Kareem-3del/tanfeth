import { Inject, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { AiClient } from '../../../shared/infrastructure/ai';
import { similarity } from '../../../shared/domain/arabic';
import { ClassificationRow, ProductRow, SuggestionRow } from '../../../shared/infrastructure/orm-entities';

interface Proposal { name?: string; classificationCode?: string | null; reason?: string; confidence?: number }

/**
 * AI cleaning for products created from raw lines: a tidy canonical name and a
 * UNSPSC commodity code chosen from retrieved candidates (RAG over the unified
 * classification guide). Output is a suggestion a person accepts (R-03); it is
 * never applied on its own. Without a model, the best text match from the
 * guide is proposed instead, marked as a rule.
 */
@Injectable()
export class AiCleaningService {
  private readonly log = new Logger('AiCleaning');
  private queue = new Set<string>();
  private running = false;

  constructor(@Inject(DataSource) private readonly db: DataSource, @Inject(AiClient) private readonly ai: AiClient) {}

  enqueueProducts(ids: string[]) {
    ids.forEach((id) => this.queue.add(id));
    void this.drain();
  }

  private async drain() {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.size) {
        const [id] = this.queue;
        this.queue.delete(id);
        await this.proposeFor(id).catch((e) => this.log.warn(`product ${id}: ${(e as Error).message}`));
      }
    } finally {
      this.running = false;
    }
  }

  async proposeFor(productId: string) {
    const product = await this.db.getRepository(ProductRow).findOneBy({ id: productId });
    if (!product || product.classificationCode || product.createdBy !== 'rule') return;
    const already = await this.db.getRepository(SuggestionRow).countBy({ productId, type: 'new_product' });
    if (already) return;

    const candidates: Array<ClassificationRow & { score: number }> = await this.db.query(
      `SELECT code, title_ar AS "titleAr", title_en AS "titleEn", level, word_similarity(title_norm, $1) AS score
         FROM classifications WHERE level = 'commodity' AND title_norm % $1
        ORDER BY word_similarity(title_norm, $1) DESC LIMIT 8`, [product.nameNorm]);
    if (!candidates.length && !this.ai.available) return;

    let proposal: Proposal | null = null;
    let createdBy: 'ai' | 'rule' = 'rule';
    if (this.ai.available) {
      proposal = await this.ai.askJson<Proposal>(
        'You clean Saudi government procurement line items. Given a raw Arabic line and candidate UNSPSC commodity codes from the unified procurement classification guide, return {"name": short canonical Arabic product name keeping size/spec/scope words (توريد/تركيب), "classificationCode": one candidate code or null if none fits, "reason": one short Arabic sentence, "confidence": 0..1}. Never invent a code that is not in the list.',
        JSON.stringify({ line: product.name, unit: product.unit, candidates: candidates.map((c) => ({ code: c.code, title: c.titleAr })) }),
      );
      if (proposal && proposal.classificationCode && !candidates.some((c) => c.code === proposal!.classificationCode)) proposal.classificationCode = null;
      if (proposal) createdBy = 'ai';
    }
    // Rule fallback: only a close two-way match. A short guide title found inside a long
    // line («قاعة محاضرات» in a chair's description) is not the line's commodity.
    const best = candidates.map((c) => ({ c, s: similarity(product.name, c.titleAr) })).sort((a, b) => b.s - a.s)[0];
    if (!proposal && best && best.s >= 0.5)
      proposal = { name: product.name, classificationCode: best.c.code, reason: 'أقرب عنوان في دليل التصنيف الموحد (مطابقة نصية)', confidence: best.s };
    if (!proposal) return;

    const repo = this.db.getRepository(SuggestionRow);
    await repo.save(repo.create({
      type: 'new_product',
      productId,
      createdBy,
      confidence: proposal.confidence ?? null,
      data: {
        name: proposal.name ?? product.name,
        classificationCode: proposal.classificationCode ?? null,
        classificationTitle: candidates.find((c) => c.code === proposal!.classificationCode)?.titleAr ?? null,
        reason: proposal.reason ?? null,
      },
    }));
  }
}
