'use client';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { PieChart } from '@mui/x-charts/PieChart';
import { useQuery } from '@tanstack/react-query';
import { LtrChart } from '@/components/ltr-chart';
import {
  Brain, CheckCircle2, Filter, GitMerge, Inbox, ListChecks, ShieldAlert, Sparkles, X, type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';

import { END } from '@/components/forecast-card';
import { CountUp, GrowBar, Reveal, Stagger, StaggerItem } from '@/components/motion';
import { Delta, ErrorNote, KindTag, Loading, PageHeader, Panel, PanelTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtInt, fmtMoney, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Kind } from '@/lib/types';
import { gradient, tokens } from '@/theme/theme';

interface Sector { segment: string | null; name: string | null; annualTrend: number; trendEvidence: number; offerPremium: number; estimateGap: number; quantityElasticity: number; spread: number; regions: number }
interface Summary {
  stages: {
    received: { payloads: number; contracts: number };
    lines: { total: number; contract: number; offer: number; estimate: number };
    cleaned: { unitOk: number; noUnit: number; noPrice: number; lumpSum: number };
    matched: { catalog: number; exact: number; fuzzy: number; created: number; human: number; waiting: number };
    checked: { outlier: number; unitSuspect: number; excluded: number };
    model: { usable: number; products: number; sectors: number };
    review: { open: number; accepted: number; rejected: number; ai: number; rule: number };
  };
  model: { global: Sector; sectors: Sector[] };
  recent: Array<{ id: string; title: string; receivedAt: string; source: string; demo: boolean; lines: number; linked: number; created: number; waiting: number; flagged: number }>;
}
interface Trace {
  contract: { id: string; title: string | null; source: string | null; status: string; contractDate: string | null; region: string | null; value: number | null; estimateValue: number | null; biddersCount: number; receivedAt: string };
  lines: Array<{ id: string; kind: Kind; awarded: boolean; party: string | null; raw: string; normalized: string; tokens: Array<{ text: string; concept: boolean }>; unitRaw: string | null; unitLabel: string | null; quantity: number | null; unitPrice: number | null; classificationCode: string | null; matchMethod: string | null; matchScore: number | null; productName: string | null; flags: string[]; excluded: boolean; used: boolean }>;
}

export default function PipelinePage() {
  const t = useT('pipeline');
  const q = useQuery({ queryKey: ['pipeline'], queryFn: () => api<Summary>('/pipeline'), refetchInterval: 15_000 });
  const [trace, setTrace] = useState<string | null>(null);
  const d = q.data;

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} lead={t('lead')} />
      <ErrorNote error={q.error} />
      {!d ? <Loading height={260} /> : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Reveal><Flow d={d} /></Reveal>
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { lg: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
            <Reveal inView><Matching d={d} /></Reveal>
            <Reveal inView delay={0.06}><Stops d={d} /></Reveal>
          </Box>
          <Reveal inView><Learned d={d} /></Reveal>
          <Reveal inView><Recent d={d} onOpen={setTrace} /></Reveal>
        </Box>
      )}
      <TraceDialog id={trace} onClose={() => setTrace(null)} />
    </>
  );
}

/** The flow itself: seven steps, each with what came in and what moved on. */
function Flow({ d }: { d: Summary }) {
  const t = useT('pipeline');
  const s = d.stages;
  const linked = s.matched.catalog + s.matched.exact + s.matched.fuzzy + s.matched.human + s.matched.created;
  const steps: Array<{ key: string; icon: LucideIcon; value: number; sub: string; tone?: 'warn' | 'ok' | 'ai' }> = [
    { key: 'received', icon: Inbox, value: s.received.contracts, sub: t('flow.receivedSub', { n: fmtInt(s.received.payloads) }) },
    { key: 'lines', icon: ListChecks, value: s.lines.total, sub: t('flow.linesSub', { c: fmtInt(s.lines.contract), o: fmtInt(s.lines.offer), e: fmtInt(s.lines.estimate) }) },
    { key: 'cleaned', icon: Filter, value: s.cleaned.unitOk, sub: t('flow.cleanedSub', { n: fmtInt(s.cleaned.noUnit + s.cleaned.noPrice + s.cleaned.lumpSum) }) },
    { key: 'matched', icon: GitMerge, value: linked, sub: t('flow.matchedSub', { n: fmtInt(s.matched.waiting) }) },
    { key: 'checked', icon: ShieldAlert, value: s.checked.outlier + s.checked.unitSuspect, sub: t('flow.checkedSub'), tone: 'warn' },
    { key: 'review', icon: Sparkles, value: s.review.open, sub: t('flow.reviewSub', { a: fmtInt(s.review.accepted), r: fmtInt(s.review.rejected) }), tone: 'ai' },
    { key: 'model', icon: Brain, value: s.model.usable, sub: t('flow.modelSub', { p: fmtInt(s.model.products), s: fmtInt(s.model.sectors) }), tone: 'ok' },
  ];
  const max = s.lines.total || 1;
  return (
    <Panel>
      <PanelTitle title={t('flow.title')} hint={t('flow.hint')} />
      <Box sx={{ position: 'relative' }}>
        {/* the conveyor: a dashed line that keeps flowing behind the steps */}
        <Box aria-hidden sx={{ display: { xs: 'none', lg: 'block' }, position: 'absolute', insetInline: 24, top: 30, height: 4, zIndex: 0 }}>
          <svg width="100%" height="4" preserveAspectRatio="none">
            <line x1="0" x2="100%" y1="2" y2="2" stroke={tokens.lineStrong} strokeWidth="2" strokeDasharray="6 6" style={{ animation: 'flow 1.2s linear infinite reverse' }} />
          </svg>
        </Box>
        <Stagger gap={0.1} sx={{ position: 'relative', zIndex: 1, display: 'grid', gap: 1.25, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(7, 1fr)' } }}>
          {steps.map((st, i) => {
            const Icon = st.icon;
            const color = st.tone === 'warn' ? tokens.warn : st.tone === 'ok' ? tokens.down : st.tone === 'ai' ? tokens.brassStrong : tokens.ink;
            const share = i >= 1 && st.key !== 'checked' && st.key !== 'review' ? st.value / max : null;
            const last = i === steps.length - 1;
            return (
              <StaggerItem
                key={st.key}
                hover
                sx={{
                  position: 'relative', border: `1px solid ${last ? 'transparent' : tokens.line}`, borderRadius: '14px', p: 1.75,
                  bgcolor: tokens.surface, color: last ? '#fff' : undefined, background: last ? gradient.night : undefined,
                  boxShadow: last ? '0 16px 40px -20px rgba(8,13,28,.8)' : '0 1px 2px rgb(11 18 32 / .04)',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.25 }}>
                  <Box sx={{ width: 32, height: 32, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: last ? 'rgba(255,255,255,.1)' : tokens.sunken, color: last ? '#4ade80' : color }}><Icon size={16} /></Box>
                  <Typography sx={{ fontSize: 11, fontWeight: 600, color: last ? 'rgba(255,255,255,.5)' : tokens.faint }} className="num">0{i + 1}</Typography>
                </Box>
                <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: last ? '#4ade80' : color }}>{t(`flow.${st.key}`)}</Typography>
                <Typography component="div" sx={{ fontSize: 26, fontWeight: 700, lineHeight: 1.3 }}><CountUp value={st.value} format={fmtInt} /></Typography>
                <Typography sx={{ fontSize: 11.5, color: last ? 'rgba(255,255,255,.6)' : 'text.secondary', lineHeight: 1.5 }}>{st.sub}</Typography>
                {share !== null && (
                  <Box sx={{ mt: 1.25, height: 4, borderRadius: 99, bgcolor: last ? 'rgba(255,255,255,.12)' : tokens.sunken, overflow: 'hidden' }}>
                    <GrowBar pct={share * 100} color={last ? '#4ade80' : color} height={4} delay={0.3 + i * 0.08} />
                  </Box>
                )}
              </StaggerItem>
            );
          })}
        </Stagger>
      </Box>
    </Panel>
  );
}

function Matching({ d }: { d: Summary }) {
  const t = useT('pipeline');
  const m = d.stages.matched;
  const data = [
    { id: 'catalog', value: m.catalog, label: t('match.catalog'), color: tokens.ink },
    { id: 'exact', value: m.exact, label: t('match.exact'), color: '#9a9a94' },
    { id: 'fuzzy', value: m.fuzzy, label: t('match.fuzzy'), color: '#3b82f6' },
    { id: 'created', value: m.created, label: t('match.created'), color: tokens.amber },
    { id: 'human', value: m.human, label: t('match.human'), color: tokens.down },
    { id: 'waiting', value: m.waiting, label: t('match.waiting'), color: tokens.warn },
  ].filter((x) => x.value > 0);
  return (
    <Panel>
      <PanelTitle title={t('match.title')} hint={t('match.hint')} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '180px minmax(0, 1fr)' }, gap: 2, alignItems: 'center' }}>
        <LtrChart sx={{ height: 180 }}>
          <PieChart series={[{ data, innerRadius: 52, outerRadius: 82, paddingAngle: 1.5, cornerRadius: 3 }]} hideLegend height={180} />
        </LtrChart>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {data.map((x) => (
            <Box key={x.id} sx={{ display: 'grid', gridTemplateColumns: '10px 1fr auto', alignItems: 'start', gap: 1 }}>
              <Box sx={{ mt: 0.75, width: 10, height: 10, borderRadius: '3px', bgcolor: x.color }} />
              <Box>
                <Typography sx={{ fontSize: 13, fontWeight: 500 }}>{x.label}</Typography>
                <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{t(`match.${x.id}Note`)}</Typography>
              </Box>
              <Typography className="num" sx={{ fontSize: 13.5, fontWeight: 600 }}>{fmtInt(x.value)}</Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Panel>
  );
}

/** Why lines did not reach the model — each a rule with a reason, none silently dropped. */
function Stops({ d }: { d: Summary }) {
  const t = useT('pipeline');
  const s = d.stages;
  const rows = [
    { key: 'noPrice', v: s.cleaned.noPrice },
    { key: 'noUnit', v: s.cleaned.noUnit },
    { key: 'lumpSum', v: s.cleaned.lumpSum },
    { key: 'waiting', v: s.matched.waiting },
    { key: 'unitSuspect', v: s.checked.unitSuspect },
    { key: 'outlier', v: s.checked.outlier },
    { key: 'excluded', v: s.checked.excluded },
  ];
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <Panel>
      <PanelTitle title={t('stops.title')} hint={t('stops.hint')} />
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {rows.map((r) => (
          <Box key={r.key} sx={{ display: 'grid', gridTemplateColumns: '140px 1fr 48px', alignItems: 'center', gap: 1.5 }}>
            <Typography sx={{ fontSize: 13, color: tokens.ink2 }}>{t(`stops.${r.key}`)}</Typography>
            <Box sx={{ height: 10, borderRadius: 99, bgcolor: tokens.sunken, overflow: 'hidden' }}>
              {r.v > 0 && <GrowBar pct={Math.max(3, (r.v / max) * 100)} color={tokens.warn} height={10} />}
            </Box>
            <Typography className="num" sx={{ fontSize: 13, fontWeight: 600, textAlign: 'end', color: r.v ? tokens.ink : tokens.faint }}>{fmtInt(r.v)}</Typography>
          </Box>
        ))}
      </Box>
    </Panel>
  );
}

/** What the model learnt per sector — the numbers every forecast applies. */
function Learned({ d }: { d: Summary }) {
  const t = useT('pipeline');
  const rows = [{ ...d.model.global, name: t('learned.all') }, ...d.model.sectors];
  return (
    <Panel pad={false}>
      <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('learned.title')} hint={t('learned.hint')} /></Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 860 }}>
          <TableHead>
            <TableRow>
              <TableCell>{t('learned.sector')}</TableCell>
              <TableCell sx={END}>{t('learned.trend')}</TableCell>
              <TableCell sx={END}>{t('learned.offer')}</TableCell>
              <TableCell sx={END}>{t('learned.estimate')}</TableCell>
              <TableCell sx={END}>{t('learned.quantity')}</TableCell>
              <TableCell sx={END}>{t('learned.spread')}</TableCell>
              <TableCell sx={END}>{t('learned.evidence')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((s, i) => (
              <TableRow key={s.segment ?? 'all'} sx={i === 0 ? { bgcolor: tokens.paper, '& td': { fontWeight: 600 } } : undefined}>
                <TableCell>{s.name}</TableCell>
                <TableCell sx={END}><Delta value={s.annualTrend} /></TableCell>
                <TableCell sx={END}><Delta value={s.offerPremium} /></TableCell>
                <TableCell sx={END}><Delta value={s.estimateGap} /></TableCell>
                <TableCell sx={END}><Delta value={Math.pow(2, s.quantityElasticity) - 1} /></TableCell>
                <TableCell sx={END} className="num">±{fmtPct(s.spread, false)}</TableCell>
                <TableCell sx={{ ...END, color: 'text.secondary' }} className="num">{fmtInt(s.trendEvidence)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Typography variant="caption" sx={{ display: 'block', px: 2.5, py: 1.5, color: tokens.faint }}>{t('learned.note')}</Typography>
    </Panel>
  );
}

function Recent({ d, onOpen }: { d: Summary; onOpen: (id: string) => void }) {
  const t = useT('pipeline');
  return (
    <Panel pad={false}>
      <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('recent.title')} hint={t('recent.hint')} /></Box>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>{t('recent.contract')}</TableCell>
            <TableCell sx={END}>{t('recent.lines')}</TableCell>
            <TableCell sx={END}>{t('recent.linked')}</TableCell>
            <TableCell sx={END}>{t('recent.waiting')}</TableCell>
            <TableCell sx={END}>{t('recent.flagged')}</TableCell>
            <TableCell sx={END}>{t('recent.received')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {d.recent.map((c, i) => (
            <TableRow key={c.id} hover onClick={() => onOpen(c.id)} className="row-in" style={{ animationDelay: `${Math.min(i, 20) * 25}ms` }} sx={{ cursor: 'pointer' }}>
              <TableCell sx={{ maxWidth: 360 }}>
                <Typography noWrap sx={{ fontSize: 13, fontWeight: 500 }}>{c.title}</Typography>
                <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{c.source}</Typography>
              </TableCell>
              <TableCell sx={END} className="num">{fmtInt(c.lines)}</TableCell>
              <TableCell sx={{ ...END, color: tokens.down }} className="num">{fmtInt(c.linked + c.created)}</TableCell>
              <TableCell sx={{ ...END, color: c.waiting ? tokens.warn : tokens.faint }} className="num">{fmtInt(c.waiting)}</TableCell>
              <TableCell sx={{ ...END, color: c.flagged ? tokens.warn : tokens.faint }} className="num">{fmtInt(c.flagged)}</TableCell>
              <TableCell sx={{ ...END, color: 'text.secondary' }}>{fmtDate(c.receivedAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

/** One contract, line by line: raw text → cleaned → unit → matched product → checks → used or held. */
function TraceDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useT('pipeline');
  const tp = useT('product');
  const q = useQuery({ queryKey: ['trace', id], queryFn: () => api<Trace>(`/pipeline/contracts/${id}`), enabled: !!id });
  const d = q.data;
  return (
    <Dialog open={!!id} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box>
          <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{d?.contract.title ?? t('trace.hiddenTitle')}</Typography>
          {d && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{[d.contract.source, d.contract.region, fmtDate(d.contract.contractDate), t('trace.bidders', { n: d.contract.biddersCount }), d.contract.value !== null && fmtMoney(d.contract.value)].filter(Boolean).join(' · ')}</Typography>}
        </Box>
        <IconButton onClick={onClose} aria-label={t('trace.close')}><X size={18} /></IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ bgcolor: tokens.paper }}>
        {!d ? <Loading height={300} /> : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {d.lines.map((l) => (
              <Box key={l.id} sx={{ bgcolor: tokens.surface, border: `1px solid ${l.used ? tokens.line : tokens.warn + '55'}`, borderRadius: '10px', p: 1.5 }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1 }}>
                  <KindTag kind={l.kind} awarded={l.awarded} />
                  {l.party && <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{l.party}</Typography>}
                  <Box sx={{ marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 0.5, fontSize: 12, color: l.used ? tokens.down : tokens.warn }}>
                    {l.used ? <CheckCircle2 size={14} /> : <ShieldAlert size={14} />}
                    {l.used ? t('trace.used') : t('trace.held')}
                  </Box>
                </Box>
                <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: { md: 'minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 0.7fr) minmax(0, 1.2fr)' }, alignItems: 'stretch' }}>
                  <Step label={t('trace.raw')}>
                    <Typography sx={{ fontSize: 13 }}>{l.raw}</Typography>
                    <Typography className="num" sx={{ fontSize: 12, color: 'text.secondary' }}>{fmtMoney(l.unitPrice)} × {fmtInt(l.quantity)} {l.unitRaw ?? ''}</Typography>
                  </Step>
                  <Step label={t('trace.cleaned')}>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {l.tokens.map((tk, i) => <Chip key={i} size="small" label={tk.text} sx={{ height: 20, fontSize: 11, bgcolor: tk.concept ? tokens.brassSoft : tokens.sunken, color: tk.concept ? tokens.brassStrong : tokens.ink2 }} />)}
                    </Box>
                  </Step>
                  <Step label={t('trace.unit')}>
                    <Typography sx={{ fontSize: 13 }}>{l.unitRaw ?? '—'} <Box component="span" sx={{ color: tokens.faint }}>→</Box> <b>{l.unitLabel ?? '؟'}</b></Typography>
                  </Step>
                  <Step label={t('trace.match')}>
                    {l.productName ? (
                      <>
                        <Typography noWrap sx={{ fontSize: 13, fontWeight: 500 }}>{l.productName}</Typography>
                        <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{t(`trace.method.${l.matchMethod ?? 'none'}`)}{l.matchScore !== null && l.matchMethod !== 'catalog' && l.matchMethod !== 'exact' ? ` · ${fmtPct(l.matchScore, false)}` : ''}</Typography>
                      </>
                    ) : <Typography sx={{ fontSize: 12.5, color: tokens.warn }}>{t('trace.noProduct')}</Typography>}
                  </Step>
                </Box>
                {l.flags.length > 0 && (
                  <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {l.flags.map((f) => <Chip key={f} size="small" label={tp(`flag.${f}`)} sx={{ height: 20, fontSize: 11, bgcolor: tokens.warnSoft, color: tokens.warn }} />)}
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Step({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Box sx={{ bgcolor: tokens.paper, borderRadius: '7px', p: 1, minWidth: 0 }}>
      <Typography sx={{ fontSize: 10.5, color: tokens.faint, mb: 0.5 }}>{label}</Typography>
      {children}
    </Box>
  );
}

