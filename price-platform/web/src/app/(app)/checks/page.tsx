'use client';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { END } from '@/components/forecast-card';
import { Reveal } from '@/components/motion';
import { ErrorNote, PageHeader, Panel, PanelTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtMoney, fmtPct } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { OfferCheckResult } from '@/lib/types';
import { tokens } from '@/theme/theme';

interface OfferLine { id: string; total: string; stated: string }
const num = (v: string) => (v.trim() ? Number(v.replace(/,/g, '')) : null);

/** Financial opening: the legal thresholds and the bid-rigging screens, as hints for the committee. */
export default function ChecksPage() {
  const t = useT('checks');
  const [estimate, setEstimate] = useState('');
  const [allocation, setAllocation] = useState('');
  const [date, setDate] = useState('');
  const [offers, setOffers] = useState<OfferLine[]>([{ id: '', total: '', stated: '' }, { id: '', total: '', stated: '' }, { id: '', total: '', stated: '' }]);

  const run = useMutation({
    mutationFn: () => api<OfferCheckResult>('/checks/offers', {
      method: 'POST',
      json: {
        date: date || null, estimateTotal: num(estimate), allocation: num(allocation),
        offers: offers.filter((o) => num(o.total)).map((o, i) => ({ id: o.id.trim() || String(i + 1), total: num(o.total)!, statedTotal: num(o.stated) })),
      },
    }),
  });
  const set = (i: number, k: keyof OfferLine, v: string) => setOffers((os) => os.map((o, j) => (j === i ? { ...o, [k]: v } : o)));
  const r = run.data;

  return (
    <>
      <PageHeader title={t('title')} lead={t('lead')} />
      <Panel>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'repeat(3, minmax(0, 1fr))' }, mb: 2.5 }}>
          <TextField type="number" label={t('estimate')} value={estimate} onChange={(e) => setEstimate(e.target.value)} />
          <TextField type="number" label={t('allocation')} value={allocation} onChange={(e) => setAllocation(e.target.value)} />
          <TextField type="date" label={t('date')} value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        </Box>
        <PanelTitle title={t('offers')} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {offers.map((o, i) => (
            <Box key={i} sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr 40px' } }}>
              <TextField placeholder={t('offer')} value={o.id} onChange={(e) => set(i, 'id', e.target.value)} />
              <TextField type="number" placeholder={t('total')} value={o.total} onChange={(e) => set(i, 'total', e.target.value)} />
              <TextField type="number" placeholder={t('stated')} value={o.stated} onChange={(e) => set(i, 'stated', e.target.value)} />
              <IconButton aria-label={t('remove')} onClick={() => setOffers((os) => os.filter((_, j) => j !== i))}><Trash2 size={16} /></IconButton>
            </Box>
          ))}
        </Box>
        <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'space-between' }}>
          <Button size="small" startIcon={<Plus size={15} />} onClick={() => setOffers((os) => [...os, { id: '', total: '', stated: '' }])}>{t('add')}</Button>
          <Button variant="contained" onClick={() => run.mutate()} disabled={run.isPending || !offers.some((o) => num(o.total))}>{run.isPending ? t('running') : t('run')}</Button>
        </Box>
      </Panel>

      <ErrorNote error={run.error} />
      {r && (
        <Reveal key={JSON.stringify(r.offers)}>
          <Box sx={{ mt: 2.5, display: 'grid', gap: 2, gridTemplateColumns: { md: '1.4fr 1fr' } }}>
            <Panel pad={false}>
              <Box sx={{ px: 2.5, pt: 2.5 }}><PanelTitle title={t('result')} /></Box>
              <Box sx={{ px: 2.5, pb: 1.5 }}>
                <Alert severity={r.negotiate ? 'warning' : 'success'} sx={{ fontSize: 13 }}>
                  {r.negotiate
                    ? <><b>{t('negotiate')}</b> — {r.regime === '1448' ? t('negotiateHint1448', { ceiling: fmtMoney(r.ceiling) }) : t('negotiateHint1440')}</>
                    : t('noNegotiate')}
                </Alert>
              </Box>
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 520 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>{t('offer')}</TableCell>
                      <TableCell sx={END}>{t('total')}</TableCell>
                      <TableCell sx={END}>{t('ratio')}</TableCell>
                      <TableCell />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {[...r.offers].sort((a, b) => a.total - b.total).map((o) => (
                      <TableRow key={o.id}>
                        <TableCell sx={{ fontWeight: o.id === r.best ? 600 : 400 }}>{o.id}{o.id === r.best ? ` · ${t('best')}` : ''}</TableCell>
                        <TableCell sx={END} className="num">{fmtMoney(o.total)}</TableCell>
                        <TableCell sx={END} className="num">{o.ratioToEstimate === null ? '—' : fmtPct(o.ratioToEstimate - 1)}</TableCell>
                        <TableCell sx={{ fontSize: 12, color: tokens.warn }}>{o.flags.map((f) => t(`flag.${f}`)).join(' · ')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </Panel>
            <Panel>
              <PanelTitle title={t('screens.title')} hint={t('screens.hint')} />
              {r.screens.bids < 3 ? <Typography sx={{ fontSize: 13, color: tokens.muted }}>{t('screens.few')}</Typography> : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  <Screen label={t('screens.cv')} hint={t('screens.cvHint')} value={fmtPct(r.screens.cv, false)} />
                  <Screen label={t('screens.diffp')} value={fmtPct(r.screens.diffp, false)} />
                  <Screen label={t('screens.rd')} hint={t('screens.rdHint')} value={r.screens.rd === null ? '—' : r.screens.rd.toFixed(2)} />
                  <Screen label={t('screens.skew')} value={r.screens.skew === null ? '—' : r.screens.skew.toFixed(2)} />
                  <Screen label={t('screens.kurt')} value={r.screens.kurt === null ? '—' : r.screens.kurt.toFixed(2)} />
                </Box>
              )}
            </Panel>
          </Box>
        </Reveal>
      )}
    </>
  );
}

function Screen({ label, hint, value }: { label: string; hint?: string; value: string }) {
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>{label}</span><b className="num" style={{ fontWeight: 500 }}>{value}</b></Box>
      {hint && <Typography sx={{ fontSize: 11.5, color: tokens.faint }}>{hint}</Typography>}
    </Box>
  );
}
