'use client';
import Box from '@mui/material/Box';
import InputAdornment from '@mui/material/InputAdornment';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PackageSearch, Search } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useDeferredValue, useEffect, useState } from 'react';

import { END } from '@/components/forecast-card';
import { GrowBar } from '@/components/motion';
import { Empty, ErrorNote, Loading, PageHeader, Panel, StatRow } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Insights, ProductRow } from '@/lib/types';
import { tokens } from '@/theme/theme';

const PAGE_SIZES = [25, 50, 100];

export default function ProductsPage() {
  return <Suspense><Products /></Suspense>;
}

function Products() {
  const t = useT('products');
  const tc = useT('common');
  const param = useSearchParams().get('q') ?? '';
  const [q, setQ] = useState(param);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  // The sidebar search lands here with ?q= — follow it when it changes.
  useEffect(() => setQ(param), [param]);
  const dq = useDeferredValue(q.trim());
  useEffect(() => setPage(0), [dq, size]);

  const list = useQuery({
    queryKey: ['products', dq, page, size],
    queryFn: () => api<{ rows: ProductRow[]; total: number }>(`/products?paged=1&q=${encodeURIComponent(dq)}&limit=${size}&offset=${page * size}`),
    placeholderData: keepPreviousData,
  });
  const ins = useQuery({ queryKey: ['insights'], queryFn: () => api<Insights>('/insights') });
  const c = ins.data?.coverage;
  const rows = list.data?.rows ?? [];
  const maxObs = Math.max(1, ...rows.map((p) => p.observations));

  return (
    <>
      <PageHeader title={t('title')} lead={t('lead')} />
      {c && (
        <StatRow
          items={[
            { label: t('stat.total'), value: c.products, format: fmtInt, caption: t('stat.totalCap', { n: fmtInt(c.linked) }) },
            { label: t('stat.classified'), value: c.classified, format: fmtInt, caption: t('stat.ofTotal', { p: Math.round((c.classified / (c.products || 1)) * 100) }) },
            { label: t('stat.evidenced'), value: c.well_evidenced, format: fmtInt, caption: t('stat.ofTotal', { p: Math.round((c.well_evidenced / (c.products || 1)) * 100) }) },
            { label: t('stat.matches'), value: list.data?.total ?? 0, format: fmtInt, caption: dq ? t('stat.matchesQ', { q: dq }) : t('stat.matchesAll') },
          ]}
        />
      )}
      <TextField
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('search')}
        autoFocus
        sx={{ mb: 2.5, maxWidth: 560, '& .MuiOutlinedInput-root': { py: 0.5, fontSize: 15 } }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={16} color={tokens.faint} /></InputAdornment> } }}
      />
      <ErrorNote error={list.error} />
      {list.isLoading ? <Loading /> : !rows.length ? <Empty title={t('empty')} hint={t('emptyHint')} icon={<PackageSearch size={20} />} /> : (
        <Panel pad={false}>
          <Box sx={{ overflowX: 'auto', opacity: list.isPlaceholderData ? 0.6 : 1, transition: 'opacity .2s ease' }}>
            <Table sx={{ minWidth: 820 }}>
              <TableHead>
                <TableRow>
                  <TableCell>{t('col.name')}</TableCell>
                  <TableCell>{t('col.sector')}</TableCell>
                  <TableCell sx={END}>{t('col.median')}</TableCell>
                  <TableCell>{t('col.evidence')}</TableCell>
                  <TableCell sx={END}>{t('col.last')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((p, i) => (
                  <TableRow key={p.id} hover className="row-in" style={{ animationDelay: `${Math.min(i, 20) * 22}ms` }}>
                    <TableCell>
                      <Box component={Link} href={`/products/${p.id}`} sx={{ fontWeight: 500, color: tokens.ink, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>{p.name}</Box>
                      {p.unitLabel && <Box component="span" sx={{ mx: 1, fontSize: 12, color: tokens.faint }}>/ {p.unitLabel}</Box>}
                    </TableCell>
                    <TableCell sx={{ color: tokens.ink2, maxWidth: 240 }}>{p.segmentName ?? <Box component="span" sx={{ color: tokens.faint }}>{t('unclassified')}</Box>}</TableCell>
                    <TableCell sx={{ ...END, fontWeight: 500 }} className="num">{fmtMoney(p.medianContract)}</TableCell>
                    <TableCell sx={{ width: 200 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ flex: 1, height: 6, borderRadius: 99, bgcolor: tokens.sunken, overflow: 'hidden' }}><GrowBar pct={(p.observations / maxObs) * 100} color={tokens.ink} height={6} /></Box>
                        <Box component="span" className="num" sx={{ fontSize: 12, color: tokens.ink2, whiteSpace: 'nowrap' }}>{t('evidence', { n: fmtInt(p.observations), c: fmtInt(p.contracts) })}</Box>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ ...END, color: 'text.secondary' }}>{fmtDate(p.lastSeen)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <TablePagination
            component="div"
            count={list.data?.total ?? 0}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={size}
            onRowsPerPageChange={(e) => setSize(Number(e.target.value))}
            rowsPerPageOptions={PAGE_SIZES}
            labelRowsPerPage={t('perPage')}
            getItemAriaLabel={(type) => tc(`page.${type}`)}
            labelDisplayedRows={({ from, to, count }) => t('shown', { from: fmtInt(from), to: fmtInt(to), count: fmtInt(count) })}
            sx={{ borderTop: `1px solid ${tokens.line}` }}
          />
        </Panel>
      )}
    </>
  );
}
