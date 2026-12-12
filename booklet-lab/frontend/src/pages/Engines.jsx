import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Chip, LinearProgress, Paper, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Check, KeyRound, PlugZap } from 'lucide-react';
import { useLab } from '../App.jsx';
import { Flex, Section } from '../components/bits.jsx';
import { api } from '../lib.js';
import { MONO } from '../theme.js';

const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const ROLE_HINT = {
  extract: 'Reads the booklet and writes the bill of quantities, the specifications and the scope of work.',
  review: 'Audits the bill of quantities and scores Tanfeeth’s smart fill against the booklet.',
};

/* Which provider and model does each job, and the keys they need. Keys go to the macOS Keychain, never to a file. */
export default function Engines() {
  const { refreshConfig } = useLab();
  const [data, setData] = useState(null);
  const [roles, setRoles] = useState(null);
  const [keys, setKeys] = useState({});
  const [tests, setTests] = useState({});
  const [note, setNote] = useState(null);

  const load = async () => { const d = await api('/api/settings'); setData(d); setRoles(d.roles); return d; };
  useEffect(() => { load().catch(e => setNote({ severity: 'error', text: e.message })); }, []);
  if (!data || !roles) return <LinearProgress />;

  const dirty = JSON.stringify(roles) !== JSON.stringify(data.roles);
  const missing = [...new Set(Object.values(roles).map(r => r.provider))].filter(p => !data.providers[p].has_key);
  const saveKey = async provider => {
    try {
      await api('/api/settings', json({ keys: { [provider]: keys[provider] } }));
      setKeys(k => ({ ...k, [provider]: '' }));
      await load(); refreshConfig();
      test(provider);
    } catch (e) { setNote({ severity: 'error', text: e.message }); }
  };
  const test = async provider => {
    setTests(t => ({ ...t, [provider]: { busy: true } }));
    const model = (Object.values(roles).find(r => r.provider === provider) || {}).model;
    try { const r = await api('/api/settings/test', json({ provider, model })); setTests(t => ({ ...t, [provider]: r })); }
    catch (e) { setTests(t => ({ ...t, [provider]: { ok: false, detail: e.message } })); }
  };
  const saveRoles = async () => {
    try { await api('/api/settings', json({ roles })); await load(); refreshConfig(); setNote({ severity: 'success', text: 'Saved. New runs use this assignment; runs already started keep theirs.' }); }
    catch (e) { setNote({ severity: 'error', text: e.message }); }
  };

  return (
    <Box sx={{ maxWidth: 980 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 0.5 }}>Engines</Typography>
      <Typography color="text.secondary" sx={{ mb: 1, maxWidth: '75ch' }}>
        Choose which model does each job. Putting the review on a different provider from the extraction gives the smart-fill score an independent judge.
      </Typography>
      {note && <Alert severity={note.severity} onClose={() => setNote(null)} sx={{ mt: 2 }}>{note.text}</Alert>}

      <Section index={1} title="Who does what" hint="Applies to runs started from now on">
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
          {Object.entries(data.role_labels).map(([role, label]) => {
            const choice = roles[role], provider = data.providers[choice.provider];
            return (
              <Paper variant="outlined" key={role} sx={{ p: 2.5 }} data-role={role}>
                <Typography variant="subtitle1">{label}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>{ROLE_HINT[role]}</Typography>
                <ToggleButtonGroup size="small" exclusive fullWidth value={choice.provider} sx={{ mb: 2 }}
                  onChange={(e, v) => v && setRoles(r => ({ ...r, [role]: { provider: v, model: data.providers[v].default } }))}>
                  {Object.entries(data.providers).map(([name, p]) => <ToggleButton key={name} value={name}>{p.label}</ToggleButton>)}
                </ToggleButtonGroup>
                <Autocomplete freeSolo size="small" options={provider.models} value={choice.model}
                  onInputChange={(e, v) => setRoles(r => ({ ...r, [role]: { ...r[role], model: v } }))}
                  renderInput={params => <TextField {...params} label="Model" helperText="Pick one or type any model id the provider offers" />} />
                {!provider.has_key && <Typography variant="caption" color="warning.main" sx={{ display: 'block', mt: 1 }}>{provider.label} has no key yet — add it below.</Typography>}
              </Paper>);
          })}
        </Box>
        <Flex align="center" gap={2} sx={{ mt: 2 }}>
          <Button id="save-roles" variant="contained" startIcon={<Check size={16} />} disabled={!dirty} onClick={saveRoles}>Save assignment</Button>
          {missing.length > 0 && <Typography variant="body2" color="warning.main">Runs cannot start until {missing.map(p => data.providers[p].label).join(' and ')} {missing.length > 1 ? 'have keys' : 'has a key'}.</Typography>}
        </Flex>
      </Section>

      <Section index={2} title="API keys" hint="Stored in the macOS Keychain — never in a file, never shown again">
        <Box sx={{ display: 'grid', gap: 2 }}>
          {Object.entries(data.providers).map(([name, p]) => { const t = tests[name]; return (
            <Paper variant="outlined" key={name} sx={{ p: 2.5 }} data-provider={name}>
              <Flex align="center" justify="space-between" gap={2} wrap sx={{ mb: 2 }}>
                <Flex align="center" gap={1.5}>
                  <KeyRound size={18} />
                  <Typography variant="subtitle1">{p.label}</Typography>
                  <Chip size="small" variant="outlined" color={p.has_key ? 'success' : 'default'} label={p.has_key ? `KEY FROM ${p.key_from.toUpperCase()}` : 'NO KEY'} />
                </Flex>
                <Button size="small" color="inherit" variant="outlined" startIcon={<PlugZap size={15} />} disabled={!p.has_key || (t && t.busy)} onClick={() => test(name)}>{t && t.busy ? 'Testing…' : 'Test connection'}</Button>
              </Flex>
              <Flex gap={1.5} align="flex-start" wrap>
                <TextField size="small" type="password" autoComplete="off" label={p.has_key ? 'Replace the key' : 'API key'} placeholder={p.key_hint} value={keys[name] || ''}
                  onChange={e => setKeys(k => ({ ...k, [name]: e.target.value }))} sx={{ flex: 1, minWidth: 280, '& input': { fontFamily: MONO } }} />
                <Button variant="contained" disabled={!(keys[name] || '').trim()} onClick={() => saveKey(name)}>Save key</Button>
              </Flex>
              {t && !t.busy && <Alert severity={t.ok ? 'success' : 'error'} sx={{ mt: 2 }}>{t.detail}</Alert>}
            </Paper>); })}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2, maxWidth: '85ch' }}>
          “Test connection” asks the provider for the chosen model: it proves the key is accepted and the model exists, but not that the account has credit.
          Cost is estimated for Claude requests only; OpenAI requests are counted in tokens. Fast mode applies to Claude only.
        </Typography>
      </Section>
    </Box>
  );
}
