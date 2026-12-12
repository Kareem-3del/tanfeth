'use client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { SparkLineChart } from '@mui/x-charts/SparkLineChart';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import { LtrChart } from '@/components/ltr-chart';
import { REGION_LIST } from '@/components/region-list';
import { RegionMap } from '@/components/region-map';
import { CountUp, GrowBar, Reveal, Stagger, StaggerItem } from '@/components/motion';
import { Delta, DeltaChip, Empty, ErrorNote, Loading, PageHeader, Panel, PanelTitle, SegmentBar, StatCard } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtCompactMoney, fmtDate, fmtInt, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';
import { KIND_COLOR, SEG_DARK, tokens } from '@/theme/theme';

/** Sector table columns; phones keep sector, trend line and change only. */
const COLS = { xs: 'minmax(0, 1.6fr) minmax(0, 1fr) auto', md: '1.8fr .7fr .7fr 1fr .6fr' };

const divided = { '& > *:not(:last-child)': { borderBottom: `1px solid ${tokens.line}` } };

export default function OverviewPage() {
  const t = useT('overview');
  const q = useQuery({ queryKey: ['overview'], queryFn: () => api<Overview>('/overview') });
  const d = q.data;

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} lead={t('lead')} />
      <ErrorNote error={q.error} />
      {!d ? <Loading height={300} /> : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Reveal><MarketCard d={d} /></Reveal>
          <Stats d={d} />
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.3fr)' } }}>
            <Reveal inView><Margins d={d} /></Reveal>
            <Reveal inView delay={0.05}><Regions d={d} /></Reveal>
            <Reveal inView delay={0.1}><Recent d={d} /></Reveal>
          </Box>
        </Box>
      )}
    </>
  );
}

/** The dark card: the market's direction, the sector mix as one bar, and the fastest movers as a table. */
function MarketCard({ d }: { d: Overview }) {
  const t = useT('overview');
  const dim = 'rgba(255,255,255,.5)';
  const movers = d.movers.slice(0, 6);
  const parts = movers.map((m, i) => ({ value: m.observations, color: SEG_DARK[i % SEG_DARK.length] }));
  return (
    <Box sx={{ borderRadius: '14px', bgcolor: '#141414', color: '#fff', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, px: 2.5, pt: 2.25 }}>
        <Typography sx={{ fontSize: 13, color: dim }}>{t('movers.title')}</Typography>
        <Typography sx={{ fontSize: 12, color: dim }}>{t('movers.hint')}</Typography>
      </Box>

      <Stagger gap={0.1} sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 6, rowGap: 2, px: 2.5, pt: 3, pb: 2.5 }}>
        <StaggerItem>
          <Typography sx={{ fontSize: 12, color: dim }}>{t('stat.trend')}</Typography>
          <Box sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography component="div" className="mono" sx={{ fontSize: 30, fontWeight: 500, lineHeight: 1 }}>
              <CountUp value={d.market.annualTrend} format={(v) => fmtPct(v)} mono />
            </Typography>
            <Typography sx={{ fontSize: 12, color: dim }}>{t('stat.perYear')}</Typography>
          </Box>
        </StaggerItem>
        <StaggerItem>
          <Typography sx={{ fontSize: 12, color: dim }}>{t('stat.value')}</Typography>
          <Box sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography component="div" className="mono" sx={{ fontSize: 30, fontWeight: 500, lineHeight: 1 }}>
              <CountUp value={d.counts.contract_value} format={fmtCompactMoney} mono />
            </Typography>
          </Box>
        </StaggerItem>
        <StaggerItem>
          <Typography sx={{ fontSize: 12, color: dim }}>{t('margins.offer')}</Typography>
          <Box sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography component="div" className="mono" sx={{ fontSize: 30, fontWeight: 500, lineHeight: 1 }}>
              <CountUp value={d.market.offerPremium} format={(v) => fmtPct(v)} mono />
            </Typography>
          </Box>
        </StaggerItem>
      </Stagger>

      <Box sx={{ px: 2.5, pb: 2.5 }}><SegmentBar parts={parts} height={5} dark /></Box>

      {!movers.length ? (
        <Box sx={{ px: 2.5, pb: 3 }}><Typography sx={{ fontSize: 13, color: dim }}>{t('movers.empty')}</Typography></Box>
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Box sx={{ minWidth: { md: 640 } }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: COLS, gap: 2, px: 2.5, py: 1.25, fontSize: 11.5, color: dim, borderTop: '1px solid rgba(255,255,255,.07)', '& .wide': { display: { xs: 'none', md: 'block' } } }}>
              <span>{t('movers.col.sector')}</span><span className="wide">{t('movers.col.products')}</span><span className="wide">{t('movers.col.evidence')}</span><span>{t('movers.col.trend')}</span><span style={{ textAlign: 'end' }}>{t('movers.col.change')}</span>
            </Box>
            <Stagger gap={0.05} delay={0.2}>
              {movers.map((s, i) => {
                const rising = (s.yoy ?? s.annualTrend) > 0;
                return (
                  <StaggerItem key={s.segment} sx={{ display: 'grid', gridTemplateColumns: COLS, '& .wide': { display: { xs: 'none', md: 'block' } }, alignItems: 'center', gap: 2, px: 2.5, py: 1.1, fontSize: 12.5, borderTop: '1px solid rgba(255,255,255,.07)', transition: 'background-color .15s ease', '&:hover': { bgcolor: 'rgba(255,255,255,.03)' } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                      <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', flexShrink: 0, bgcolor: SEG_DARK[i % SEG_DARK.length] }} />
                      <Typography noWrap sx={{ fontSize: 12.5 }}>{s.name}</Typography>
                    </Box>
                    <span className="num wide">{fmtInt(s.products)}</span>
                    <span className="num wide">{fmtInt(s.observations)}</span>
                    <LtrChart><SparkLineChart data={s.points.map((p) => p.index)} height={24} curve="natural" color={rising ? '#f87171' : '#4ade80'} /></LtrChart>
                    <Box sx={{ textAlign: 'end', '& span': { color: `${rising ? '#f87171' : '#4ade80'} !important` } }}><Delta value={s.yoy ?? s.annualTrend} /></Box>
                  </StaggerItem>
                );
              })}
            </Stagger>
          </Box>
        </Box>
      )}
      <Box component={Link} href="/sectors" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, py: 1.25, fontSize: 12, color: dim, textDecoration: 'none', borderTop: '1px solid rgba(255,255,255,.07)', '&:hover': { color: '#fff' }, '& svg': { transition: 'transform .2s ease' }, '&:hover svg': { transform: 'translateX(-3px)' } }}>
        {t('movers.all')} <ArrowLeft size={13} />
      </Box>
    </Box>
  );
}

function Stats({ d }: { d: Overview }) {
  const t = useT('overview');
  const kinds = (['contract', 'offer', 'estimate'] as const);
  return (
    <Stagger gap={0.06} sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
      <StaggerItem><StatCard label={t('stat.contracts')} value={d.counts.contracts} format={fmtInt} caption={t('stat.contractsSub', { value: fmtCompactMoney(d.counts.contract_value) })} /></StaggerItem>
      <StaggerItem><StatCard label={t('stat.products')} value={d.counts.products} format={fmtInt} caption={t('stat.productsReview', { n: fmtInt(d.counts.open_reviews) })} /></StaggerItem>
      <StaggerItem><StatCard label={t('stat.sources')} value={d.counts.sources} format={fmtInt} caption={t('stat.sourcesSub')} /></StaggerItem>
      <StaggerItem>
        <Panel sx={{ minHeight: 132, display: 'flex', flexDirection: 'column' }}>
          <Typography sx={{ fontSize: 13, color: tokens.muted }}>{t('stat.usable')}</Typography>
          <Typography component="div" className="mono" sx={{ mt: 2, fontSize: 26, fontWeight: 500, lineHeight: 1.1 }}><CountUp value={d.usable.total} format={fmtInt} mono /></Typography>
          <Box sx={{ mt: 'auto', pt: 1.25 }}>
            <SegmentBar parts={kinds.map((k) => ({ value: d.usable.byKind[k] ?? 0, color: KIND_COLOR[k] }))} height={5} />
            <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', columnGap: 1.5, rowGap: 0.25, fontSize: 11.5, color: tokens.muted }}>
              {kinds.map((k) => (
                <Box key={k} component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6 }}>
                  <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: KIND_COLOR[k] }} />
                  {t(`kinds.${k}`, { n: fmtInt(d.usable.byKind[k] ?? 0) })}
                </Box>
              ))}
            </Box>
          </Box>
        </Panel>
      </StaggerItem>
    </Stagger>
  );
}

function Margins({ d }: { d: Overview }) {
  const t = useT('overview');
  const rows = [
    { key: 'offer', v: d.market.offerPremium, note: t('margins.offerNote') },
    { key: 'estimate', v: d.market.estimateGap, note: d.market.estimateGap >= 0 ? t('margins.estimateUnder') : t('margins.estimateOver') },
    { key: 'quantity', v: Math.pow(2, d.market.quantityElasticity) - 1, note: t('margins.quantityNote') },
  ];
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('margins.title')} />
      <Box sx={divided}>
        {rows.map((r) => (
          <Box key={r.key} sx={{ py: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Typography sx={{ fontSize: 13 }}>{t(`margins.${r.key}`)}</Typography>
              <DeltaChip value={r.v} />
            </Box>
            <Typography sx={{ mt: 0.5, fontSize: 11.5, color: tokens.muted }}>{r.note}</Typography>
          </Box>
        ))}
      </Box>
    </Panel>
  );
}

function Regions({ d }: { d: Overview }) {
  const t = useT('overview');
  const byCode = new Map(d.market.regions.filter((r) => r.evidence > 0).map((r) => [r.code, r]));
  const data = REGION_LIST.map(({ code, name }) => {
    const r = byCode.get(code);
    return { code, name: r?.name ?? name, value: r ? r.factor : null, sub: r ? t('regions.evidence', { n: fmtInt(r.evidence) }) : undefined };
  });
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('regions.title')} hint={t('regions.mapHint')} action={<Box component={Link} href="/insights" sx={{ fontSize: 12, color: tokens.ink2, whiteSpace: 'nowrap' }}>{t('regions.more')}</Box>} />
      {!d.market.regions.length ? <Empty title={t('regions.empty')} /> : (
        <RegionMap data={data} format={(v) => fmtPct(v - 1)} scale="diverging" center={1} height={330} legend={{ low: t('regions.cheaper'), mid: t('regions.avg'), high: t('regions.dearer') }} />
      )}
    </Panel>
  );
}

function Recent({ d }: { d: Overview }) {
  const t = useT('overview');
  return (
    <Panel sx={{ height: '100%' }}>
      <PanelTitle title={t('recent.title')} />
      {!d.recentContracts.length ? <Empty title={t('recent.empty')} hint={t('recent.emptyHint')} /> : (
        <Stagger inView gap={0.04} sx={divided}>
          {d.recentContracts.map((c) => (
            <StaggerItem key={c.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, py: 1.2 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 12.5 }}>{c.title}</Typography>
                <Typography sx={{ fontSize: 11.5, color: tokens.muted }}>{[c.region, t('recent.bidders', { n: c.biddersCount }), fmtDate(c.receivedAt)].filter(Boolean).join(' · ')}</Typography>
              </Box>
              <Typography className="mono" sx={{ flexShrink: 0, fontSize: 12.5, fontWeight: 500 }}>{fmtCompactMoney(c.value)}</Typography>
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </Panel>
  );
}
