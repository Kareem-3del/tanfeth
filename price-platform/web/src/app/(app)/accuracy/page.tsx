'use client';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { END } from '@/components/forecast-card';
import { GrowBar, Reveal } from '@/components/motion';
import { ErrorNote, Loading, PageHeader, Panel, PanelTitle, StatRow } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtInt, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Accuracy, BacktestReport, Metrics } from '@/lib/types';
import { tokens } from '@/theme/theme';

/** Backtest results: the evidence that the platform's estimates can be trusted (or not yet). */
export default function AccuracyPage() {
  const t = useT('accuracy');
  const [scope, setScope] = useState<'all' | 'real'>('real');
  const q = useQuery({
    queryKey: ['accuracy'],
    queryFn: () => api<Accuracy>('/accuracy'),
    // the first backtest runs in the background after a restart; poll until it lands
    refetchInterval: (query) => (query.state.data?.report ? false : 5000),
  });
  const d = q.data;
  const report: BacktestReport | null = d ? (scope === 'real' ? d.real : d.report) : null;
  const hasDemo = d?.bySource.some((s) => s.demo);

  return (
    <>
      <PageHeader
        title={t('title')}
        lead={t('lead')}
        action={d?.report && (
          <ToggleButtonGroup size="small" exclusive value={scope} onChange={(_, v) => v && setScope(v)}>
            <ToggleButton value="real">{t('scope.real')}</ToggleButton>
            <ToggleButton value="all">{t('scope.all')}</ToggleButton>
          </ToggleButtonGroup>
        )}
      />
      <ErrorNote error={q.error} />
      {!d?.report ? (
        <Box><Loading height={240} /><Typography sx={{ mt: 1, fontSize: 12.5, color: tokens.muted }}>{t('pending')}</Typography></Box>
      ) : (
        <>
          {hasDemo && scope === 'all' && <Alert severity="warning" sx={{ mb: 2 }}>{t('demoWarning')}</Alert>}
          {d.ranAt && <Typography sx={{ mb: 1.5, fontSize: 12, color: tokens.faint }}>{t('ranAt', { date: fmtDate(d.ranAt), s: fmtInt(Math.round((d.durationMs ?? 0) / 1000)) })}</Typography>}
          {report && <Headline r={report} />}
          {report && <Compare r={report} />}
          {report && <Paired r={report} />}
          <Sources d={d} />
          <ModelFacts d={d} />
          {report && report.bySegment.length > 0 && <Segments r={report} />}
          {d.timeChoice.length > 0 && <TimeChoice d={d} />}
        </>
      )}
    </>
  );
}

function Headline({ r }: { r: BacktestReport }) {
  const t = useT('accuracy.kpi');
  return (
    <StatRow
      items={[
        { label: t('within10'), value: (r.model.within10 ?? 0) * 100, format: (v) => `${fmtInt(v)}٪`, caption: t('within10Cap') },
        { label: t('mdape'), value: (r.model.mdape ?? 0) * 100, format: (v) => `${v.toFixed(1)}٪`, caption: t('mdapeCap') },
        { label: t('coverage'), value: (r.coverage.calibrated ?? r.coverage.raw ?? 0) * 100, format: (v) => `${fmtInt(v)}٪`, caption: t('coverageCap', { raw: fmtPct(r.coverage.raw, false) }) },
        { label: t('cases'), value: r.cases, format: fmtInt, caption: t('casesCap', { f: fmtInt(r.forecasted), from: fmtDate(r.fromDate), to: fmtDate(r.toDate) }) },
      ]}
    />
  );
}

function MetricRow({ label, m, best }: { label: string; m: Metrics; best?: boolean }) {
  return (
    <TableRow>
      <TableCell sx={{ fontWeight: best ? 600 : 400 }}>{label}</TableCell>
      <TableCell sx={END} className="num">{fmtInt(m.n)}</TableCell>
      <TableCell sx={{ ...END, minWidth: 140 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, justifyContent: 'flex-end' }}>
          <span className="num">{fmtPct(m.within10, false)}</span>
          <Box sx={{ width: 60 }}><GrowBar pct={(m.within10 ?? 0) * 100} color={best ? tokens.ink : tokens.faint} height={6} /></Box>
        </Box>
      </TableCell>
      <TableCell sx={END} className="num">{fmtPct(m.within20, false)}</TableCell>
      <TableCell sx={END} className="num">{fmtPct(m.mdape, false)}</TableCell>
      <TableCell sx={END} className="num">{m.bias === null ? '—' : fmtPct(Math.exp(m.bias) - 1)}</TableCell>
    </TableRow>
  );
}

function Compare({ r }: { r: BacktestReport }) {
  const t = useT('accuracy.compare');
  return (
    <Reveal>
      <Panel pad={false} sx={{ mb: 2.5 }}>
        <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('title')} hint={t('hint')} /></Box>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 620 }}>
            <TableHead>
              <TableRow>
                <TableCell>{t('method')}</TableCell>
                <TableCell sx={END}>{t('n')}</TableCell>
                <TableCell sx={END}>{t('within10')}</TableCell>
                <TableCell sx={END}>{t('within20')}</TableCell>
                <TableCell sx={END}>{t('mdape')}</TableCell>
                <TableCell sx={END} title={t('biasHint')}>{t('bias')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <MetricRow label={t('model')} m={r.model} best />
              <MetricRow label={t('naive')} m={r.naive} />
              {r.entity.n > 0 && <MetricRow label={t('entity')} m={r.entity} />}
            </TableBody>
          </Table>
        </Box>
        <Typography sx={{ px: 2.5, py: 1.5, fontSize: 11.5, color: tokens.faint }}>{t('biasHint')}</Typography>
      </Panel>
    </Reveal>
  );
}

function Paired({ r }: { r: BacktestReport }) {
  const t = useT('accuracy.paired');
  const p = r.paired;
  return (
    <Panel sx={{ mb: 2.5 }}>
      <PanelTitle title={t('title')} />
      {!p.n ? <Typography sx={{ fontSize: 13, color: tokens.muted }}>{t('none')}</Typography> : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          <Typography sx={{ fontSize: 14 }}>{t('closer', { v: fmtInt(Math.round((p.modelCloser ?? 0) * p.n)), n: fmtInt(p.n) })}</Typography>
          {p.test && (
            <Typography sx={{ fontSize: 12.5, color: tokens.muted }}>
              {t('test', { verdict: p.test.p < 0.05 ? t('significant') : t('notSignificant'), p: p.test.p < 0.001 ? '< 0.001' : p.test.p.toFixed(3) })}
            </Typography>
          )}
        </Box>
      )}
    </Panel>
  );
}

function Sources({ d }: { d: Accuracy }) {
  const t = useT('accuracy');
  if (!d.bySource.length) return null;
  return (
    <Panel pad={false} sx={{ mb: 2.5 }}>
      <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('sources.title')} /></Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 620 }}>
          <TableHead>
            <TableRow>
              <TableCell>{t('segments.segment')}</TableCell>
              <TableCell sx={END}>{t('compare.n')}</TableCell>
              <TableCell sx={END}>{t('compare.model')} · {t('compare.within10')}</TableCell>
              <TableCell sx={END}>{t('compare.naive')}</TableCell>
              <TableCell sx={END}>{t('compare.entity')}</TableCell>
              <TableCell sx={END}>{t('segments.coverage')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {d.bySource.map((s) => (
              <TableRow key={s.sourceId}>
                <TableCell>{s.name} <Typography component="span" sx={{ fontSize: 11, color: s.demo ? tokens.warn : tokens.muted }}>· {s.demo ? t('sources.demo') : t('sources.real')}</Typography></TableCell>
                <TableCell sx={END} className="num">{fmtInt(s.forecasted)} / {fmtInt(s.cases)}</TableCell>
                <TableCell sx={{ ...END, fontWeight: 500 }} className="num">{fmtPct(s.model.within10, false)}</TableCell>
                <TableCell sx={END} className="num">{fmtPct(s.naive.within10, false)}</TableCell>
                <TableCell sx={END} className="num">{s.entity.n ? `${fmtPct(s.entity.within10, false)} (${fmtInt(s.entity.n)})` : '—'}</TableCell>
                <TableCell sx={END} className="num">{fmtPct(s.coverage.raw, false)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Panel>
  );
}

function ModelFacts({ d }: { d: Accuracy }) {
  const t = useT('accuracy.model');
  const m = d.market;
  const items = [
    { label: t('quantity'), hint: t('quantityHint', { v: fmtPct(Math.pow(2, m.quantityElasticity) - 1) }) },
    { label: t('bidders'), hint: t('biddersHint', { v: fmtPct(Math.pow(2, m.biddersElasticity) - 1), n: fmtInt(m.biddersEvidence) }) },
    { label: t('single'), hint: t('singleHint', { v: fmtPct(Math.exp(m.singleBidPremium) - 1) }) },
    { label: t('estimateGap'), hint: t('estimateGapHint', { v: fmtPct(m.estimateGap), n: fmtInt(m.estimateEvidence) }) },
  ];
  return (
    <Panel sx={{ mb: 2.5 }}>
      <PanelTitle title={t('title')} hint={t('pooling')} />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' } }}>
        {items.map((i) => (
          <Box key={i.label} sx={{ borderInlineStart: `2px solid ${tokens.line}`, paddingInlineStart: 1.5 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 500 }}>{i.label}</Typography>
            <Typography sx={{ fontSize: 12.5, color: tokens.muted }}>{i.hint}</Typography>
          </Box>
        ))}
      </Box>
    </Panel>
  );
}

function Segments({ r }: { r: BacktestReport }) {
  const t = useT('accuracy');
  return (
    <Panel pad={false} sx={{ mb: 2.5 }}>
      <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('segments.title')} /></Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 620 }}>
          <TableHead>
            <TableRow>
              <TableCell>{t('segments.segment')}</TableCell>
              <TableCell sx={END}>{t('compare.n')}</TableCell>
              <TableCell sx={END}>{t('compare.within10')}</TableCell>
              <TableCell sx={END}>{t('compare.mdape')}</TableCell>
              <TableCell sx={END}>{t('compare.entity')}</TableCell>
              <TableCell sx={END}>{t('segments.coverage')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {r.bySegment.map((s) => (
              <TableRow key={s.segment}>
                <TableCell sx={{ maxWidth: 280 }}><Typography noWrap sx={{ fontSize: 13 }}>{s.name}</Typography></TableCell>
                <TableCell sx={END} className="num">{fmtInt(s.n)}</TableCell>
                <TableCell sx={{ ...END, fontWeight: 500 }} className="num">{fmtPct(s.model.within10, false)}</TableCell>
                <TableCell sx={END} className="num">{fmtPct(s.model.mdape, false)}</TableCell>
                <TableCell sx={END} className="num">{s.entity.n ? fmtPct(s.entity.mdape, false) : '—'}</TableCell>
                <TableCell sx={END} className="num">{fmtPct(s.coverage, false)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Panel>
  );
}

function TimeChoice({ d }: { d: Accuracy }) {
  const t = useT('accuracy');
  return (
    <Panel pad={false}>
      <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('time.title')} hint={t('time.hint')} /></Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 560 }}>
          <TableHead>
            <TableRow>
              <TableCell>{t('segments.segment')}</TableCell>
              <TableCell sx={END}>{t('compare.n')}</TableCell>
              <TableCell sx={END}>{t('time.standard')}</TableCell>
              <TableCell sx={END}>{t('time.bidIndex')}</TableCell>
              <TableCell>{t('time.chosen')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {d.timeChoice.map((c) => {
              const name = d.report?.bySegment.find((s) => s.segment === c.segment)?.name ?? c.segment;
              return (
                <TableRow key={c.segment}>
                  <TableCell sx={{ maxWidth: 260 }}><Typography noWrap sx={{ fontSize: 13 }}>{name}</Typography></TableCell>
                  <TableCell sx={END} className="num">{fmtInt(c.n)}</TableCell>
                  <TableCell sx={END} className="num">{c.standard === null ? '—' : fmtPct(Math.exp(c.standard) - 1, false)}</TableCell>
                  <TableCell sx={END} className="num">{c.bidIndex === null ? '—' : fmtPct(Math.exp(c.bidIndex) - 1, false)}</TableCell>
                  <TableCell sx={{ fontSize: 12.5 }}>{c.chosen === 'bid_index' ? t('time.bidIndex') : t('time.standard')}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>
    </Panel>
  );
}
