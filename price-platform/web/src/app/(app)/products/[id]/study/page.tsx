'use client';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Printer } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

import { END } from '@/components/forecast-card';
import { ErrorNote, KindTag, Loading, Panel, PanelTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtFactor, fmtInt, fmtMoney, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { PriceStudy } from '@/lib/types';
import { tokens } from '@/theme/theme';

/**
 * تقرير دراسة الأسعار — one item's estimate as an auditor needs it: the basis
 * of every price (IR Art 27), the full series with excluded rows and why, the
 * method, the result, and who prepared / approves it. Prints on its own.
 */
export default function PriceStudyPage() {
  const t = useT('study');
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const qs = sp.toString();
  const q = useQuery({ queryKey: ['study', id, qs], queryFn: () => api<PriceStudy>(`/products/${id}/study${qs ? `?${qs}` : ''}`) });
  const d = q.data;

  return (
    <Box sx={{ maxWidth: 1080, mx: 'auto' }}>
      <Box className="no-print" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Button component={Link} href={`/products/${id}`} size="small" startIcon={<ArrowRight size={15} />}>{t('back')}</Button>
        <Button variant="contained" size="small" startIcon={<Printer size={15} />} onClick={() => window.print()} disabled={!d}>{t('print')}</Button>
      </Box>
      <ErrorNote error={q.error} />
      {!d ? <Loading /> : (
        <>
          <Panel sx={{ mb: 2 }}>
            <Typography sx={{ fontSize: 12, color: tokens.muted }}>{t('title')}</Typography>
            <Typography variant="h1" sx={{ mt: 0.5, fontSize: 24 }}>{d.item.name}</Typography>
            <Box sx={{ mt: 2, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' } }}>
              <Field label={t('classification')} value={d.item.classificationCode ? `${d.item.classificationCode}${d.item.classificationName ? ` · ${d.item.classificationName}` : ''}` : '—'} />
              <Field label={t('unit')} value={d.item.unitLabel ?? d.item.unit ?? '—'} />
              <Field label={t('quantity')} value={d.request.quantity ? fmtInt(d.request.quantity) : '—'} />
              <Field label={t('region')} value={d.request.regionName ?? t('allRegions')} />
              <Field label={t('date')} value={fmtDate(d.request.date)} />
              <Field label={t('pricingDate')} value={fmtDate(d.request.pricingDate)} />
              <Field label={t('bidders')} value={fmtInt(d.result.competition?.assumedBidders ?? null)} />
              <Field label={t('regime')} value={`${d.regime}هـ`} />
            </Box>
          </Panel>

          <Box sx={{ display: 'grid', gap: 2, mb: 2, gridTemplateColumns: { md: '1fr 1fr' } }}>
            <Panel>
              <PanelTitle title={t('result')} />
              {d.result.unitPrice ? (
                <>
                  <Line label={t('p10')} value={fmtMoney(d.result.unitPrice.p10)} />
                  <Line label={t('p50')} value={fmtMoney(d.result.unitPrice.p50)} strong />
                  <Line label={t('p90')} value={fmtMoney(d.result.unitPrice.p90)} />
                  {d.result.uncalibrated && (
                    <Typography sx={{ mt: 0.5, fontSize: 11.5, color: tokens.faint }}>{t('uncalibrated', { lo: fmtMoney(d.result.uncalibrated.p10), hi: fmtMoney(d.result.uncalibrated.p90) })}</Typography>
                  )}
                  {d.result.estimate && (
                    <Box sx={{ mt: 2, pt: 1.5, borderTop: `1px solid ${tokens.line}` }}>
                      <Typography sx={{ fontSize: 12.5, fontWeight: 500, mb: 0.5 }}>{t('estimate')}</Typography>
                      <Line label={t('subtotal')} value={fmtMoney(d.result.estimate.subtotal)} />
                      <Line label={t('vat')} value={fmtMoney(d.result.estimate.vat)} />
                      <Line label={`${t('reserve')} (${fmtInt(d.reserve.rate * 100)}٪)`} value={fmtMoney(d.result.estimate.reserve)} />
                      <Line label={t('total')} value={fmtMoney(d.result.estimate.total)} strong />
                      <Typography sx={{ mt: 0.5, fontSize: 11.5, color: tokens.muted }}>{d.reserve.basis}</Typography>
                    </Box>
                  )}
                </>
              ) : <Typography sx={{ color: tokens.muted }}>—</Typography>}
            </Panel>
            <Panel>
              <PanelTitle title={t('method')} />
              <Line label={t('statistic')} value={t('statisticValue')} />
              <Typography sx={{ fontSize: 12, color: tokens.ink2, mb: 1 }}>{d.method.why}</Typography>
              <Typography sx={{ fontSize: 11.5, color: tokens.muted, mb: 1.5 }}>{t('weights')}</Typography>
              <Typography sx={{ fontSize: 12.5, fontWeight: 500, mb: 0.5 }}>{t('adjustments')}</Typography>
              {d.method.adjustments && (['kind', 'time', 'region', 'quantity', 'bidders'] as const).map((k) => (
                <Line key={k} label={`${t(`adj.${k}`)}${k === 'time' ? ` — ${t(`time.${d.method.timeSource}`)}` : ''}`} value={`${fmtFactor(d.method.adjustments![k] ?? 1)} (${fmtPct((d.method.adjustments![k] ?? 1) - 1)})`} />
              ))}
              {d.result.rules && (
                <Box sx={{ mt: 1.5, pt: 1.5, borderTop: `1px solid ${tokens.line}` }}>
                  <Typography sx={{ fontSize: 12.5, fontWeight: 500, mb: 0.5 }}>{t('rules')}</Typography>
                  <Line label={t('rule.deals')} value={`${fmtInt(d.result.evidence.deals)} · ${d.result.rules.minimumMet ? t('rule.met') : t('rule.notMet')}`} />
                  <Line label={t('rule.cv')} value={fmtPct(d.result.rules.cv, false)} />
                  <Line label={t('rule.mean')} value={d.result.rules.meanShown ? fmtMoney(d.result.rules.mean) : t('rule.meanHidden')} />
                </Box>
              )}
            </Panel>
          </Box>

          <Panel sx={{ mb: 2 }}>
            <PanelTitle title={t('bases')} />
            {Object.entries(d.bases).map(([k, v]) => <Typography key={k} sx={{ fontSize: 12.5, color: tokens.ink2 }}>• {v}</Typography>)}
          </Panel>

          <Panel pad={false} sx={{ mb: 2 }}>
            <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('series', { n: fmtInt(d.series.length) })} hint={t('seriesHint')} /></Box>
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small" sx={{ minWidth: 900, '& td, & th': { fontSize: 12 } }}>
                <TableHead>
                  <TableRow>
                    <TableCell>{t('col.date')}</TableCell>
                    <TableCell>{t('col.kind')}</TableCell>
                    <TableCell>{t('col.basis')}</TableCell>
                    <TableCell>{t('col.region')}</TableCell>
                    <TableCell sx={END}>{t('col.qty')}</TableCell>
                    <TableCell sx={END}>{t('col.bidders')}</TableCell>
                    <TableCell sx={END}>{t('col.price')}</TableCell>
                    <TableCell sx={END}>{t('col.adjusted')}</TableCell>
                    <TableCell>{t('col.status')}</TableCell>
                    <TableCell>{t('col.ref')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {d.series.map((s) => (
                    <TableRow key={s.id} sx={{ opacity: s.included ? 1 : 0.62 }}>
                      <TableCell>{fmtDate(s.date)}</TableCell>
                      <TableCell><KindTag kind={s.kind} awarded={s.awarded} /></TableCell>
                      <TableCell sx={{ maxWidth: 160 }}><Typography noWrap sx={{ fontSize: 11.5 }}>{d.bases[s.basis]}</Typography></TableCell>
                      <TableCell>{s.region ?? '—'}</TableCell>
                      <TableCell sx={END} className="num">{s.quantity === null ? '—' : fmtInt(s.quantity)}</TableCell>
                      <TableCell sx={END} className="num">{s.bidders ?? '—'}</TableCell>
                      <TableCell sx={END} className="num">{fmtMoney(s.unitPrice)}</TableCell>
                      <TableCell sx={{ ...END, fontWeight: 500 }} className="num">{s.adjustedPrice === null ? '—' : fmtMoney(s.adjustedPrice)}</TableCell>
                      <TableCell sx={{ color: s.included ? tokens.ink2 : tokens.warn }}>
                        {s.included ? t('included') : t(`reason.${s.reason ?? 'not_used'}`)}{s.screened ? ` · ${t('screened')}` : ''}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 160 }}><Typography noWrap sx={{ fontSize: 11.5, color: tokens.muted }}>{s.reference ?? t('hidden')}</Typography></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </Panel>

          <Panel>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(3, minmax(0, 1fr))' } }}>
              <Field label={t('preparedBy')} value={d.preparedBy?.name ?? '—'} />
              <Field label={t('generatedAt')} value={fmtDate(d.generatedAt)} />
              <Field label={t('approvedBy')} value={d.approval.approvedBy ?? t('approvalBlank')} />
            </Box>
            <Typography sx={{ mt: 2, fontSize: 11.5, color: tokens.faint }}>{t('disclaimer')}</Typography>
          </Panel>
        </>
      )}
    </Box>
  );
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box>
      <Typography sx={{ fontSize: 11.5, color: tokens.muted }}>{label}</Typography>
      <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>{value}</Typography>
    </Box>
  );
}

function Line({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.4, fontSize: 13, fontWeight: strong ? 600 : 400 }}>
      <span style={{ color: strong ? tokens.ink : tokens.ink2 }}>{label}</span>
      <span className="num">{value}</span>
    </Box>
  );
}
