'use client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { LineChart } from '@mui/x-charts/LineChart';
import { useQuery } from '@tanstack/react-query';
import { LtrChart } from '@/components/ltr-chart';

import { Stagger, StaggerItem } from '@/components/motion';
import { BarList } from '@/components/charts';
import { Delta, Empty, ErrorNote, Loading, PageHeader, Panel, PanelTitle, StatRow } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtInt, fmtQuarter } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { SectorIndex } from '@/lib/types';
import { tokens } from '@/theme/theme';

export default function SectorsPage() {
  const t = useT('sectors');
  const q = useQuery({ queryKey: ['sectors'], queryFn: () => api<SectorIndex[]>('/sectors') });
  return (
    <>
      <PageHeader title={t('title')} lead={t('lead')} />
      <ErrorNote error={q.error} />
      {q.data && q.data.length > 0 && <Summary data={q.data} />}
      {q.isLoading ? <Loading /> : !q.data?.length ? <Empty title={t('empty')} hint={t('emptyHint')} /> : (
        <Stagger gap={0.07} sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
          {q.data.map((s) => {
            const rising = (s.yoy ?? s.annualTrend) > 0;
            return (
              <StaggerItem key={s.segment}><Panel interactive>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h2" noWrap>{s.name}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('meta', { products: fmtInt(s.products), n: fmtInt(s.observations), code: s.segment.slice(0, 2) })}</Typography>
                  </Box>
                  <Box sx={{ textAlign: 'end', flexShrink: 0 }}>
                    <Delta value={s.yoy ?? s.annualTrend} size={20} />
                    <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{s.yoy !== null ? t('yoy') : t('trend')}</Typography>
                  </Box>
                </Box>
                <LtrChart sx={{ height: 170, mt: 1 }}>
                  <LineChart
                    xAxis={[{ scaleType: 'point', data: s.points.map((p) => p.quarter), valueFormatter: (q: string, ctx) => (ctx.location === 'tick' ? q.split('-Q')[0] : fmtQuarter(q)), tickLabelInterval: (q: string, i: number) => i === 0 || s.points[i - 1]?.quarter.slice(0, 4) !== q.slice(0, 4), tickLabelStyle: { fontSize: 10.5 } }]}
                    yAxis={[{ width: 40, tickLabelStyle: { fontSize: 10 } }]}
                    series={[{ data: s.points.map((p) => Math.round(p.index * 10) / 10), color: rising ? tokens.up : tokens.down, showMark: false, area: true, label: t('index') }]}
                    grid={{ horizontal: true }}
                    hideLegend
                    sx={{ '& .MuiLineChart-area': { fillOpacity: 0.1 }, '& .MuiLineChart-line': { strokeWidth: 2 } }}
                  />
                </LtrChart>
                <Typography variant="caption" sx={{ color: tokens.faint }}>{t('fitted')} <Delta value={s.annualTrend} /></Typography>
              </Panel></StaggerItem>
            );
          })}
        </Stagger>
      )}
    </>
  );
}

/** The sectors at a glance: how many rise or fall, the typical change, and a ranking by yearly change. */
function Summary({ data }: { data: SectorIndex[] }) {
  const t = useT('sectors');
  const ch = (s: SectorIndex) => s.yoy ?? s.annualTrend;
  const sorted = [...data].sort((a, b) => ch(b) - ch(a));
  const changes = sorted.map(ch).sort((a, b) => a - b);
  const med = changes[Math.floor(changes.length / 2)] ?? 0;
  const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(1)}٪`;
  return (
    <>
      <StatRow
        items={[
          { label: t('stat.count'), value: data.length, format: fmtInt, caption: t('stat.countCap', { n: fmtInt(data.reduce((x, s) => x + s.observations, 0)) }) },
          { label: t('stat.rising'), value: data.filter((s) => ch(s) > 0.005).length, format: fmtInt, caption: t('stat.top', { name: sorted[0]?.name ?? '—', v: pct(ch(sorted[0])) }) },
          { label: t('stat.falling'), value: data.filter((s) => ch(s) < -0.005).length, format: fmtInt, caption: sorted.length ? t('stat.bottom', { name: sorted[sorted.length - 1].name, v: pct(ch(sorted[sorted.length - 1])) }) : undefined },
          { label: t('stat.median'), value: med * 100, format: (v) => pct(v / 100), caption: t('stat.medianCap') },
        ]}
      />
      <Panel sx={{ mb: 2.5 }}>
        <PanelTitle title={t('rank.title')} hint={t('rank.hint')} />
        <BarList
          rows={sorted.map((s) => ({ key: s.segment, label: s.name, sub: t('rank.sub', { n: fmtInt(s.observations) }), value: Math.abs(ch(s)), display: pct(ch(s)), color: ch(s) > 0 ? tokens.up : tokens.down }))}
          format={pct}
        />
      </Panel>
    </>
  );
}
