'use client';
import Box from '@mui/material/Box';
import Autocomplete from '@mui/material/Autocomplete';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { BarChart } from '@mui/x-charts/BarChart';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useDeferredValue, useMemo, useState } from 'react';

import { BarList, Histogram, Legend, Meter } from '@/components/charts';
import { END } from '@/components/forecast-card';
import { LtrChart } from '@/components/ltr-chart';
import { REGION_LIST } from '@/components/region-list';
import { ProductRegionView } from '@/components/product-region-view';
import { RegionMap } from '@/components/region-map';
import { GrowBar, Reveal, Stagger, StaggerItem } from '@/components/motion';
import { ErrorNote, Loading, PageHeader, Panel, PanelTitle, SegmentBar, StatCard } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtCompactMoney, fmtDate, fmtInt, fmtMoney, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Insights, ProductDetail, ProductRow, RegionDetail } from '@/lib/types';
import { KIND_COLOR, SEG, tokens } from '@/theme/theme';

const grid = (cols: Record<string, string>) => ({ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', ...cols } });
const monthLabel = (m: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { month: 'short', year: '2-digit' }).format(new Date(`${m}-01T00:00:00`));
const pctLabel = (x: number) => `${x > 0 ? '+' : ''}${Math.round(x * 100)}٪`;

export default function InsightsPage() {
  const t = useT('insights');
  const q = useQuery({ queryKey: ['insights'], queryFn: () => api<Insights>('/insights') });
  const d = q.data;

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} lead={t('lead')} />
      <ErrorNote error={q.error} />
      {!d ? <Loading height={420} /> : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Headline d={d} />
          <Reveal><PriceMap d={d} /></Reveal>
          <Box sx={grid({ lg: 'minmax(0, 2fr) minmax(0, 1fr)' })}>
            <Reveal><Monthly d={d} /></Reveal>
            <Reveal delay={0.05}><Coverage d={d} /></Reveal>
          </Box>
          <Box sx={grid({ lg: 'repeat(2, minmax(0, 1fr))' })}>
            <Reveal inView><Kinds d={d} /></Reveal>
            <Reveal inView delay={0.05}><Spend d={d} /></Reveal>
          </Box>
          <Box sx={grid({ lg: 'repeat(2, minmax(0, 1fr))' })}>
            <Reveal inView><AwardGap d={d} /></Reveal>
            <Reveal inView delay={0.05}><OfferPremium d={d} /></Reveal>
          </Box>
          <Box sx={grid({ lg: 'repeat(2, minmax(0, 1fr))' })}>
            <Reveal inView><Regions d={d} /></Reveal>
            <Reveal inView delay={0.05}><Bidders d={d} /></Reveal>
          </Box>
          <Box sx={grid({ lg: 'minmax(0, 2fr) minmax(0, 1fr)' })}>
            <Reveal inView><TopProducts d={d} /></Reveal>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Reveal inView delay={0.05}><Freshness d={d} /></Reveal>
              <Reveal inView delay={0.1}><Review d={d} /></Reveal>
            </Box>
          </Box>
        </Box>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ headline numbers */

function Headline({ d }: { d: Insights }) {
  const t = useT('insights.stat');
  const s = useMemo(() => {
    const m = d.monthly;
    const last12 = m.slice(-12);
    const prev12 = m.slice(-24, -12);
    const sum = (a: typeof m, k: 'value' | 'contracts') => a.reduce((x, r) => x + r[k], 0);
    const withBidders = d.bidders.filter((b) => b.bidders > 0);
    const bidN = withBidders.reduce((x, b) => x + b.contracts, 0);
    const bidAvg = bidN ? withBidders.reduce((x, b) => x + b.bidders * b.contracts, 0) / bidN : 0;
    const g = d.awardVsEstimate;
    const near = g.bins.filter((b) => b.from >= -0.05 - 1e-9 && b.to <= 0.05 + 1e-9).reduce((x, b) => x + b.n, 0);
    return {
      value: sum(last12, 'value'), valueDelta: sum(prev12, 'value') ? sum(last12, 'value') / sum(prev12, 'value') - 1 : null, contracts: sum(last12, 'contracts'),
      bidAvg, bidN, near: g.total ? near / g.total : 0, gapN: g.total,
    };
  }, [d]);
  const c = d.coverage;
  return (
    <Stagger gap={0.05} sx={grid({ sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))', xl: 'repeat(6, minmax(0, 1fr))' })}>
      <StaggerItem><StatCard label={t('value')} value={s.value} format={fmtCompactMoney} delta={s.valueDelta} inverseDelta caption={t('valueCap', { n: fmtInt(s.contracts) })} /></StaggerItem>
      <StaggerItem><StatCard label={t('bidders')} value={s.bidAvg} format={(v) => v.toFixed(1)} caption={t('biddersCap', { n: fmtInt(s.bidN) })} /></StaggerItem>
      <StaggerItem><StatCard label={t('accuracy')} value={s.near * 100} format={(v) => `${Math.round(v)}٪`} caption={t('accuracyCap', { n: fmtInt(s.gapN) })} /></StaggerItem>
      <StaggerItem><StatCard label={t('premium')} value={(d.offerPremium.median ?? 0) * 100} format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}٪`} caption={t('premiumCap', { n: fmtInt(d.offerPremium.total) })} /></StaggerItem>
      <StaggerItem><StatCard label={t('lines')} value={c.usable} format={fmtInt} caption={t('linesCap', { n: fmtInt(c.lines) })} /></StaggerItem>
      <StaggerItem><StatCard label={t('products')} value={c.well_evidenced} format={fmtInt} caption={t('productsCap', { n: fmtInt(c.products) })} /></StaggerItem>
    </Stagger>
  );
}

/* ------------------------------------------------------------------ monthly contracts */

function Monthly({ d }: { d: Insights }) {
  const t = useT('insights.monthly');
  const [mode, setMode] = useState<'contracts' | 'value'>('contracts');
  const rows = d.monthly.slice(-24);
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle
        title={t('title')}
        hint={t('hint')}
        action={(
          <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v) => v && setMode(v)}>
            <ToggleButton value="contracts" sx={{ px: 1.5, py: 0.25, fontSize: 12 }}>{t('count')}</ToggleButton>
            <ToggleButton value="value" sx={{ px: 1.5, py: 0.25, fontSize: 12 }}>{t('value')}</ToggleButton>
          </ToggleButtonGroup>
        )}
      />
      <LtrChart sx={{ height: 260 }}>
        <BarChart
          dataset={rows}
          xAxis={[{ scaleType: 'band', dataKey: 'month', valueFormatter: (m: string, ctx) => (ctx.location === 'tick' ? (/-(01|04|07|10)$/.test(m) ? monthLabel(m) : '') : monthLabel(m)), tickLabelStyle: { fontSize: 10.5 }, height: 30, categoryGapRatio: 0.35 }]}
          yAxis={[{ valueFormatter: (v: number) => (mode === 'value' ? fmtCompactMoney(v) : fmtInt(v)), width: 64, tickLabelStyle: { fontSize: 10.5 } }]}
          series={[{ dataKey: mode, color: tokens.ink, valueFormatter: (v: number | null) => (v === null ? '' : mode === 'value' ? fmtMoney(v, 0) : t('tipCount', { n: fmtInt(v) })) }]}
          borderRadius={3}
          grid={{ horizontal: true }}
          hideLegend
          sx={{ '& .MuiChartsGrid-line': { stroke: tokens.line } }}
        />
      </LtrChart>
    </Panel>
  );
}

/* ------------------------------------------------------------------ coverage */

function Coverage({ d }: { d: Insights }) {
  const t = useT('insights.coverage');
  const c = d.coverage;
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('title')} hint={t('hint')} />
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25 }}>
        <Meter label={t('usable')} value={c.usable} total={c.lines} color={tokens.down} hint={t('classifiedHint', { n: fmtInt(c.usable), t: fmtInt(c.lines) })} />
        <Meter label={t('linked')} value={c.linked} total={c.lines} hint={t('classifiedHint', { n: fmtInt(c.linked), t: fmtInt(c.lines) })} />
        <Meter label={t('evidenced')} value={c.well_evidenced} total={c.products} color={SEG[0]} hint={t('classifiedHint', { n: fmtInt(c.well_evidenced), t: fmtInt(c.products) })} />
        <Meter label={t('classified')} value={c.classified} total={c.products} color={tokens.warn} hint={t('classifiedHint', { n: fmtInt(c.classified), t: fmtInt(c.products) })} />
      </Box>
    </Panel>
  );
}

/* ------------------------------------------------------------------ observations by kind */

function Kinds({ d }: { d: Insights }) {
  const t = useT('insights.kinds');
  const tc = useT('common');
  const rows = d.observationsByQuarter.slice(-12);
  const kinds = ['contract', 'offer', 'estimate'] as const;
  const totals = kinds.map((k) => rows.reduce((s, r) => s + r[k], 0));
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('title')} hint={t('hint')} />
      <Legend items={kinds.map((k, i) => ({ color: KIND_COLOR[k], label: tc(`kind.${k}`), value: fmtInt(totals[i]), shape: 'bar' }))} />
      <LtrChart sx={{ height: 240, mt: 1 }}>
        <BarChart
          dataset={rows}
          xAxis={[{ scaleType: 'band', dataKey: 'quarter', valueFormatter: (q: string) => { const [y, n] = q.split('-Q'); return `ر${n} ${y.slice(2)}`; }, tickLabelStyle: { fontSize: 10.5 }, height: 28, categoryGapRatio: 0.3 }]}
          yAxis={[{ width: 44, tickLabelStyle: { fontSize: 10.5 } }]}
          series={kinds.map((k) => ({ dataKey: k, stack: 'all', color: KIND_COLOR[k], label: tc(`kind.${k}`) }))}
          grid={{ horizontal: true }}
          hideLegend
          sx={{ '& .MuiChartsGrid-line': { stroke: tokens.line }, '& .MuiBarElement-root': { stroke: tokens.surface, strokeWidth: 1 } }}
        />
      </LtrChart>
    </Panel>
  );
}

/* ------------------------------------------------------------------ spend by sector */

function Spend({ d }: { d: Insights }) {
  const t = useT('insights.spend');
  const s = d.sectorSpend;
  const parts = [...s.top.map((r, i) => ({ key: r.segment, label: r.name, value: r.value, color: SEG[i % SEG.length] })), ...(s.other > 0 ? [{ key: 'other', label: t('other'), value: s.other, color: tokens.lineStrong }] : [])];
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('title')} hint={t('hint')} />
      <SegmentBar parts={parts.map((p) => ({ value: p.value, color: p.color }))} height={10} />
      <Box sx={{ mt: 2.5 }}>
        <BarList
          rows={parts.map((p) => ({ key: p.key, label: p.label, value: p.value / (s.total || 1), color: p.color, tip: fmtMoney(p.value, 0) }))}
          format={(v) => fmtPct(v, false)}
          max={Math.max(...parts.map((p) => p.value / (s.total || 1)))}
        />
      </Box>
    </Panel>
  );
}

/* ------------------------------------------------------------------ distributions */

function AwardGap({ d }: { d: Insights }) {
  const t = useT('insights.gap');
  const g = d.awardVsEstimate;
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('title')} hint={t('hint')} action={g.median !== null ? <Typography className="num" sx={{ fontSize: 12.5, color: tokens.ink2, whiteSpace: 'nowrap' }}>{t('median', { v: pctLabel(g.median) })}</Typography> : undefined} />
      <Legend items={[{ color: tokens.down, label: t('under'), shape: 'bar' }, { color: tokens.up, label: t('over'), shape: 'bar' }]} />
      <Box sx={{ mt: 1.5 }}>
        <Histogram
          bins={g.bins}
          colorOf={(b) => (b.to <= 0 ? tokens.down : b.from >= 0 ? tokens.up : tokens.lineStrong)}
          labelOf={pctLabel}
          tip={(b) => t('tip', { n: fmtInt(b.n), a: pctLabel(b.from), b: pctLabel(b.to) })}
          tails={g.below || g.above ? t('tails', { below: fmtInt(g.below), above: fmtInt(g.above) }) : undefined}
        />
      </Box>
    </Panel>
  );
}

function OfferPremium({ d }: { d: Insights }) {
  const t = useT('insights.premium');
  const g = d.offerPremium;
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('title')} hint={t('hint')} action={g.median !== null ? <Typography className="num" sx={{ fontSize: 12.5, color: tokens.ink2, whiteSpace: 'nowrap' }}>{t('median', { v: pctLabel(g.median) })}</Typography> : undefined} />
      <Box sx={{ mt: 1.5 }}>
        <Histogram
          bins={g.bins}
          colorOf={(b) => (b.to <= 0 ? tokens.lineStrong : KIND_COLOR.offer)}
          labelOf={pctLabel}
          tip={(b) => t('tip', { n: fmtInt(b.n), a: pctLabel(b.from), b: pctLabel(b.to) })}
        />
      </Box>
    </Panel>
  );
}

/* ------------------------------------------------------------------ geography & competition */

function Regions({ d }: { d: Insights }) {
  const t = useT('insights.regions');
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('title')} hint={t('hint')} />
      <BarList
        rows={[...d.regions].sort((a, b) => b.contracts - a.contracts).slice(0, 10).map((r) => ({ key: r.code, label: r.name, sub: r.bidders ? t('sub', { b: r.bidders.toFixed(1) }) : undefined, value: r.contracts, tip: t('tip', { v: fmtCompactMoney(r.value) }) }))}
        format={fmtInt}
      />
    </Panel>
  );
}

function Bidders({ d }: { d: Insights }) {
  const t = useT('insights.bidders');
  const rows = d.bidders.map((b) => ({ label: b.bidders === 0 ? t('unknown') : b.bidders >= 8 ? t('plus') : String(b.bidders), contracts: b.contracts, known: b.bidders > 0 }));
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('title')} hint={t('hint')} />
      <LtrChart sx={{ height: 250 }}>
        <BarChart
          dataset={rows}
          xAxis={[{ scaleType: 'band', dataKey: 'label', tickLabelStyle: { fontSize: 11 }, height: 28, categoryGapRatio: 0.4, colorMap: { type: 'ordinal', values: rows.map((r) => r.label), colors: rows.map((r) => (r.known ? tokens.ink : tokens.lineStrong)) } }]}
          yAxis={[{ width: 44, tickLabelStyle: { fontSize: 10.5 } }]}
          series={[{ dataKey: 'contracts', label: t('axis'), valueFormatter: (v: number | null) => fmtInt(v) }]}
          borderRadius={3}
          grid={{ horizontal: true }}
          hideLegend
          sx={{ '& .MuiChartsGrid-line': { stroke: tokens.line } }}
        />
      </LtrChart>
    </Panel>
  );
}

/* ------------------------------------------------------------------ products, freshness, review */

function TopProducts({ d }: { d: Insights }) {
  const t = useT('insights.top');
  const max = Math.max(1, ...d.topProducts.map((p) => p.observations));
  return (
    <Panel pad={false} sx={{ height: '100%' }}>
      <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('title')} hint={t('hint')} /></Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 640 }}>
          <TableHead>
            <TableRow>
              <TableCell>{t('name')}</TableCell>
              <TableCell>{t('evidence')}</TableCell>
              <TableCell sx={END}>{t('contracts')}</TableCell>
              <TableCell sx={END}>{t('median')}</TableCell>
              <TableCell sx={END}>{t('last')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {d.topProducts.map((p, i) => (
              <TableRow key={p.id} hover className="row-in" style={{ animationDelay: `${i * 30}ms` }}>
                <TableCell sx={{ maxWidth: 260 }}>
                  <Box component={Link} href={`/products/${p.id}`} sx={{ color: tokens.ink, textDecoration: 'none', fontWeight: 500, '&:hover': { textDecoration: 'underline' } }}>{p.name}</Box>
                  {p.unitLabel && <Box component="span" sx={{ mx: 1, fontSize: 11.5, color: tokens.faint }}>/ {p.unitLabel}</Box>}
                </TableCell>
                <TableCell sx={{ width: 180 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ flex: 1, height: 6, borderRadius: 99, bgcolor: tokens.sunken, overflow: 'hidden' }}><GrowBar pct={(p.observations / max) * 100} color={tokens.ink} height={6} delay={i * 0.03} /></Box>
                    <Box component="span" className="num" sx={{ fontSize: 12, minWidth: 28 }}>{fmtInt(p.observations)}</Box>
                  </Box>
                </TableCell>
                <TableCell sx={END} className="num">{fmtInt(p.contracts)}</TableCell>
                <TableCell sx={{ ...END, fontWeight: 500 }} className="num">{fmtMoney(p.median)}</TableCell>
                <TableCell sx={{ ...END, color: 'text.secondary' }}>{fmtDate(p.lastSeen)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Panel>
  );
}

const FRESH = ['h0', 'h1', 'h2', 'h3', 'h4'] as const;
// one hue, light → dark as evidence gets older (sequential)
const FRESH_COLOR = ['#0e3f78', '#1d5fae', '#257de0', '#7fb2ec', '#c9ddf6'];

function Freshness({ d }: { d: Insights }) {
  const t = useT('insights.fresh');
  const total = FRESH.reduce((s, k) => s + (d.freshness[k] ?? 0), 0) || 1;
  return (
    <Panel>
      <PanelTitle title={t('title')} hint={t('hint')} />
      <SegmentBar parts={FRESH.map((k, i) => ({ value: d.freshness[k] ?? 0, color: FRESH_COLOR[i] }))} height={10} />
      <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
        {FRESH.map((k, i) => (
          <Box key={k} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: tokens.ink2 }}>
              <Box component="span" sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: FRESH_COLOR[i] }} />{t(k)}
            </Box>
            <Box component="span" className="num" sx={{ color: tokens.muted }}>{fmtInt(d.freshness[k] ?? 0)} · {fmtPct((d.freshness[k] ?? 0) / total, false)}</Box>
          </Box>
        ))}
      </Box>
    </Panel>
  );
}

function Review({ d }: { d: Insights }) {
  const t = useT('insights.review');
  const r = d.review.totals;
  const all = r.open + r.accepted + r.rejected || 1;
  return (
    <Panel>
      <PanelTitle title={t('title')} hint={t('hint')} />
      <SegmentBar parts={[{ value: r.accepted, color: tokens.down }, { value: r.rejected, color: tokens.up }, { value: r.open, color: tokens.lineStrong }]} height={10} />
      <Box sx={{ mt: 1.5, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1, textAlign: 'center' }}>
        {([['open', r.open, tokens.ink2], ['accepted', r.accepted, tokens.down], ['rejected', r.rejected, tokens.up]] as const).map(([k, v, c]) => (
          <Box key={k} sx={{ py: 1, borderRadius: '10px', bgcolor: tokens.paper }}>
            <Typography className="mono" sx={{ fontSize: 20, fontWeight: 500, color: c }}>{fmtInt(v)}</Typography>
            <Typography sx={{ fontSize: 11.5, color: tokens.muted }}>{t(k)} · {fmtPct(v / all, false)}</Typography>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 1.5, fontSize: 12, color: tokens.muted }}>{t('byRule')} <b className="num">{fmtInt(r.rule)}</b> · {t('byAi')} <b className="num">{fmtInt(r.ai)}</b></Typography>
      {!d.review.weekly.length && <Typography sx={{ mt: 0.5, fontSize: 11.5, color: tokens.faint }}>{t('empty')}</Typography>}
    </Panel>
  );
}

/* ------------------------------------------------------------------ price map */

type Metric = 'product' | 'level' | 'trend' | 'contracts' | 'bidders';

function PriceMap({ d }: { d: Insights }) {
  const t = useT('insights.map');
  const [metric, setMetric] = useState<Metric>('product');
  const [sel, setSel] = useState<string>(() => [...d.regionMap].sort((a, b) => b.contracts - a.contracts)[0]?.code ?? 'riyadh');
  const spec: Record<Exclude<Metric, 'product'>, { value: (r: RegionDetail) => number | null; format: (v: number) => string; scale: 'diverging' | 'sequential'; center?: number; sub: (r: RegionDetail) => string; legend?: { low: string; high: string; mid?: string } }> = {
    level: { value: (r) => r.factor, format: (v) => pctLabel1(v - 1), scale: 'diverging', center: 1, sub: (r) => t('levelSub', { n: fmtInt(r.factorEvidence) }), legend: { low: t('levelLow'), mid: t('levelMid'), high: t('levelHigh') } },
    trend: { value: (r) => r.trend, format: (v) => pctLabel1(v), scale: 'sequential', sub: (r) => t('trendSub', { n: fmtInt(r.trendPairs) }) },
    contracts: { value: (r) => (r.contracts || null), format: fmtInt, scale: 'sequential', sub: (r) => fmtCompactMoney(r.value) },
    bidders: { value: (r) => r.bidders, format: (v) => v.toFixed(1), scale: 'sequential', sub: (r) => t('biddersSub', { n: fmtInt(r.contracts) }) },
  };
  const m = spec[metric === 'product' ? 'level' : metric];
  const data = d.regionMap.map((r) => ({ code: r.code, name: r.name, value: m.value(r), sub: m.sub(r) }));
  const ranked = [...d.regionMap].filter((r) => m.value(r) !== null).sort((a, b) => (m.value(b) ?? 0) - (m.value(a) ?? 0));
  const r = d.regionMap.find((x) => x.code === sel);

  return (
    <Panel>
      <PanelTitle
        title={t('title')}
        hint={t('hint')}
        action={(
          <ToggleButtonGroup size="small" exclusive value={metric} onChange={(_, v) => v && setMetric(v)} sx={{ flexWrap: 'wrap' }}>
            {(['product', 'level', 'trend', 'contracts', 'bidders'] as const).map((k) => <ToggleButton key={k} value={k} sx={{ px: 1.5, py: 0.25, fontSize: 12 }}>{t(k)}</ToggleButton>)}
          </ToggleButtonGroup>
        )}
      />
      {metric === 'product' ? <ProductRegions suggestions={d.topProducts.slice(0, 6)} /> : (
      <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.4fr) minmax(0, 1fr)' } }}>
        <RegionMap data={data} cities={d.cityMap.map((c) => ({ name: c.city, value: t('cityContracts', { n: fmtInt(c.contracts) }), sub: t('cityObs', { n: fmtInt(c.observations) }) }))} format={m.format} scale={m.scale} center={m.center} selected={sel} onSelect={setSel} legend={m.legend} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {r && (
            <Box sx={{ p: 2, borderRadius: '12px', bgcolor: tokens.paper }}>
              <Typography sx={{ fontSize: 12, color: tokens.muted }}>{t('detail')}</Typography>
              <Typography sx={{ fontSize: 18, fontWeight: 500, mt: 0.25 }}>{r.name}</Typography>
              <Box sx={{ mt: 1.5, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', rowGap: 1.5, columnGap: 2 }}>
                {[
                  [t('dLevel'), r.factor === null ? '—' : pctLabel1(r.factor - 1)],
                  [t('dTrend'), r.trend === null ? '—' : pctLabel1(r.trend)],
                  [t('dContracts'), fmtInt(r.contracts)],
                  [t('dValue'), fmtCompactMoney(r.value)],
                  [t('dBidders'), r.bidders === null ? '—' : r.bidders.toFixed(1)],
                  [t('dObs'), fmtInt(r.observations)],
                ].map(([k, v]) => (
                  <Box key={k as string}>
                    <Typography sx={{ fontSize: 11.5, color: tokens.muted }}>{k}</Typography>
                    <Typography className="mono" sx={{ fontSize: 16, fontWeight: 500 }}>{v}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          )}
          <Box>
            <Typography sx={{ fontSize: 12.5, color: tokens.muted, mb: 1 }}>{t('rank')} · {t(metric)}</Typography>
            <BarList
              rows={ranked.map((x) => ({ key: x.code, label: x.name, value: Math.abs((m.value(x) ?? 0) - (m.center ?? 0)), display: m.format(m.value(x) ?? 0), color: m.scale === 'diverging' ? ((m.value(x) ?? 1) > 1 ? tokens.up : tokens.down) : SEG[0] }))}
              format={m.format}
            />
          </Box>
        </Box>
      </Box>
      )}
      <Typography sx={{ mt: 2, fontSize: 11.5, color: tokens.faint }}>{t(metric === 'product' ? 'noteProduct' : 'note')}</Typography>
    </Panel>
  );
}

const pctLabel1 = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x * 100).toFixed(1)}٪`;

/** Pick a product; the map shows its median contract price in each region and how far that sits from its national median. */
function ProductRegions({ suggestions }: { suggestions: Insights['topProducts'] }) {
  const t = useT('insights.map');
  // nothing is chosen until the user picks — no product is shown by default
  const [id, setId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const dq = useDeferredValue(input.trim());
  const options = useQuery({ queryKey: ['product-options', dq], queryFn: () => api<ProductRow[]>(`/products?q=${encodeURIComponent(dq)}&limit=15`) });
  const prod = useQuery({ queryKey: ['product', id], queryFn: () => api<ProductDetail>(`/products/${id}`), enabled: !!id });
  const p = prod.data;

  return (
    <Box>
      <Autocomplete
        options={options.data ?? []}
        getOptionLabel={(o) => o.name}
        filterOptions={(x) => x}
        value={(options.data ?? []).find((o) => o.id === id) ?? (p ? ({ id: p.product.id, name: p.product.name, unitLabel: p.product.unitLabel } as ProductRow) : null)}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onChange={(_, v) => setId(v ? v.id : null)}
        onInputChange={(_, v, reason) => reason === 'input' && setInput(v)}
        loading={options.isFetching}
        noOptionsText={t('noProduct')}
        renderOption={(props, o) => (
          <li {...props} key={o.id}>
            <Box>
              <Typography sx={{ fontSize: 13.5 }}>{o.name}{o.unitLabel ? <Box component="span" sx={{ color: tokens.faint }}> / {o.unitLabel}</Box> : null}</Typography>
              <Typography sx={{ fontSize: 11.5, color: tokens.muted }}>{t('optionMeta', { n: fmtInt(o.observations), c: fmtInt(o.contracts) })}</Typography>
            </Box>
          </li>
        )}
        renderInput={(params) => <TextField {...params} label={t('pick')} placeholder={t('pickPh')} />}
        sx={{ maxWidth: 520, mb: 2.5 }}
      />
      {!id ? (
        <Box sx={{ display: 'grid', gap: 3, alignItems: 'center', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.4fr) minmax(0, 1fr)' } }}>
          <Box sx={{ opacity: 0.45, pointerEvents: 'none' }} aria-hidden>
            <RegionMap data={REGION_LIST.map((r) => ({ code: r.code, name: r.name, value: null }))} format={pctLabel1} scale="diverging" center={0} />
          </Box>
          <Box>
            <Typography sx={{ fontSize: 17, fontWeight: 500 }}>{t('emptyTitle')}</Typography>
            <Typography sx={{ mt: 0.5, fontSize: 13.5, color: tokens.muted, lineHeight: 1.8 }}>{t('emptyHint')}</Typography>
            <Typography sx={{ mt: 2.5, mb: 1, fontSize: 12.5, color: tokens.muted }}>{t('suggest')}</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {suggestions.map((s) => (
                <Box
                  key={s.id}
                  component="button"
                  type="button"
                  onClick={() => setId(s.id)}
                  sx={{ all: 'unset', cursor: 'pointer', px: 1.5, py: 0.75, borderRadius: 99, fontSize: 13, border: `1px solid ${tokens.line}`, bgcolor: tokens.surface, transition: 'border-color .15s ease, background-color .15s ease', '&:hover': { borderColor: tokens.ink, bgcolor: tokens.sunken }, '&:focus-visible': { outline: `2px solid ${tokens.ink}`, outlineOffset: 2 } }}
                >
                  {s.name}
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      ) : !p ? <Loading height={360} /> : <ProductRegionView p={p} />}
    </Box>
  );
}
