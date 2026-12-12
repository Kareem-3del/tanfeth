import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { tokens } from '../../../shared/domain/arabic';
import { CONCEPT_LABELS } from '../../../shared/domain/concepts';
import { DomainError } from '../../../shared/domain/errors';
import { regionName } from '../../../shared/domain/regions';
import { UNIT_LABELS, type CanonicalUnit } from '../../../shared/domain/units';
import { canSeeNames, type Principal } from '../../auth/principal';
import { MarketCache } from './market-cache';

/**
 * The processing made visible: how many lines reached each step, why lines
 * stopped, what the model learnt, and — for one contract — every line's
 * journey from raw text to the number the model uses.
 */
@Injectable()
export class PipelineService {
  constructor(@Inject(DataSource) private readonly db: DataSource, @Inject(MarketCache) private readonly cache: MarketCache) {}

  async summary() {
    const { model, points } = await this.cache.get();
    const usable = new Set(points.map((p) => p.id));
    const [c] = await this.db.query(`
      SELECT (SELECT count(*) FROM raw_payloads) AS payloads,
             (SELECT count(*) FROM contracts) AS contracts,
             count(*) AS lines,
             count(*) FILTER (WHERE kind='contract') AS k_contract,
             count(*) FILTER (WHERE kind='offer') AS k_offer,
             count(*) FILTER (WHERE kind='estimate') AS k_estimate,
             count(*) FILTER (WHERE unit IS NOT NULL) AS unit_ok,
             count(*) FILTER (WHERE 'no_unit' = ANY(flags)) AS no_unit,
             count(*) FILTER (WHERE 'no_price' = ANY(flags)) AS no_price,
             count(*) FILTER (WHERE 'lump_sum' = ANY(flags)) AS lump_sum,
             count(*) FILTER (WHERE match_method='catalog') AS m_catalog,
             count(*) FILTER (WHERE match_method='exact') AS m_exact,
             count(*) FILTER (WHERE match_method='fuzzy') AS m_fuzzy,
             count(*) FILTER (WHERE match_method='new') AS m_new,
             count(*) FILTER (WHERE match_method='human') AS m_human,
             count(*) FILTER (WHERE 'unmatched' = ANY(flags)) AS m_unmatched,
             count(*) FILTER (WHERE 'outlier' = ANY(flags)) AS outlier,
             count(*) FILTER (WHERE 'unit_suspect' = ANY(flags)) AS unit_suspect,
             count(*) FILTER (WHERE excluded) AS excluded
        FROM observations`);
    const [r] = await this.db.query(`SELECT count(*) FILTER (WHERE status='open') AS open, count(*) FILTER (WHERE status='accepted') AS accepted,
        count(*) FILTER (WHERE status='rejected') AS rejected, count(*) FILTER (WHERE created_by='ai') AS ai, count(*) FILTER (WHERE created_by='rule') AS rule FROM suggestions`);
    const n = (v: unknown) => Number(v ?? 0);
    const names: Record<string, string> = Object.fromEntries(
      (await this.db.query(`SELECT code, title_ar FROM classifications WHERE code = ANY($1)`, [Object.keys(model.sectors)])).map((x: { code: string; title_ar: string }) => [x.code, x.title_ar]));

    const recent: Array<Record<string, unknown>> = await this.db.query(`
      SELECT c.id, c.title, c.received_at, s.name AS source, s.demo,
             count(o.id) AS lines,
             count(o.id) FILTER (WHERE o.product_id IS NOT NULL AND o.match_method <> 'new') AS linked,
             count(o.id) FILTER (WHERE o.match_method = 'new') AS created,
             count(o.id) FILTER (WHERE 'unmatched' = ANY(o.flags)) AS waiting,
             count(o.id) FILTER (WHERE o.flags && ARRAY['no_price','no_unit','lump_sum','outlier','unit_suspect']) AS flagged
        FROM contracts c JOIN sources s ON s.id = c.source_id LEFT JOIN observations o ON o.contract_id = c.id
       GROUP BY c.id, s.name, s.demo ORDER BY c.received_at DESC, c.id LIMIT 14`);

    const sector = (seg: string | null, s: (typeof model)['global']) => ({
      segment: seg, name: seg ? names[seg] ?? seg : null,
      annualTrend: s.annualTrend, trendEvidence: s.trendEvidence,
      offerPremium: Math.exp(-s.offerLogGap) - 1, estimateGap: Math.exp(s.estimateLogGap) - 1,
      quantityElasticity: s.quantityElasticity, spread: Math.exp(s.logSpread) - 1,
      regions: Object.keys(s.regionFactors).length,
    });

    return {
      stages: {
        received: { payloads: n(c.payloads), contracts: n(c.contracts) },
        lines: { total: n(c.lines), contract: n(c.k_contract), offer: n(c.k_offer), estimate: n(c.k_estimate) },
        cleaned: { unitOk: n(c.unit_ok), noUnit: n(c.no_unit), noPrice: n(c.no_price), lumpSum: n(c.lump_sum) },
        matched: { catalog: n(c.m_catalog), exact: n(c.m_exact), fuzzy: n(c.m_fuzzy), created: n(c.m_new), human: n(c.m_human), waiting: n(c.m_unmatched) },
        checked: { outlier: n(c.outlier), unitSuspect: n(c.unit_suspect), excluded: n(c.excluded) },
        model: { usable: usable.size, products: new Set(points.map((p) => p.productId)).size, sectors: Object.keys(model.sectors).length },
        review: { open: n(r.open), accepted: n(r.accepted), rejected: n(r.rejected), ai: n(r.ai), rule: n(r.rule) },
      },
      model: { global: sector(null, model.global), sectors: Object.entries(model.sectors).map(([k, s]) => sector(k, s)).sort((a, b) => b.trendEvidence - a.trendEvidence) },
      recent: recent.map((x) => ({ id: x.id, title: x.title, receivedAt: x.received_at, source: x.source, demo: x.demo, lines: n(x.lines), linked: n(x.linked), created: n(x.created), waiting: n(x.waiting), flagged: n(x.flagged) })),
    };
  }

  async trace(contractId: string, viewer: Principal) {
    const [c] = await this.db.query(`SELECT c.*, s.name AS source_name FROM contracts c JOIN sources s ON s.id = c.source_id WHERE c.id = $1`, [contractId]);
    if (!c) throw new DomainError('not_found', 'Contract not found');
    const { points } = await this.cache.get();
    const used = new Set(points.map((p) => p.id));
    const visible = canSeeNames(viewer, c.source_id);
    const rows: Array<Record<string, unknown>> = await this.db.query(`
      SELECT o.*, p.name AS product_name, p.created_by AS product_created_by
        FROM observations o LEFT JOIN products p ON p.id = o.product_id
       WHERE o.contract_id = $1 ORDER BY o.kind, o.offer_external_id NULLS FIRST, o.id`, [contractId]);
    return {
      contract: {
        id: c.id, title: visible ? c.title : null, source: visible ? c.source_name : null, status: c.status,
        contractDate: c.contract_date, region: regionName(c.region), value: c.value === null ? null : Number(c.value),
        estimateValue: c.estimate_value === null ? null : Number(c.estimate_value), biddersCount: c.bidders_count, receivedAt: c.received_at,
      },
      lines: rows.map((o) => ({
        id: o.id, kind: o.kind, awarded: o.awarded, party: visible ? o.party_name : null,
        raw: o.description_raw, normalized: o.description_norm, tokens: tokens(o.description_raw as string).map((tk) => ({ text: CONCEPT_LABELS[tk] ?? tk, concept: tk in CONCEPT_LABELS })),
        unitRaw: o.unit_raw, unit: o.unit, unitLabel: UNIT_LABELS[o.unit as CanonicalUnit] ?? null,
        quantity: o.quantity === null ? null : Number(o.quantity), unitPrice: o.unit_price === null ? null : Number(o.unit_price),
        classificationCode: o.classification_code, matchMethod: o.match_method, matchScore: o.match_score,
        productId: o.product_id, productName: o.product_name, flags: o.flags, excluded: o.excluded, reviewed: o.reviewed,
        used: used.has(o.id as string),
      })),
    };
  }
}
