import { createHash } from 'node:crypto';

/**
 * The feed contract (docs/FEED-CONTRACT.md), parsed defensively: a deployment
 * on an older Tanfeeth may send nulls anywhere, but never a draft contract.
 */

export const APPROVED_STATUSES = ['ongoing', 'suspended', 'completed', 'closed', 'expired'] as const;

export interface CatalogRef { externalId: string | null; name: string | null; unit: string | null; classificationCode: string | null; category: string | null }
export interface FeedLine { externalId: string | null; description: string; unit: string | null; quantity: number | null; unitPrice: number | null; catalogItem: CatalogRef | null }
export interface FeedParty { name: string | null; unifiedNumber: string | null; crNumber: string | null }
export interface FeedOffer { externalId: string; bidder: FeedParty; awarded: boolean; totalValue: number | null; submittedAt: string | null; lines: FeedLine[] }

export interface FeedPayload {
  feedVersion: 1;
  source: { entityName: string | null; city: string | null };
  contract: {
    externalId: string; number: string | null; title: string; status: string;
    contractDate: string | null; startDate: string | null; endDate: string | null; value: number | null;
    department: string | null; city: string | null; activity: string | null; competitionExternalId: string | null;
    contractor: FeedParty; updatedAt: string | null;
  };
  lines: FeedLine[];
  offers: FeedOffer[];
  estimate: { totalValue: number | null; date: string | null; lines: FeedLine[] };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null);
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};
const date = (v: unknown): string | null => {
  const s = str(v);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};
const party = (v: unknown): FeedParty => {
  const o = isObj(v) ? v : {};
  return { name: str(o.name), unifiedNumber: str(o.unifiedNumber), crNumber: str(o.crNumber) };
};
const catalogRef = (v: unknown): CatalogRef | null => {
  if (!isObj(v)) return null;
  const code = str(v.classificationCode)?.replace(/\D/g, '') ?? null;
  return { externalId: str(v.externalId), name: str(v.name), unit: str(v.unit), classificationCode: code && code.length === 8 ? code : null, category: str(v.category) };
};
const lines = (v: unknown): FeedLine[] =>
  (Array.isArray(v) ? v : [])
    .filter(isObj)
    .map((l) => ({
      externalId: str(l.externalId),
      description: str(l.description) ?? '',
      unit: str(l.unit),
      quantity: num(l.quantity),
      unitPrice: num(l.unitPrice),
      catalogItem: catalogRef(l.catalogItem),
    }))
    .filter((l) => l.description);

export class PayloadError extends Error {
  constructor(public readonly problems: string[]) {
    super(problems.join('; '));
  }
}

export function parseFeedPayload(body: unknown): FeedPayload {
  const problems: string[] = [];
  if (!isObj(body)) throw new PayloadError(['body must be a JSON object']);
  if (body.feedVersion !== 1) problems.push('feedVersion must be 1');
  const c = isObj(body.contract) ? body.contract : null;
  if (!c) throw new PayloadError([...problems, 'contract is required']);
  const externalId = str(c.externalId);
  const status = str(c.status);
  if (!externalId) problems.push('contract.externalId is required');
  if (!status || !(APPROVED_STATUSES as readonly string[]).includes(status))
    problems.push(`contract.status must be one of ${APPROVED_STATUSES.join(', ')} (got ${status ?? 'nothing'}) — drafts and cancelled contracts are not accepted`);
  if (problems.length) throw new PayloadError(problems);

  const src = isObj(body.source) ? body.source : {};
  const est = isObj(body.estimate) ? body.estimate : {};
  return {
    feedVersion: 1,
    source: { entityName: str(src.entityName), city: str(src.city) },
    contract: {
      externalId: externalId!,
      number: str(c.number),
      title: str(c.title) ?? '—',
      status: status!,
      contractDate: date(c.contractDate),
      startDate: date(c.startDate),
      endDate: date(c.endDate),
      value: num(c.value),
      department: str(c.department),
      city: str(c.city),
      activity: str(c.activity),
      competitionExternalId: str(c.competitionExternalId),
      contractor: party(c.contractor),
      updatedAt: str(c.updatedAt),
    },
    lines: lines(body.lines),
    offers: (Array.isArray(body.offers) ? body.offers : []).filter(isObj).map((o, i) => ({
      externalId: str(o.externalId) ?? `offer-${i + 1}`,
      bidder: party(o.bidder),
      awarded: o.awarded === true,
      totalValue: num(o.totalValue),
      submittedAt: date(o.submittedAt),
      lines: lines(o.lines),
    })),
    estimate: { totalValue: num(est.totalValue), date: date(est.date), lines: lines(est.lines) },
  };
}

/** Hash of what matters (not `sentAt`): an unchanged contract is not reprocessed. */
export function payloadHash(p: FeedPayload): string {
  return createHash('sha256').update(JSON.stringify(p)).digest('hex');
}
