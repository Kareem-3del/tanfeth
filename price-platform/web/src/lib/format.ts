/** Latin digits in Arabic text, like the rest of Tanfeeth. Currency is the riyal sign U+20C1. */
const LOCALE = 'ar-SA-u-nu-latn';
export const RIYAL = '⃁';

const nf = (opts: Intl.NumberFormatOptions) => new Intl.NumberFormat(LOCALE, opts);
const money0 = nf({ maximumFractionDigits: 0 });
const money2 = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = nf({ maximumFractionDigits: 0 });
const compact = nf({ notation: 'compact', maximumFractionDigits: 1 });

export const fmtMoney = (v: number | null | undefined, digits?: 0 | 2): string => {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const f = digits === 0 || (digits === undefined && Math.abs(v) >= 1000) ? money0 : money2;
  return `${f.format(v)} ${RIYAL}`;
};
export const fmtCompactMoney = (v: number | null | undefined): string =>
  v === null || v === undefined ? '—' : `${compact.format(v)} ${RIYAL}`;
export const fmtInt = (v: number | null | undefined): string => (v === null || v === undefined ? '—' : int.format(v));
export const fmtPct = (v: number | null | undefined, signed = true): string => {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const s = nf({ maximumFractionDigits: 1, signDisplay: signed ? 'exceptZero' : 'auto' }).format(v * 100);
  return `${s}٪`;
};
export const fmtFactor = (v: number): string => `×${nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`;
export const fmtDate = (v: string | Date | null | undefined): string =>
  v ? new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(v)) : '—';
export const fmtMonth = (v: string | Date | null | undefined): string =>
  v ? new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'long' }).format(new Date(v)) : '—';
export const fmtQuarter = (q: string): string => {
  const [y, n] = q.split('-Q');
  return `ر${n} ${y}`;
};
