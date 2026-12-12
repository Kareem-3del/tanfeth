'use client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';

import { fmtInt, fmtMoney } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { ProductDetail } from '@/lib/types';
import { tokens } from '@/theme/theme';
import { BarList } from './charts';
import { REGION_LIST } from './region-list';
import { RegionMap, type CityDatum, type RegionDatum } from './region-map';

export const pctSigned = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x * 100).toFixed(1)}٪`;

/**
 * One product on the map: its median contract price in each region and how far that sits
 * from its national median (+% dearer, −% cheaper). Regions without contracts for it are hatched.
 */
export function ProductRegionView({ p, showName = true }: { p: ProductDetail; showName?: boolean }) {
  const t = useT('regionView');
  const view = useMemo(() => {
    const prices = p.observations.filter((o) => o.kind === 'contract' && o.unitPrice && !o.excluded).map((o) => o.unitPrice!).sort((a, b) => a - b);
    const national = prices.length ? prices[Math.floor(prices.length / 2)] : null;
    const by = new Map(p.regions.filter((r) => r.median !== null).map((r) => [r.code, r]));
    const rows = REGION_LIST.map(({ code, name }) => {
      const r = by.get(code);
      return { code, name: r?.name ?? name, value: r?.median ?? null, n: r?.n ?? 0, diff: r?.median && national ? r.median / national - 1 : null };
    });
    const cities = (p.cities ?? []).filter((c) => c.median !== null).map((c) => ({
      name: c.city,
      value: national ? pctSigned((c.median as number) / national - 1) : fmtMoney(c.median, 0),
      label2: fmtMoney(c.median, 0),
      sub: t('deals', { n: fmtInt(c.n) }),
    }));
    const cityRows = (p.cities ?? []).filter((c) => c.median !== null)
      .map((c) => ({ city: c.city, median: c.median as number, n: c.n, diff: national ? (c.median as number) / national - 1 : null }))
      .sort((a, b) => (b.diff ?? 0) - (a.diff ?? 0));
    return { national, count: prices.length, rows, cities, cityRows };
  }, [p]);
  const unit = p.product.unitLabel ? ` / ${p.product.unitLabel}` : '';

  if (!view.rows.some((r) => r.diff !== null)) return <Typography sx={{ color: tokens.muted, fontSize: 14 }}>{t('noRegions')}</Typography>;
  return (
    <RegionCompare
      rows={view.rows.map((r) => ({ code: r.code, name: r.name, diff: r.diff, amount: r.value, sub: t('deals', { n: fmtInt(r.n) }) }))}
      amountFormat={(v) => fmtMoney(v, 0)}
      cities={view.cities}
      extra={view.cityRows.length > 0 && (
        <Box>
          <Typography sx={{ fontSize: 12.5, color: tokens.muted, mb: 1 }}>{t('cities')}</Typography>
          <BarList
            rows={view.cityRows.map((c) => ({ key: c.city, label: c.city, sub: `${fmtMoney(c.median, 0)} · ${t('deals', { n: fmtInt(c.n) })}`, value: Math.abs(c.diff ?? 0), display: c.diff === null ? fmtMoney(c.median, 0) : pctSigned(c.diff), color: (c.diff ?? 0) > 0 ? tokens.up : tokens.down }))}
            format={pctSigned}
          />
        </Box>
      )}
      header={(
        <>
          {showName && <Box component={Link} href={`/products/${p.product.id}`} sx={{ display: 'block', mb: 1, fontSize: 16, fontWeight: 500, color: tokens.ink, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>{p.product.name}</Box>}
          <Typography sx={{ fontSize: 11.5, color: tokens.muted }}>{t('national')}</Typography>
          <Typography className="mono" sx={{ fontSize: 17, fontWeight: 500 }}>{fmtMoney(view.national, 0)}<Box component="span" sx={{ fontSize: 12, color: tokens.faint }}>{unit}</Box></Typography>
          <Typography sx={{ fontSize: 11, color: tokens.faint }}>{t('deals', { n: fmtInt(view.count) })}</Typography>
        </>
      )}
      rankTitle={t('rank')}
    />
  );
}

/**
 * The layout every "compare across regions" view shares: the map coloured by +/−% against a
 * national reference, a header card, the selected region's figures, and a ranking.
 */
export function RegionCompare({ rows, amountFormat, header, rankTitle, cities, extra }: {
  rows: Array<{ code: string; name: string; diff: number | null; amount: number | null; sub?: ReactNode }>;
  amountFormat: (v: number) => string; header: ReactNode; rankTitle: ReactNode; cities?: CityDatum[]; extra?: ReactNode;
}) {
  const t = useT('regionView');
  const [sel, setSel] = useState<string | null>(null);
  const ranked = rows.filter((r) => r.diff !== null).sort((a, b) => (b.diff ?? 0) - (a.diff ?? 0));
  const current = rows.find((r) => r.code === sel && r.diff !== null) ?? [...ranked].sort((a, b) => Math.abs(a.diff ?? 0) - Math.abs(b.diff ?? 0))[0];
  const data: RegionDatum[] = rows.map((r) => ({ code: r.code, name: r.name, value: r.diff, label2: r.amount !== null ? amountFormat(r.amount) : undefined, sub: r.sub }));
  return (
    <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.4fr) minmax(0, 1fr)' } }}>
      <RegionMap data={data} cities={cities} format={pctSigned} scale="diverging" center={0} selected={current?.code ?? null} onSelect={setSel} legend={{ low: t('cheaper'), mid: t('mid'), high: t('dearer') }} />
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ p: 2, borderRadius: '12px', bgcolor: tokens.paper, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2 }}>
          <Box>{header}</Box>
          {current && current.amount !== null && current.diff !== null && (
            <Box>
              <Typography sx={{ fontSize: 11.5, color: tokens.muted }}>{current.name}</Typography>
              <Typography className="mono" sx={{ fontSize: 17, fontWeight: 500 }}>{amountFormat(current.amount)}</Typography>
              <Typography sx={{ fontSize: 12.5, fontWeight: 500, color: current.diff > 0 ? tokens.up : tokens.down }}><Box component="span" className="mono" dir="ltr" sx={{ unicodeBidi: 'isolate' }}>{pctSigned(current.diff)}</Box> {t('vsNational')}</Typography>
            </Box>
          )}
        </Box>
        <Box>
          <Typography sx={{ fontSize: 12.5, color: tokens.muted, mb: 1 }}>{rankTitle}</Typography>
          <BarList
            rows={ranked.map((r) => ({ key: r.code, label: r.name, sub: r.amount !== null ? amountFormat(r.amount) : undefined, value: Math.abs(r.diff ?? 0), display: pctSigned(r.diff ?? 0), color: (r.diff ?? 0) > 0 ? tokens.up : tokens.down }))}
            format={pctSigned}
          />
        </Box>
        {extra}
      </Box>
    </Box>
  );
}
