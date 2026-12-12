'use client';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronDown, ClipboardPaste, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { Fragment, useState } from 'react';

import { Comparables, END, ForecastCard } from '@/components/forecast-card';
import { CountUp, Reveal } from '@/components/motion';
import { RegionCompare } from '@/components/product-region-view';
import { ConfidenceChip, ErrorNote, Loading, PageHeader, Panel, PanelTitle, StatRow } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtCompactMoney, fmtInt, fmtMoney, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { EstimateResult } from '@/lib/types';
import { useMeta } from '@/lib/use-meta';
import { tokens } from '@/theme/theme';

interface Line { description: string; unit: string; quantity: string; proposed: string }
const blank = (): Line => ({ description: '', unit: '', quantity: '', proposed: '' });
const num = (v: string) => (v.trim() ? Number(v.replace(/,/g, '')) : null);

export default function EstimatePage() {
  const t = useT('estimate');
  const meta = useMeta();
  const [lines, setLines] = useState<Line[]>([{ description: 'حديد تسليح قطر 16 مم', unit: 'طن', quantity: '120', proposed: '' }, { description: 'خرسانة جاهزة 30 نيوتن', unit: 'م3', quantity: '800', proposed: '' }, blank()]);
  const [region, setRegion] = useState('');
  const [date, setDate] = useState('');
  const [reserve, setReserve] = useState('10');
  const [bidders, setBidders] = useState('');
  const [months, setMonths] = useState('');
  const [klass, setKlass] = useState('');
  const [open, setOpen] = useState<number | null>(null);

  const run = useMutation({
    mutationFn: () => api<EstimateResult>('/estimate', {
      method: 'POST',
      json: {
        region: region || null, date: date || null, reserveRate: Number(reserve) / 100,
        expectedBidders: num(bidders), deliveryMonths: num(months), estimateClass: klass ? Number(klass) : null,
        lines: lines.filter((l) => l.description.trim()).map((l) => ({ description: l.description, unit: l.unit || null, quantity: num(l.quantity), proposedUnitPrice: num(l.proposed) })),
      },
    }),
  });

  const set = (i: number, k: keyof Line, v: string) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  async function paste() {
    const text = await navigator.clipboard.readText().catch(() => '');
    const rows = text.split(/\r?\n/).map((r) => r.split('\t')).filter((c) => c[0]?.trim());
    if (rows.length) setLines(rows.map((c) => ({ description: c[0].trim(), unit: (c[1] ?? '').trim(), quantity: (c[2] ?? '').replace(/,/g, '').trim(), proposed: (c[3] ?? '').replace(/,/g, '').trim() })));
  }
  const r = run.data;
  const studyHref = (id: string, quantity: number | null) =>
    `/products/${id}/study?${new URLSearchParams(Object.entries({ region, date, quantity: quantity ? String(quantity) : '', bidders, deliveryMonths: months, reserveRate: String(Number(reserve) / 100) }).filter(([, v]) => v)).toString()}`;

  return (
    <>
      <PageHeader title={t('title')} lead={t('lead')} />
      <Panel>
        <PanelTitle title={t('lines')} hint={t('linesHint')} action={<Button size="small" variant="outlined" startIcon={<ClipboardPaste size={15} />} onClick={paste}>{t('paste')}</Button>} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {lines.map((l, i) => (
            <Box key={i} className="row-in" sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 100px 110px 150px 40px' } }}>
              <TextField placeholder={t('description')} value={l.description} onChange={(e) => set(i, 'description', e.target.value)} />
              <TextField placeholder={t('unit')} value={l.unit} onChange={(e) => set(i, 'unit', e.target.value)} />
              <TextField placeholder={t('quantity')} type="number" value={l.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} />
              <TextField placeholder={t('proposed')} type="number" value={l.proposed} onChange={(e) => set(i, 'proposed', e.target.value)} />
              <IconButton aria-label={t('remove')} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}><Trash2 size={16} /></IconButton>
            </Box>
          ))}
        </Box>
        <Button size="small" startIcon={<Plus size={15} />} onClick={() => setLines((ls) => [...ls, blank()])} sx={{ mt: 1 }}>{t('add')}</Button>
        <Box sx={{ mt: 2.5, pt: 2.5, borderTop: `1px solid ${tokens.line}`, display: 'grid', gap: 1.5, alignItems: 'center', gridTemplateColumns: { sm: 'minmax(0, 1fr) minmax(0, 1fr) 140px auto' } }}>
          <TextField select label={t('region')} value={region} onChange={(e) => setRegion(e.target.value)}>
            <MenuItem value="">{t('anyRegion')}</MenuItem>
            {meta.data?.regions.map((x) => <MenuItem key={x.code} value={x.code}>{x.name}</MenuItem>)}
          </TextField>
          <TextField type="date" label={t('date')} value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="number" label={t('reserve')} value={reserve} onChange={(e) => setReserve(e.target.value)} />
          <Button variant="contained" size="large" onClick={() => run.mutate()} disabled={run.isPending || !lines.some((l) => l.description.trim())}>{run.isPending ? t('running') : t('run')}</Button>
        </Box>
        <Box sx={{ mt: 1.5, display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'repeat(3, minmax(0, 1fr))' } }}>
          <TextField type="number" label={t('bidders')} placeholder={t('biddersAuto')} value={bidders} onChange={(e) => setBidders(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="number" label={t('delivery')} value={months} onChange={(e) => setMonths(e.target.value)} />
          <TextField select label={t('estimateClass')} value={klass} onChange={(e) => setKlass(e.target.value)}>
            <MenuItem value="">{t('classAuto')}</MenuItem>
            {[5, 4, 3, 2, 1].map((c) => <MenuItem key={c} value={String(c)}>{c}</MenuItem>)}
          </TextField>
        </Box>
      </Panel>

      <ErrorNote error={run.error} />
      {r && (
        <Reveal key={r.totals.total}>
          <Box sx={{ mt: 3 }}>
            <StatRow
              items={[
                { label: t('stat.priced'), value: r.totals.priced, format: fmtInt, caption: t('stat.pricedCap', { n: fmtInt(r.totals.lines) }) },
                { label: t('stat.high'), value: r.lines.filter((l) => l.forecast?.unitPrice && l.forecast.confidence === 'high').length, format: fmtInt, caption: t('stat.highCap') },
                { label: t('stat.subtotal'), value: r.totals.subtotal, format: fmtCompactMoney, caption: t('stat.subtotalCap') },
                {
                  label: t('stat.total'), value: r.totals.total, format: fmtCompactMoney,
                  caption: t('stat.totalCap', {
                    kind: t(r.reserve.kind === 'statutory' ? 'stat.reserveStatutory' : r.reserve.kind === 'pending_regulation' ? 'stat.reservePending' : 'stat.reservePolicy'),
                    pct: fmtInt(r.reserve.rate * 100),
                  }),
                },
              ]}
            />
          </Box>
          <Panel pad={false}>
          <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('result')} hint={t('resultHint', { priced: r.totals.priced, lines: r.totals.lines, region: r.regionName ?? t('anyRegion') })} /></Box>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 880 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 36 }} />
                  <TableCell>{t('col.line')}</TableCell>
                  <TableCell>{t('col.matched')}</TableCell>
                  <TableCell sx={END}>{t('col.unitPrice')}</TableCell>
                  <TableCell sx={END}>{t('col.range')}</TableCell>
                  <TableCell>{t('col.confidence')}</TableCell>
                  {r.proposed && <TableCell>{t('col.position')}</TableCell>}
                  <TableCell sx={END}>{t('col.total')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {r.lines.map((l, i) => {
                  const f = l.forecast;
                  return (
                    <Fragment key={i}>
                      <TableRow hover sx={{ cursor: f?.unitPrice ? 'pointer' : 'default', '& > td': { borderBottom: open === i ? 'none' : undefined } }} onClick={() => f?.unitPrice && setOpen(open === i ? null : i)}>
                        <TableCell>{f?.unitPrice && <ChevronDown size={15} style={{ transform: open === i ? 'rotate(180deg)' : undefined, transition: 'transform .15s' }} />}</TableCell>
                        <TableCell sx={{ maxWidth: 260 }}><Typography noWrap sx={{ fontSize: 13 }}>{l.input.description ?? l.product?.name}</Typography></TableCell>
                        <TableCell sx={{ maxWidth: 240 }}>
                          {l.product ? (
                            <Box component={Link} href={`/products/${l.product.id}`} onClick={(e: React.MouseEvent) => e.stopPropagation()} sx={{ fontSize: 13, color: tokens.ink2 }}>{l.product.name}</Box>
                          ) : f?.basis === 'similar' ? <Typography sx={{ fontSize: 12.5, color: tokens.warn }}>{t('similarOnly')}</Typography> : <Typography sx={{ fontSize: 12.5, color: tokens.faint }}>{t('noMatch')}</Typography>}
                          {l.matchScore !== null && l.product && <Typography sx={{ fontSize: 11, color: tokens.faint }}>{t('matchScore', { v: fmtPct(l.matchScore, false) })}</Typography>}
                        </TableCell>
                        <TableCell sx={{ ...END, fontWeight: 600 }} className="num">{fmtMoney(f?.unitPrice?.p50)}</TableCell>
                        <TableCell sx={{ ...END, fontSize: 12, color: 'text.secondary' }} className="num">{f?.unitPrice ? `${fmtMoney(f.unitPrice.p10, 0)} – ${fmtMoney(f.unitPrice.p90, 0)}` : '—'}</TableCell>
                        <TableCell>{f?.unitPrice ? <ConfidenceChip value={f.confidence} /> : '—'}</TableCell>
                        {r.proposed && (
                          <TableCell sx={{ fontSize: 12, color: f?.position && f.position.zone !== 'inside' ? tokens.warn : 'text.secondary' }}>
                            {f?.position ? `${fmtMoney(f.position.proposed)} · ${fmtInt(Math.round(f.position.percentile * 100))}٪` : '—'}
                          </TableCell>
                        )}
                        <TableCell sx={END} className="num">{fmtMoney(f?.estimate?.subtotal)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell colSpan={r.proposed ? 8 : 7} sx={{ p: 0, borderBottom: open === i ? undefined : 'none' }}>
                          <Collapse in={open === i} unmountOnExit>
                            {f && (
                              <Box sx={{ p: 2.5, bgcolor: tokens.paper, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                <ForecastCard f={f} unitLabel={l.product?.unitLabel} studyHref={l.product ? studyHref(l.product.id, l.input.quantity ?? null) : null} />
                                <Comparables f={f} />
                              </Box>
                            )}
                          </Collapse>
                        </TableCell>
                      </TableRow>
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 2.5, borderTop: `1px solid ${tokens.line}` }}>
            <Box sx={{ minWidth: 300, display: 'flex', flexDirection: 'column', gap: 0.75, fontSize: 13.5 }}>
              {[
                [t('subtotal'), r.totals.subtotal],
                [t('vat'), r.totals.vat],
                [t('afterVat'), r.totals.subtotal + r.totals.vat],
                [t('reserveLine', { pct: fmtInt(r.reserve.rate * 100) }), r.totals.reserve],
              ].map(([k, v]) => (
                <Box key={k as string} sx={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: tokens.muted }}>{k}</span><span className="num">{fmtMoney(v as number)}</span></Box>
              ))}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 1, borderTop: `1px solid ${tokens.lineStrong}`, fontWeight: 600, fontSize: 16 }}><span>{t('grandTotal')}</span><CountUp value={r.totals.total} format={(v) => fmtMoney(v)} /></Box>
              <Typography variant="caption" sx={{ color: tokens.muted, mt: 0.5 }}>{t(`reserveKind.${r.reserve.kind}`)}</Typography>
              <Typography variant="caption" sx={{ color: tokens.faint, mt: 1 }}>{t('disclaimer')}</Typography>
            </Box>
          </Box>
          <Box sx={{ px: 2.5, pb: 2.5, display: 'grid', gap: 2, gridTemplateColumns: { md: '1fr 1fr' } }}>
            <Box sx={{ border: `1px solid ${tokens.line}`, borderRadius: '12px', p: 2, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              <Typography sx={{ fontSize: 12, color: tokens.muted }}>{t('regime', { regime: r.regime })}</Typography>
              <Typography sx={{ fontSize: 13.5 }} className="num">{t('range', { low: fmtMoney(r.range.subtotalP10, 0), high: fmtMoney(r.range.subtotalP90, 0) })}</Typography>
              <Typography sx={{ fontSize: 11.5, color: tokens.faint }}>{t('rangeHint')}</Typography>
              {r.proposed && (
                <Typography sx={{ mt: 0.5, fontSize: 13, color: r.proposed.belowP10 + r.proposed.aboveP90 ? tokens.warn : tokens.ink2 }}>
                  {t('proposedSummary', { n: fmtInt(r.proposed.lines), ratio: fmtPct(r.proposed.ratio, false), below: fmtInt(r.proposed.belowP10), above: fmtInt(r.proposed.aboveP90) })}
                </Typography>
              )}
            </Box>
            <Box sx={{ border: `1px solid ${tokens.line}`, borderRadius: '12px', p: 2, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>{t('classTitle', { c: r.estimateClass.class, label: r.estimateClass.label })}{r.estimateClass.inferred ? ` · ${t('classAuto')}` : ''}</Typography>
              <Typography sx={{ fontSize: 12.5, color: tokens.ink2 }}>
                {t('classAccuracy', { lo: `${fmtPct(r.estimateClass.accuracy.low[0])} / ${fmtPct(r.estimateClass.accuracy.low[1])}`, hi: `${fmtPct(r.estimateClass.accuracy.high[0])} / ${fmtPct(r.estimateClass.accuracy.high[1])}` })}
              </Typography>
              <Typography sx={{ fontSize: 12, color: tokens.muted }}>
                {t('contingency', {
                  rates: r.estimateClass.contingency.rates[1] === null ? `> ${fmtPct(r.estimateClass.contingency.rates[0], false)}` : `${fmtPct(r.estimateClass.contingency.rates[0], false)} – ${fmtPct(r.estimateClass.contingency.rates[1], false)}`,
                  amount: r.estimateClass.contingency.high === null ? `> ${fmtCompactMoney(r.estimateClass.contingency.low)}` : `${fmtCompactMoney(r.estimateClass.contingency.low)} – ${fmtCompactMoney(r.estimateClass.contingency.high)}`,
                })}
              </Typography>
            </Box>
          </Box>
        </Panel></Reveal>
      )}
      {r && <RegionBasket lines={lines} date={date} reserve={reserve} stamp={r.totals.total} bidders={num(bidders)} months={num(months)} />}
    </>
  );
}

/** The same lines estimated in every region: the basket's cost on the map, +/−% against the national estimate. */
function RegionBasket({ lines, date, reserve, stamp, bidders, months }: { lines: Line[]; date: string; reserve: string; stamp: number; bidders: number | null; months: number | null }) {
  const t = useT('estimate.regions');
  const body = lines.filter((l) => l.description.trim()).map((l) => ({ description: l.description, unit: l.unit || null, quantity: num(l.quantity) }));
  const q = useQuery({
    // keyed on the result it belongs to, so it refreshes with every new estimate
    queryKey: ['estimate-regions', stamp, body, date, reserve, bidders, months],
    queryFn: () => api<{ national: { subtotal: number; total: number; priced: number; lines: number }; regions: Array<{ code: string; name: string; subtotal: number | null; total: number | null; evidence: number; diff: number | null }> }>('/estimate/regions', { method: 'POST', json: { lines: body, date: date || null, reserveRate: Number(reserve) / 100, expectedBidders: bidders, deliveryMonths: months } }),
    enabled: body.length > 0,
  });
  return (
    <Reveal>
      <Panel sx={{ mt: 3 }}>
        <PanelTitle title={t('title')} hint={t('hint')} />
        {!q.data ? <Box><Loading height={320} /><Typography sx={{ mt: 1, fontSize: 12.5, color: tokens.muted }}>{t('loading')}</Typography></Box> : (
          <RegionCompare
            rows={q.data.regions.map((r) => ({ code: r.code, name: r.name, diff: r.diff, amount: r.subtotal }))}
            amountFormat={fmtCompactMoney}
            header={(
              <>
                <Typography sx={{ fontSize: 11.5, color: tokens.muted }}>{t('national')}</Typography>
                <Typography className="mono" sx={{ fontSize: 17, fontWeight: 500 }}>{fmtCompactMoney(q.data.national.subtotal)}</Typography>
                <Typography sx={{ fontSize: 11, color: tokens.faint }}>{t('nationalCap', { p: fmtInt(q.data.national.priced), n: fmtInt(q.data.national.lines) })}</Typography>
              </>
            )}
            rankTitle={t('rank')}
          />
        )}
      </Panel>
    </Reveal>
  );
}
