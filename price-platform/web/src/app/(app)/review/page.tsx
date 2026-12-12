'use client';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, X } from 'lucide-react';
import { useState } from 'react';

import { AiBadge, Empty, ErrorNote, KindTag, Loading, PageHeader, Panel, StatRow } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtInt, fmtMoney, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Insights, Kind } from '@/lib/types';
import { tokens } from '@/theme/theme';

type Type = 'link' | 'new_product' | 'outlier';
interface Item {
  id: string; type: Type; confidence: number | null; createdBy: 'rule' | 'ai'; createdAt: string;
  data: { name?: string; classificationCode?: string; classificationTitle?: string; reason?: string; flag?: string };
  observation: { id: string; description: string; unitRaw: string | null; unitPrice: number | null; quantity: number | null; kind: Kind; observedOn: string; flags: string[] } | null;
  product: { id: string; name: string; unit: string | null; median: number | null } | null;
}

export default function ReviewPage() {
  const t = useT('review');
  const qc = useQueryClient();
  const [type, setType] = useState<Type>('link');
  const q = useQuery({ queryKey: ['review', type], queryFn: () => api<{ counts: Record<Type, number>; items: Item[] }>(`/review?type=${type}`) });
  const ins = useQuery({ queryKey: ['insights'], queryFn: () => api<Insights>('/insights') });
  const decide = useMutation({
    mutationFn: ({ id, d }: { id: string; d: 'accept' | 'reject' }) => api(`/review/${id}/${d}`, { method: 'POST' }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['review'] }); void qc.invalidateQueries({ queryKey: ['overview'] }); void qc.invalidateQueries({ queryKey: ['insights'] }); },
  });

  return (
    <>
      <PageHeader title={t('title')} lead={t('lead')} />
      {q.data && (
        <StatRow
          items={[
            { label: t('stat.open'), value: Object.values(q.data.counts).reduce((a, b) => a + b, 0), format: fmtInt, caption: ins.data ? t('stat.openCap', { r: fmtInt(ins.data.review.totals.rule), a: fmtInt(ins.data.review.totals.ai) }) : undefined },
            { label: t('tab.link'), value: q.data.counts.link, format: fmtInt, caption: t('stat.linkCap') },
            { label: t('tab.new_product'), value: q.data.counts.new_product, format: fmtInt, caption: t('stat.newCap') },
            { label: t('tab.outlier'), value: q.data.counts.outlier, format: fmtInt, caption: ins.data ? t('stat.decided', { a: fmtInt(ins.data.review.totals.accepted), r: fmtInt(ins.data.review.totals.rejected) }) : undefined },
          ]}
        />
      )}
      <Tabs value={type} onChange={(_, v) => setType(v)} sx={{ mb: 2, borderBottom: `1px solid ${tokens.line}` }}>
        {(['link', 'new_product', 'outlier'] as const).map((k) => <Tab key={k} value={k} label={`${t(`tab.${k}`)} (${q.data?.counts[k] ?? '…'})`} />)}
      </Tabs>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>{t(`explain.${type}`)}</Typography>
      <ErrorNote error={q.error ?? decide.error} />
      {q.isLoading ? <Loading /> : !q.data?.items.length ? <Empty title={t('empty')} /> : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {q.data.items.map((s) => (
            <Panel key={s.id}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1.5 }}>
                {s.createdBy === 'ai' ? <AiBadge /> : <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('byRule')}</Typography>}
                {s.confidence !== null && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('confidence', { v: fmtPct(s.confidence, false) })}</Typography>}
                <Typography variant="caption" sx={{ color: tokens.faint, marginInlineStart: 'auto' }}>{fmtDate(s.createdAt)}</Typography>
              </Box>
              <Box sx={{ display: 'grid', gap: 2, alignItems: 'center', gridTemplateColumns: { md: 'minmax(0, 1fr) 24px minmax(0, 1fr)' } }}>
                <Box>
                  {s.observation ? (
                    <>
                      <KindTag kind={s.observation.kind} />
                      <Typography sx={{ fontSize: 14, mt: 0.5 }}>{s.observation.description}</Typography>
                      <Typography variant="caption" className="num" sx={{ color: 'text.secondary' }}>{fmtMoney(s.observation.unitPrice)} / {s.observation.unitRaw ?? '—'} · {fmtDate(s.observation.observedOn)}</Typography>
                    </>
                  ) : <Typography sx={{ fontSize: 14 }}>{s.product?.name}</Typography>}
                </Box>
                <ArrowLeft size={18} color={tokens.faint} />
                <Box sx={{ bgcolor: tokens.paper, borderRadius: '8px', p: 1.5 }}>
                  {s.type === 'link' && <><Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('linkTo')}</Typography><Typography sx={{ fontWeight: 500 }}>{s.product?.name}</Typography><Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('median', { v: fmtMoney(s.product?.median) })}</Typography></>}
                  {s.type === 'new_product' && <><Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('proposed')}</Typography><Typography sx={{ fontWeight: 500 }}>{s.data.name}</Typography><Typography variant="caption" sx={{ display: 'block' }}>{s.data.classificationCode} — {s.data.classificationTitle}</Typography>{s.data.reason && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{s.data.reason}</Typography>}</>}
                  {s.type === 'outlier' && <><Typography variant="caption" sx={{ color: 'text.secondary' }}>{t(`flag.${s.data.flag ?? 'outlier'}`)}</Typography><Typography sx={{ fontWeight: 500 }}>{s.product?.name}</Typography><Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('median', { v: fmtMoney(s.product?.median) })}</Typography></>}
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                <Button size="small" variant="contained" startIcon={<Check size={15} />} disabled={decide.isPending} onClick={() => decide.mutate({ id: s.id, d: 'accept' })}>{t(`accept.${s.type}`)}</Button>
                <Button size="small" variant="outlined" color="inherit" startIcon={<X size={15} />} disabled={decide.isPending} onClick={() => decide.mutate({ id: s.id, d: 'reject' })}>{t(`reject.${s.type}`)}</Button>
              </Box>
            </Panel>
          ))}
        </Box>
      )}
    </>
  );
}
