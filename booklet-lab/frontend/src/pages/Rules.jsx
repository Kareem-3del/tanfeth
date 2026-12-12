import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, LinearProgress, Paper, Typography } from '@mui/material';
import { Trash2 } from 'lucide-react';
import { Flex, Section } from '../components/bits.jsx';
import { api } from '../lib.js';
import { MONO } from '../theme.js';

/* The rules Tanfeeth smart fill reads right now. Each came from a correction a person accepted in a run's review. */
export default function Rules() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api('/api/rules').then(setData).catch(e => setError(String(e.message || e))), []);
  useEffect(() => { load(); }, [load]);
  const remove = async id => {
    try { await api(`/api/rules/${id}/delete`, { method: 'POST' }); load(); } catch (e) { setError(String(e.message || e)); }
  };
  if (!data && !error) return <LinearProgress />;
  const items = (data && data.items) || [];
  return (
    <>
      <Typography variant="h5" component="h1" sx={{ mb: 0.5 }}>Smart-fill rules</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: '80ch' }}>
        When you accept a correction in a run’s review, its rule is saved in Tanfeeth and smart fill follows it on every new fill, in the lab and in the portal. Removing a rule stops it at once.
      </Typography>
      {(error || (data && data.error)) && <Alert severity="warning" sx={{ mb: 2 }}>{error || data.error}</Alert>}
      <Section index={1} title="Active rules" hint={items.length ? `${items.length}` : undefined}>
        {items.length ? items.map(r => (
          <Paper variant="outlined" key={r.id} className="rule-row" sx={{ p: 2, mb: 1.5 }}>
            <Flex align="center" justify="space-between" gap={2} wrap sx={{ mb: 0.5 }}>
              <Typography sx={{ fontFamily: MONO, fontWeight: 600, fontSize: 14 }}>{r.fieldKey || 'all fields'}</Typography>
              <Flex align="center" gap={2}>
                <Typography variant="caption" color="text.secondary">{r.source || 'added in Tanfeeth'} · {new Date(r.createdAt).toLocaleDateString('en-GB')}</Typography>
                <Button size="small" color="inherit" sx={{ color: 'text.secondary' }} startIcon={<Trash2 size={15} />} onClick={() => remove(r.id)}>Remove</Button>
              </Flex>
            </Flex>
            <Typography dir="auto" variant="body2" sx={{ lineHeight: 1.8 }}>{r.text}</Typography>
          </Paper>
        )) : <Typography variant="body2" color="text.secondary">No rules yet. Accept a correction in a run’s “Compare with source” page and its rule appears here.</Typography>}
      </Section>
    </>
  );
}
