'use client';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { FileText } from 'lucide-react';
import Link from 'next/link';

import { useT } from '@/lib/i18n';
import { fmtDate, fmtFactor, fmtInt, fmtMoney, fmtPct } from '@/lib/format';
import type { Forecast } from '@/lib/types';
import { tokens } from '@/theme/theme';
import { CountUp, EASE, MotionBox, Stagger, StaggerItem } from './motion';
import { ConfidenceChip, Empty, KindTag } from './ui';

export const END = { textAlign: 'end' } as const;

/** The answer first (expected price + range), then why: each adjustment and the deals it stands on. */
export function ForecastCard({ f, unitLabel, compact = false, studyHref }: { f: Forecast; unitLabel?: string | null; compact?: boolean; studyHref?: string | null }) {
  const t = useT('forecast');
  if (!f.unitPrice) return <Empty title={t('none')} hint={t('noneHint')} />;
  const p = f.unitPrice;
  const span = p.p90 - p.p10 || 1;
  const pos = ((p.p50 - p.p10) / span) * 100;

  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { lg: compact ? '1fr' : '1.1fr 1fr' } }}>
      <Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <ConfidenceChip value={f.confidence} />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t(`basis.${f.basis}`)}</Typography>
        </Box>
        <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography component="div" sx={{ fontSize: 42, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.01em' }}><CountUp key={p.p50} value={p.p50} format={(v) => fmtMoney(v)} /></Typography>
          {unitLabel && <Typography sx={{ color: 'text.secondary' }}>/ {unitLabel}</Typography>}
        </Box>
        {/* range bar: low on the start side (right in RTL), high at the end */}
        <Box sx={{ mt: 2.5 }}>
          <Box sx={{ position: 'relative', height: 10, borderRadius: 99, bgcolor: tokens.sunken }}>
            <MotionBox
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.8, ease: EASE }}
              sx={{ position: 'absolute', inset: 0, borderRadius: 99, background: `linear-gradient(to left, ${tokens.sunken}, ${tokens.lineStrong} 50%, ${tokens.sunken})` }}
            />
            {/* the marker travels from the low end to the expected price */}
            <MotionBox
              key={p.p50}
              initial={{ insetInlineStart: '0%', scale: 0.6 }}
              animate={{ insetInlineStart: `${pos}%`, scale: 1 }}
              transition={{ duration: 1, ease: EASE, delay: 0.2 }}
              sx={{ position: 'absolute', top: '50%', width: 18, height: 18, marginTop: '-9px', marginInlineStart: '-9px', borderRadius: '50%', border: `3px solid ${tokens.surface}`, background: tokens.ink, boxShadow: '0 0 0 1px rgba(17,17,17,.15), 0 2px 6px rgba(17,17,17,.2)' }}
            />
          </Box>
          <Box sx={{ mt: 1, display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'text.secondary' }}>
            <span>{t('low')} <b className="num" style={{ fontWeight: 500, color: tokens.ink2 }}>{fmtMoney(p.p10)}</b></span>
            <span>{t('high')} <b className="num" style={{ fontWeight: 500, color: tokens.ink2 }}>{fmtMoney(p.p90)}</b></span>
          </Box>
        </Box>
        {f.offers && <Typography variant="body2" sx={{ mt: 2, color: tokens.ink2 }}>{t('offers', { typical: fmtMoney(f.offers.typical), high: fmtMoney(f.offers.high) })}</Typography>}
        <Typography variant="caption" sx={{ display: 'block', mt: 1, color: 'text.secondary' }}>
          {t('evidence', { n: fmtInt(f.evidence.observations), c: fmtInt(f.evidence.contracts), date: fmtDate(f.evidence.newest) })}
        </Typography>
        <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: 'text.secondary' }}>
          {f.calibration ? t('calibrated', { n: fmtInt(f.calibration.n) }) : t('calibrationPending')}
        </Typography>
        {new Date(f.pricingDate).getTime() - Date.now() > 20 * 864e5 && (
          <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: 'text.secondary' }}>{t('pricingDate', { date: fmtDate(f.pricingDate) })}</Typography>
        )}
        {f.competition?.singleBidUnitPrice && f.competition.assumedBidders > 1 && (
          <Typography variant="body2" sx={{ mt: 1, color: tokens.ink2 }}>{t('competition', { n: fmtInt(f.competition.assumedBidders), single: fmtMoney(f.competition.singleBidUnitPrice) })}</Typography>
        )}
        {f.position && (
          <Alert severity={f.position.zone === 'inside' ? 'success' : 'warning'} sx={{ mt: 1.5, fontSize: 12.5 }}>
            {t(`position.${f.position.zone}`, { p: fmtInt(Math.round(f.position.percentile * 100)) })} · {fmtMoney(f.position.proposed)}
          </Alert>
        )}
        {f.basis === 'similar' && f.similarProducts.length > 0 && (
          <Alert severity="warning" sx={{ mt: 1.5, fontSize: 12.5 }}>{t('similarNote', { names: f.similarProducts.slice(0, 3).map((s) => s.name).join('، ') })}</Alert>
        )}
        {f.rules && <RulesStrip f={f} />}
        {studyHref && (
          <Box component={Link} href={studyHref} sx={{ mt: 1.5, display: 'inline-flex', alignItems: 'center', gap: 0.75, fontSize: 13, color: tokens.ink, fontWeight: 500 }}>
            <FileText size={15} aria-hidden /> {t('study')}
          </Box>
        )}
      </Box>
      {f.components && !compact && <Waterfall f={f} />}
    </Box>
  );
}

/** The sample rules a price study must meet, as small plain statements. */
function RulesStrip({ f }: { f: Forecast }) {
  const t = useT('forecast.rules');
  const r = f.rules!;
  const items: Array<{ text: string; warn?: boolean }> = [
    r.minimumMet ? { text: t('deals', { n: fmtInt(f.evidence.deals) }) } : { text: t('dealsLow'), warn: true },
    r.meanShown && r.mean !== null ? { text: `${t('cv', { v: fmtPct(r.cv, false) })} · ${t('mean', { v: fmtMoney(r.mean) })}` } : { text: t('meanHidden'), warn: r.cv !== null },
  ];
  if (r.agedShare > 0.5) items.push({ text: t('aged', { v: fmtPct(r.agedShare, false) }) });
  if (f.evidence.screened > 0) items.push({ text: t('screened', { n: fmtInt(f.evidence.screened) }), warn: true });
  return (
    <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Typography sx={{ fontSize: 11.5, fontWeight: 500, color: tokens.muted }}>{t('title')}</Typography>
      {items.map((i) => (
        <Typography key={i.text} sx={{ fontSize: 12, color: i.warn ? tokens.warn : tokens.ink2, display: 'flex', gap: 0.75, '&::before': { content: '""', mt: '7px', width: 5, height: 5, borderRadius: 99, flexShrink: 0, bgcolor: i.warn ? tokens.warn : tokens.faint } }}>{i.text}</Typography>
      ))}
    </Box>
  );
}

/** How the expected price was built from what was paid: one line per adjustment. */
export function Waterfall({ f }: { f: Forecast }) {
  const t = useT('forecast');
  const c = f.components!;
  const rows = [
    { key: 'kind', factor: c.kind, note: t('why.kind') },
    {
      key: 'time', factor: c.time,
      note: f.timeSource === 'bid_index' ? t('why.timeBidIndex') : f.timeSource === 'index' ? t('why.timeIndex', { series: f.indexSeries ?? '' }) : f.timeSource === 'mixed' ? (f.indexSeries?.startsWith('bid:') ? t('why.timeBidMixed') : t('why.timeMixed')) : t('why.timeTrend'),
    },
    { key: 'region', factor: c.region, note: t('why.region') },
    { key: 'quantity', factor: c.quantity, note: t('why.quantity') },
    { key: 'bidders', factor: c.bidders ?? 1, note: t('why.bidders') },
  ];
  const line = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 };
  return (
    <Stagger gap={0.09} delay={0.15} sx={{ border: `1px solid ${tokens.line}`, borderRadius: '14px', bgcolor: tokens.paper, p: 2 }}>
      <Typography sx={{ mb: 1.5, fontSize: 12.5, fontWeight: 500, color: tokens.ink2 }}>{t('why.title')}</Typography>
      <StaggerItem sx={{ ...line, pb: 1, borderBottom: `1px solid ${tokens.line}` }}>
        <span>{t('why.base')}</span><b className="num" style={{ fontWeight: 500 }}>{fmtMoney(c.base)}</b>
      </StaggerItem>
      {rows.map((r) => (
        <StaggerItem key={r.key} sx={{ py: 1, borderBottom: `1px solid ${tokens.line}` }}>
          <Box sx={line}>
            <span style={{ color: tokens.ink2 }}>{t(`why.${r.key}Label`)}</span>
            <Box component="span" className="num" sx={{ fontWeight: 500, color: r.factor > 1.0005 ? tokens.up : r.factor < 0.9995 ? tokens.down : tokens.muted }}>
              {fmtFactor(r.factor)} <Box component="span" sx={{ fontSize: 11.5, fontWeight: 400, color: tokens.faint }}>({fmtPct(r.factor - 1)})</Box>
            </Box>
          </Box>
          <Typography sx={{ mt: 0.25, fontSize: 11.5, color: tokens.faint }}>{r.note}</Typography>
        </StaggerItem>
      ))}
      <StaggerItem sx={{ ...line, mt: 1, px: 1.25, py: 1, borderRadius: '10px', background: tokens.brassSoft }}>
        <b style={{ fontWeight: 600, color: tokens.brassStrong }}>{t('why.result')}</b><b className="num" style={{ fontWeight: 700, color: tokens.brassStrong }}>{fmtMoney(f.unitPrice!.p50)}</b>
      </StaggerItem>
    </Stagger>
  );
}

export function Comparables({ f }: { f: Forecast }) {
  const t = useT('forecast');
  if (!f.comparables.length) return null;
  const maxW = Math.max(...f.comparables.map((x) => x.weight));
  return (
    <Box sx={{ overflowX: 'auto', border: `1px solid ${tokens.line}`, borderRadius: '14px' }}>
      <Table size="small" sx={{ minWidth: 620 }}>
        <TableHead>
          <TableRow>
            <TableCell>{t('cmp.kind')}</TableCell>
            <TableCell>{t('cmp.date')}</TableCell>
            <TableCell>{t('cmp.region')}</TableCell>
            <TableCell sx={END}>{t('cmp.paid')}</TableCell>
            <TableCell sx={END}>{t('cmp.adjusted')}</TableCell>
            <TableCell sx={END}>{t('cmp.weight')}</TableCell>
            <TableCell>{t('cmp.flags')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {f.comparables.map((c) => (
            <TableRow key={c.id}>
              <TableCell><KindTag kind={c.kind} awarded={c.awarded} /></TableCell>
              <TableCell>{fmtDate(c.date)}</TableCell>
              <TableCell>{c.regionName ?? '—'}</TableCell>
              <TableCell sx={END} className="num">{fmtMoney(c.originalPrice)}</TableCell>
              <TableCell sx={{ ...END, fontWeight: 500 }} className="num">{fmtMoney(c.adjustedPrice)}</TableCell>
              <TableCell sx={END}><MotionBox initial={{ width: 0 }} animate={{ width: Math.max(6, (c.weight / maxW) * 64) }} transition={{ duration: 0.7, ease: EASE }} sx={{ display: 'inline-block', height: 6, borderRadius: 99, background: tokens.ink }} /></TableCell>
              <TableCell sx={{ fontSize: 11.5, color: tokens.warn }}>{[c.screened && t('cmp.screened'), c.leak && t('cmp.leak')].filter(Boolean).join(' · ')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
