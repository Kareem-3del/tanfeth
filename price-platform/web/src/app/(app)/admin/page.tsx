'use client';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { END } from '@/components/forecast-card';
import { ErrorNote, PageHeader, Panel, PanelTitle, StatRow } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtInt } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { tokens } from '@/theme/theme';

interface Source { id: string; name: string; city: string | null; key_prefix: string; active: boolean; demo: boolean; last_ingest_at: string | null; contracts: number; observations: number }
interface User { id: string; name: string; email: string; role: string; sourceId: string | null }
interface Series { code: string; name: string; sourceLabel: string; segments: string[]; points: Array<{ period: string; value: number }> }

export default function AdminPage() {
  const t = useT('admin');
  const [tab, setTab] = useState('sources');
  return (
    <>
      <PageHeader title={t('title')} lead={t('lead')} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3, borderBottom: `1px solid ${tokens.line}` }}>
        <Tab value="sources" label={t('tab.sources')} />
        <Tab value="users" label={t('tab.users')} />
        <Tab value="indices" label={t('tab.indices')} />
      </Tabs>
      {tab === 'sources' && <Sources />}
      {tab === 'users' && <Users />}
      {tab === 'indices' && <Indices />}
    </>
  );
}

function Sources() {
  const t = useT('admin');
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['sources'], queryFn: () => api<Source[]>('/admin/sources') });
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [key, setKey] = useState<{ name: string; key: string } | null>(null);
  const create = useMutation({
    mutationFn: () => api<{ name: string; key: string }>('/admin/sources', { method: 'POST', json: { name, city } }),
    onSuccess: (r) => { setKey(r); setName(''); setCity(''); void qc.invalidateQueries({ queryKey: ['sources'] }); },
  });
  const list = q.data ?? [];
  const sumC = list.reduce((x, s) => x + Number(s.contracts), 0);
  const sumO = list.reduce((x, s) => x + Number(s.observations), 0);
  const last = list.map((s) => s.last_ingest_at).filter(Boolean).sort().pop() ?? null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {q.data && (
        <StatRow
          items={[
            { label: t('stat.sources'), value: list.length, format: fmtInt, caption: t('stat.sourcesCap', { n: fmtInt(list.filter((s) => s.demo).length) }) },
            { label: t('stat.contracts'), value: sumC, format: fmtInt, caption: t('stat.last', { d: fmtDate(last) }) },
            { label: t('stat.observations'), value: sumO, format: fmtInt, caption: t('stat.perContract', { n: sumC ? (sumO / sumC).toFixed(1) : '0' }) },
            { label: t('stat.active'), value: list.filter((s) => s.active).length, format: fmtInt, caption: t('stat.activeCap') },
          ]}
        />
      )}
      <Panel>
        <PanelTitle title={t('sources.new')} hint={t('sources.newHint')} />
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'minmax(0, 1fr) minmax(0, 1fr) auto' } }}>
          <TextField label={t('sources.name')} value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label={t('sources.city')} value={city} onChange={(e) => setCity(e.target.value)} />
          <Button variant="contained" disabled={!name.trim() || create.isPending} onClick={() => create.mutate()}>{t('sources.create')}</Button>
        </Box>
        <ErrorNote error={create.error} />
        {key && (
          <Alert severity="success" sx={{ mt: 2 }}>
            {t('sources.keyOnce', { name: key.name })}
            <Box component="code" sx={{ display: 'block', mt: 1, p: 1, bgcolor: tokens.surface, borderRadius: 1, fontFamily: 'var(--font-plex-mono)', direction: 'ltr', userSelect: 'all', wordBreak: 'break-all' }}>{key.key}</Box>
            <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>{t('sources.envHint')}</Typography>
          </Alert>
        )}
      </Panel>
      <Panel pad={false}>
        <Table size="small">
          <TableHead><TableRow><TableCell>{t('sources.name')}</TableCell><TableCell>{t('sources.city')}</TableCell><TableCell sx={END}>{t('sources.contracts')}</TableCell><TableCell sx={END}>{t('sources.observations')}</TableCell><TableCell sx={END}>{t('sources.last')}</TableCell></TableRow></TableHead>
          <TableBody>
            {q.data?.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.name} {s.demo && <Chip size="small" label={t('sources.demo')} sx={{ height: 20, bgcolor: tokens.warnSoft, color: tokens.warn }} />} <Box component="span" sx={{ fontSize: 11, color: tokens.faint, fontFamily: 'var(--font-plex-mono)' }}>{s.key_prefix}…</Box></TableCell>
                <TableCell>{s.city ?? '—'}</TableCell>
                <TableCell sx={END} className="num">{fmtInt(s.contracts)}</TableCell>
                <TableCell sx={END} className="num">{fmtInt(s.observations)}</TableCell>
                <TableCell sx={END}>{fmtDate(s.last_ingest_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </Box>
  );
}

function Users() {
  const t = useT('admin');
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/admin/users') });
  const roleCount = (r: string) => (users.data ?? []).filter((u) => u.role === r).length;
  const sources = useQuery({ queryKey: ['sources'], queryFn: () => api<Source[]>('/admin/sources') });
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'viewer', sourceId: '' });
  const create = useMutation({
    mutationFn: () => api('/admin/users', { method: 'POST', json: { ...f, sourceId: f.sourceId || null } }),
    onSuccess: () => { setF({ name: '', email: '', password: '', role: 'viewer', sourceId: '' }); void qc.invalidateQueries({ queryKey: ['users'] }); },
  });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {users.data && (
        <StatRow
          items={[
            { label: t('stat.users'), value: users.data.length, format: fmtInt, caption: t('stat.usersCap') },
            { label: t('role.admin'), value: roleCount('admin'), format: fmtInt },
            { label: t('role.analyst'), value: roleCount('analyst'), format: fmtInt },
            { label: t('role.viewer'), value: roleCount('viewer'), format: fmtInt },
          ]}
        />
      )}
      <Panel>
        <PanelTitle title={t('users.new')} hint={t('users.hint')} />
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)' } }}>
          <TextField label={t('users.name')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <TextField label={t('users.email')} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} slotProps={{ htmlInput: { dir: 'ltr' } }} />
          <TextField label={t('users.password')} type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <TextField select label={t('users.role')} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {['viewer', 'analyst', 'admin'].map((r) => <MenuItem key={r} value={r}>{t(`role.${r}`)}</MenuItem>)}
          </TextField>
          <TextField select label={t('users.source')} value={f.sourceId} onChange={(e) => setF({ ...f, sourceId: e.target.value })}>
            <MenuItem value="">{t('users.noSource')}</MenuItem>
            {sources.data?.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </TextField>
          <Button variant="contained" onClick={() => create.mutate()} disabled={create.isPending}>{t('users.create')}</Button>
        </Box>
        <ErrorNote error={create.error} />
      </Panel>
      <Panel pad={false}>
        <Table size="small">
          <TableHead><TableRow><TableCell>{t('users.name')}</TableCell><TableCell>{t('users.email')}</TableCell><TableCell>{t('users.role')}</TableCell></TableRow></TableHead>
          <TableBody>{users.data?.map((u) => <TableRow key={u.id}><TableCell>{u.name}</TableCell><TableCell dir="ltr" sx={{ textAlign: 'end' }}>{u.email}</TableCell><TableCell>{t(`role.${u.role}`)}</TableCell></TableRow>)}</TableBody>
        </Table>
      </Panel>
    </Box>
  );
}

function Indices() {
  const t = useT('admin');
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['indices'], queryFn: () => api<Series[]>('/admin/indices') });
  const [f, setF] = useState({ code: 'cpi_general', name: '', sourceLabel: '', segments: '', csv: '' });
  const save = useMutation({
    mutationFn: () => api('/admin/indices', { method: 'POST', json: { ...f, segments: f.segments.split(/[,\s]+/).filter(Boolean) } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['indices'] }),
  });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Panel>
        <PanelTitle title={t('indices.title')} hint={t('indices.hint')} />
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
          <TextField label={t('indices.code')} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} slotProps={{ htmlInput: { dir: 'ltr' } }} />
          <TextField label={t('indices.name')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <TextField label={t('indices.source')} value={f.sourceLabel} onChange={(e) => setF({ ...f, sourceLabel: e.target.value })} />
          <TextField label={t('indices.segments')} value={f.segments} onChange={(e) => setF({ ...f, segments: e.target.value })} helperText={t('indices.segmentsHint')} />
          <TextField label={t('indices.csv')} value={f.csv} onChange={(e) => setF({ ...f, csv: e.target.value })} multiline minRows={4} sx={{ gridColumn: '1 / -1' }} placeholder="2024-01,104.2" slotProps={{ htmlInput: { dir: 'ltr' } }} />
        </Box>
        <Button variant="contained" sx={{ mt: 1.5 }} onClick={() => save.mutate()} disabled={save.isPending}>{t('indices.save')}</Button>
        <ErrorNote error={save.error} />
      </Panel>
      {q.data?.map((s) => (
        <Panel key={s.code}><Typography sx={{ fontWeight: 600 }}>{s.name} <Box component="span" sx={{ color: tokens.faint, fontSize: 12 }}>({s.code})</Box></Typography><Typography variant="caption" sx={{ color: 'text.secondary' }}>{s.sourceLabel} · {t('indices.points', { n: s.points.length })}</Typography></Panel>
      ))}
    </Box>
  );
}
