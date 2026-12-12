'use client';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { ScatterChart } from '@mui/x-charts/ScatterChart';
import { useMutation, useQuery } from '@tanstack/react-query';
import { LtrChart } from '@/components/ltr-chart';
import { ProductRegionView } from '@/components/product-region-view';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { Comparables, END, ForecastCard } from '@/components/forecast-card';
import { Delta, ErrorNote, KindTag, Loading, PageHeader, Panel, PanelTitle, StatRow } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';
import { fmtDate, fmtInt, fmtMoney, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { EstimateResult, Forecast, Kind, ProductDetail } from '@/lib/types';
import { useMeta } from '@/lib/use-meta';
import { KIND_COLOR, SEG, tokens } from '@/theme/theme';

const HELD = ['no_price', 'lump_sum', 'outlier', 'unit_suspect', 'tender_outlier', 'unmatched'];

/** Dates as fractional years (2025.5 = early July 2025) so the scatter axis can tick on whole years. */
const YEAR_MS = 365.2425 * 24 * 3600 * 1000;
const toYear = (iso: string) => { const d = new Date(iso); return d.getFullYear() + (d.getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / YEAR_MS; };
const fromYear = (y: number) => { const yr = Math.floor(y); return new Date(new Date(yr, 0, 1).getTime() + (y - yr) * YEAR_MS); };

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const t = useT('product');
  const q = useQuery({ queryKey: ['product', id], queryFn: () => api<ProductDetail>(`/products/${id}`) });
  const d = q.data;

  if (q.error) return <ErrorNote error={q.error} />;
  if (!d) return <Loading height={480} />;
  const p = d.product;

  return (
    <>
      <Box component={Link} href="/products" sx={{ mb: 1.5, display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 12.5, color: 'text.secondary', textDecoration: 'none' }}>
        <ArrowRight size={14} />
        {t('back')}
      </Box>
      <PageHeader
        eyebrow={[p.segmentName, p.familyName].filter(Boolean).join(' · ') || t('unclassified')}
        title={p.name}
        lead={[p.unitLabel && t('unit', { unit: p.unitLabel }), p.classificationCode && t('code', { code: p.classificationCode, name: p.classificationName ?? '' })].filter(Boolean).join(' — ')}
      />
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <ForecastSection d={d} />
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { lg: 'minmax(0, 1.5fr) minmax(0, 1fr)' } }}>
          <History d={d} />
          <MarginsPanel d={d} />
        </Box>
        <RegionPrices d={d} />
        <Observations d={d} />
      </Box>
    </>
  );
}

function ForecastSection({ d }: { d: ProductDetail }) {
  const t = useT('product');
  const meta = useMeta();
  const [region, setRegion] = useState('');
  const [qty, setQty] = useState('');
  const [date, setDate] = useState('');
  const run = useMutation({
    mutationFn: () => api<EstimateResult>('/estimate', { method: 'POST', json: { region: region || null, date: date || null, lines: [{ productId: d.product.id, quantity: qty ? Number(qty) : null }] } }),
  });
  const f: Forecast = run.data?.lines[0]?.forecast ?? d.forecast;

  return (
    <Panel>
      <PanelTitle title={t('forecast.title')} hint={t('forecast.hint')} />
      <Box
        component="form"
        onSubmit={(e: React.FormEvent) => { e.preventDefault(); run.mutate(); }}
        sx={{ mb: 3, display: 'grid', gap: 1.5, alignItems: 'center', gridTemplateColumns: { sm: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto' }, bgcolor: tokens.paper, borderRadius: '8px', p: 1.5 }}
      >
        <TextField select label={t('forecast.region')} value={region} onChange={(e) => setRegion(e.target.value)}>
          <MenuItem value="">{t('forecast.anyRegion')}</MenuItem>
          {meta.data?.regions.map((r) => <MenuItem key={r.code} value={r.code}>{r.name}</MenuItem>)}
        </TextField>
        <TextField type="number" label={t('forecast.quantity')} value={qty} onChange={(e) => setQty(e.target.value)} placeholder={t('forecast.quantityPh')} />
        <TextField type="date" label={t('forecast.date')} value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        <Button type="submit" variant="contained" disabled={run.isPending}>{t('forecast.run')}</Button>
      </Box>
      <ErrorNote error={run.error} />
      <ForecastCard
        f={f}
        unitLabel={d.product.unitLabel}
        studyHref={`/products/${d.product.id}/study?${new URLSearchParams(Object.entries({ region, quantity: qty, date }).filter(([, v]) => v)).toString()}`}
      />
      {f.comparables.length > 0 && (
        <Box component="details" sx={{ mt: 3, '& summary': { cursor: 'pointer', fontSize: 13, fontWeight: 500, color: tokens.brassStrong, mb: 1.5 } }}>
          <summary>{t('forecast.comparables', { n: f.comparables.length })}</summary>
          <Comparables f={f} />
        </Box>
      )}
    </Panel>
  );
}

function History({ d }: { d: ProductDetail }) {
  const t = useT('product');
  const tc = useT('common');
  const series = useMemo(() => {
    const by: Record<Kind, Array<{ x: number; y: number; id: string; date: string }>> = { contract: [], offer: [], estimate: [] };
    // Same rule as the model: a price held for review (slip, outlier, unconfirmed link) is not drawn.
    d.observations.filter((o) => o.unitPrice && !o.excluded && (o.reviewed || !o.flags.some((f) => HELD.includes(f)))).forEach((o) => by[o.kind].push({ x: toYear(o.observedOn), y: o.unitPrice!, id: o.id, date: o.observedOn }));
    return (['estimate', 'offer', 'contract'] as const).filter((k) => by[k].length).map((k) => ({
      id: k, label: tc(`kind.${k}`), data: by[k], color: KIND_COLOR[k], markerSize: 4,
      valueFormatter: (v: { x: number; y: number } | null) => (v ? `${fmtMoney(v.y)} · ${fmtDate(fromYear(v.x))}` : ''),
    }));
  }, [d, tc]);

  // One tick per year boundary across the observed span — the axis reads in years.
  const yearTicks = useMemo(() => {
    const xs = series.flatMap((se) => se.data.map((p) => p.x));
    if (!xs.length) return [];
    const from = Math.floor(Math.min(...xs));
    const to = Math.ceil(Math.max(...xs));
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  }, [series]);

  return (
    <Panel>
      <PanelTitle title={t('history.title')} hint={t('history.hint')} action={<Typography variant="caption" sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>{t('history.sectorTrend')} <Delta value={d.sector.annualTrend} /></Typography>} />
      {series.length ? (
        <LtrChart sx={{ height: 300 }}>
          <ScatterChart
            series={series}
            xAxis={[{ scaleType: 'linear', height: 34, min: yearTicks[0], max: yearTicks[yearTicks.length - 1], tickInterval: yearTicks, valueFormatter: (v: number) => String(Math.round(v)), tickLabelStyle: { fontSize: 11 } }]}
            yAxis={[{ valueFormatter: (v: number) => fmtInt(v), width: 64 }]}
            grid={{ horizontal: true }}
            slotProps={{ legend: { direction: 'horizontal', position: { vertical: 'top', horizontal: 'center' } } }}
          />
        </LtrChart>
      ) : <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('history.empty')}</Typography>}
    </Panel>
  );
}

function MarginsPanel({ d }: { d: ProductDetail }) {
  const t = useT('product');
  const m = d.margins;
  const rows = [
    { key: 'offer', own: m.offerPremium, sector: m.sector.offerPremium as number | null },
    { key: 'estimate', own: m.estimateGap, sector: m.sector.estimateGap as number | null },
    { key: 'spread', own: m.offerSpread, sector: null },
  ];
  return (
    <Panel>
      <PanelTitle title={t('margins.title')} hint={t('margins.hint', { n: fmtInt(m.deals) })} />
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell />
            <TableCell sx={END}>{t('margins.own')}</TableCell>
            <TableCell sx={END}>{t('margins.sector')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.key}>
              <TableCell>
                <Typography sx={{ fontSize: 13, fontWeight: 500 }}>{t(`margins.${r.key}`)}</Typography>
                <Typography sx={{ fontSize: 11.5, color: tokens.faint }}>{t(`margins.${r.key}Note`)}</Typography>
              </TableCell>
              <TableCell sx={END}><Delta value={r.own} /></TableCell>
              <TableCell sx={END}><Delta value={r.sector} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

function Observations({ d }: { d: ProductDetail }) {
  const t = useT('product');
  const tc = useT('common');
  const user = useAuth((s) => s.user);
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const rows = d.observations.filter((o) => kind === 'all' || o.kind === kind);
  const stats = useMemo(() => {
    const priced = (k: Kind) => d.observations.filter((o) => o.kind === k && o.unitPrice && !o.excluded).map((o) => o.unitPrice!).sort((a, b) => a - b);
    const med = (xs: number[]) => (xs.length ? xs[Math.floor(xs.length / 2)] : null);
    const regions = new Set(d.observations.map((o) => o.regionName).filter(Boolean)).size;
    const contracts = new Set(d.observations.map((o) => o.contractTitle ?? o.id)).size;
    return { c: priced('contract'), o: priced('offer'), e: priced('estimate'), regions, contracts, med, excluded: d.observations.filter((o) => o.excluded).length };
  }, [d]);
  const shown = rows.slice(page * size, page * size + size);
  return (
    <>
    <StatRow
      items={[
        { label: t('obs.stat.total'), value: d.observations.length, format: fmtInt, caption: t('obs.stat.totalCap', { r: fmtInt(stats.regions), x: fmtInt(stats.excluded) }) },
        { label: t('obs.stat.contract'), value: stats.c.length, format: fmtInt, caption: t('obs.stat.median', { v: fmtMoney(stats.med(stats.c)) }) },
        { label: t('obs.stat.offer'), value: stats.o.length, format: fmtInt, caption: t('obs.stat.median', { v: fmtMoney(stats.med(stats.o)) }) },
        { label: t('obs.stat.estimate'), value: stats.e.length, format: fmtInt, caption: t('obs.stat.median', { v: fmtMoney(stats.med(stats.e)) }) },
      ]}
    />
    <Panel pad={false}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, px: 2.5, pt: 2.5 }}>
        <PanelTitle title={t('obs.title', { n: fmtInt(d.observations.length) })} hint={user?.role === 'viewer' ? t('obs.privacy') : undefined} />
        <ToggleButtonGroup size="small" exclusive value={kind} onChange={(_, v) => v && setKind(v)} sx={{ mb: 2 }}>
          {(['all', 'contract', 'offer', 'estimate'] as const).map((k) => <ToggleButton key={k} value={k} onClick={() => setPage(0)} sx={{ px: 1.5, py: 0.25, fontSize: 12.5 }}>{t(`obs.filter.${k}`)}</ToggleButton>)}
        </ToggleButtonGroup>
      </Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 820 }}>
          <TableHead>
            <TableRow>
              <TableCell>{t('obs.kind')}</TableCell>
              <TableCell>{t('obs.line')}</TableCell>
              <TableCell>{t('obs.party')}</TableCell>
              <TableCell>{t('obs.region')}</TableCell>
              <TableCell sx={END}>{t('obs.qty')}</TableCell>
              <TableCell sx={END}>{t('obs.price')}</TableCell>
              <TableCell sx={END}>{t('obs.date')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((o) => (
              <TableRow key={o.id} sx={{ opacity: o.excluded ? 0.45 : 1 }}>
                <TableCell><KindTag kind={o.kind} awarded={o.awarded} /></TableCell>
                <TableCell sx={{ maxWidth: 300 }}>
                  <Typography noWrap title={o.descriptionRaw} sx={{ fontSize: 13, color: tokens.ink2 }}>{o.descriptionRaw}</Typography>
                  {o.flags.length > 0 && (
                    <Box sx={{ mt: 0.5, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {o.flags.map((f) => <Chip key={f} size="small" label={t(`flag.${f}`)} sx={{ height: 18, fontSize: 10.5, bgcolor: tokens.warnSoft, color: tokens.warn }} />)}
                    </Box>
                  )}
                </TableCell>
                <TableCell>{o.partyName ?? <Box component="span" sx={{ color: tokens.faint }}>{o.ownEntity ? '—' : t('obs.hidden')}</Box>}</TableCell>
                <TableCell>{o.regionName ?? '—'}</TableCell>
                <TableCell sx={END} className="num">{fmtInt(o.quantity)}</TableCell>
                <TableCell sx={{ ...END, fontWeight: 500 }} className="num">{fmtMoney(o.unitPrice)}</TableCell>
                <TableCell sx={{ ...END, color: 'text.secondary' }}>{fmtDate(o.observedOn)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <TablePagination
        component="div"
        count={rows.length}
        page={page}
        onPageChange={(_, p) => setPage(p)}
        rowsPerPage={size}
        onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}
        rowsPerPageOptions={[25, 50, 100]}
        labelRowsPerPage={t('obs.perPage')}
        getItemAriaLabel={(type) => tc(`page.${type}`)}
        labelDisplayedRows={({ from, to, count }) => t('obs.shown', { from: fmtInt(from), to: fmtInt(to), count: fmtInt(count) })}
        sx={{ borderTop: `1px solid ${tokens.line}` }}
      />
    </Panel>
    </>
  );
}

/** The product's price in each region and its +/−% against the national median — the same view as the analytics map. */
function RegionPrices({ d }: { d: ProductDetail }) {
  const t = useT('product');
  if (!d.regions.some((r) => r.median !== null)) return null;
  return (
    <Panel>
      <PanelTitle title={t('regionMap.title')} hint={t('regionMap.hint', { unit: d.product.unitLabel ?? '' })} />
      <ProductRegionView p={d} showName={false} />
    </Panel>
  );
}
