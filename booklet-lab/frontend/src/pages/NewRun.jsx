import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Checkbox, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Step, StepContent, StepLabel, Stepper, Switch,
  ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Play, UploadCloud } from 'lucide-react';
import { useLab } from '../App.jsx';
import { Col, Grid12, Panel, Flex } from '../components/bits.jsx';
import { api } from '../lib.js';

const STEPS = [
  ['Intake', 'Unpacks the archive (archives inside archives too) and makes one run per tender folder.'],
  ['Measure', 'Counts every file’s tokens and keeps files in priority order within the tender budget. Files left out are listed, never cut.'],
  ['Extract', 'Three requests over one cached copy of the sources: bill of quantities, specifications and conditions, scope of work.'],
  ['Validate', 'Structural checks, plus word-for-word string checks when the sources are text.'],
  ['BoQ audit', 'A second, independent read confirms every bill-of-quantities line and lists lines that were missed.'],
  ['Smart fill', 'The result goes to Tanfeeth smart fill. The proposal is stored in the lab; with “Save the result in Tanfeeth” it is also written into a new project tagged [تجربة] for review there.'],
  ['Fidelity review', 'Every proposed field gets a verdict against the source; the score comes from a fixed rubric.'],
];

/* fetch cannot report upload progress, so the file goes up with XMLHttpRequest */
function send(headers, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/split');
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onerror = () => reject(new Error('The lab server could not be reached'));
    xhr.onload = () => {
      let body = {};
      try { body = JSON.parse(xhr.responseText); } catch (e) { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body); else reject(new Error(body.error || `Upload failed (${xhr.status})`));
    };
    xhr.send(file);
  });
}

export default function NewRun() {
  const { config, refreshStats, setUpload, openTerminal } = useLab();
  const navigate = useNavigate();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [over, setOver] = useState(false);
  const [outputs, setOutputs] = useState({ boq: true, specs: true, scope: true });
  const [speed, setSpeed] = useState('fast');
  const [effort, setEffort] = useState('medium');
  const [comp, setComp] = useState('');
  const [competitions, setCompetitions] = useState([]);
  const [auto, setAuto] = useState(false);
  const [force, setForce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api('/api/competitions').then(d => setCompetitions(d.items)).catch(() => {}); }, []);
  const pick = f => { if (!f) return; setFile(f); if (/\.zip$/i.test(f.name)) setComp('auto-keep'); };

  const start = async () => {
    const chosen = Object.keys(outputs).filter(k => outputs[k]);
    if (!chosen.length) { setError('Pick at least one output'); return; }
    const headers = { 'X-Filename': encodeURIComponent(file.name), 'X-Outputs': chosen.join(','), 'X-Speed': speed, 'X-Effort': effort };
    if (comp) headers['X-Competition-Id'] = comp === 'auto-keep' ? 'auto' : comp;
    if (comp === 'auto-keep') headers['X-Keep-Draft'] = '1';
    if (auto) headers['X-Auto-Accept'] = '1';
    if (force) headers['X-Force'] = '1';
    setBusy(true); setError('');
    openTerminal('live');   // the terminal follows the run from the first byte
    setUpload({ name: file.name, pct: 0 });
    try {
      const d = await send(headers, file, pct => setUpload({ name: file.name, pct }));
      await refreshStats();
      navigate(d.jobs.length > 1 ? '/' : `/run/${d.job}`);
      setTimeout(() => setUpload(null), 2500);
    } catch (e) {
      setError(e.message);
      setUpload({ name: file.name, pct: 0, error: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Grid12>
      <Col span={6}>
        <Panel title="Run configuration">
          <Flex column gap={2}>
            {config.roles && (
              <Alert severity={config.has_key ? 'info' : 'warning'} icon={false} action={<Button size="small" color="inherit" onClick={() => navigate('/engines')}>{config.has_key ? 'Change' : 'Add key'}</Button>}>
                Extraction: <b>{config.roles.extract.model}</b> · Audit and review: <b>{config.roles.review.model}</b>
                {!config.has_key && ' — a key is missing, so a run cannot start yet.'}
              </Alert>)}
            <Box onClick={() => input.current.click()} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
              onDrop={e => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}
              sx={{ border: '1.5px dashed', borderColor: over || file ? 'primary.main' : 'divider', borderRadius: 1, p: 3, textAlign: 'center', cursor: 'pointer',
                bgcolor: over ? 'rgba(62,207,142,0.08)' : 'transparent', transition: '.15s' }}>
              <UploadCloud size={26} />
              <Typography sx={{ fontWeight: 600, wordBreak: 'break-all' }}>{file ? file.name : 'Drop a booklet or a tenders archive'}</Typography>
              <Typography variant="caption" color="text.secondary">{file ? `${(file.size / 1e6).toFixed(1)} MB` : 'PDF, or a ZIP with one folder per tender'}</Typography>
              <input ref={input} id="file" type="file" hidden accept=".pdf,.html,.txt,.md,.zip" onChange={e => pick(e.target.files[0])} />
            </Box>

            <Box>
              <Typography variant="overline" color="text.secondary">Outputs</Typography>
              <Flex column>
                {[['boq', 'Bill of quantities · Excel'], ['specs', 'Specifications and conditions · PDF'], ['scope', 'Scope of work · PDF']].map(([k, label]) => (
                  <FormControlLabel key={k} label={label} control={<Checkbox size="small" checked={outputs[k]} onChange={e => setOutputs(o => ({ ...o, [k]: e.target.checked }))} />} />))}
              </Flex>
            </Box>

            <Flex gap={3} wrap>
              <Box><Typography sx={{ display: 'block' }} variant="overline" color="text.secondary">Speed</Typography>
                <ToggleButtonGroup size="small" exclusive value={speed} onChange={(e, v) => v && setSpeed(v)}>
                  <ToggleButton value="fast">Fast mode</ToggleButton><ToggleButton value="std">Standard</ToggleButton></ToggleButtonGroup></Box>
              <Box><Typography sx={{ display: 'block' }} variant="overline" color="text.secondary">Effort</Typography>
                <ToggleButtonGroup size="small" exclusive value={effort} onChange={(e, v) => v && setEffort(v)}>
                  <ToggleButton value="low">Low</ToggleButton><ToggleButton value="medium">Medium</ToggleButton><ToggleButton value="high">High</ToggleButton></ToggleButtonGroup></Box>
            </Flex>

            <FormControl size="small">
              <InputLabel id="comp-label">Tanfeeth smart fill</InputLabel>
              <Select labelId="comp-label" id="comp" label="Tanfeeth smart fill" value={comp} onChange={e => setComp(e.target.value)}>
                <MenuItem value="">Do not send</MenuItem>
                <MenuItem value="auto-keep">Save the result in Tanfeeth as a test project</MenuItem>
                <MenuItem value="auto">Score only, leave nothing in Tanfeeth</MenuItem>
                {competitions.map(c => <MenuItem key={c.id} value={c.id} dir="auto">{c.title} ({c.status})</MenuItem>)}
              </Select>
            </FormControl>
            <Flex column>
              <FormControlLabel label="Auto-accept recommended changes" control={<Switch size="small" checked={auto} onChange={e => setAuto(e.target.checked)} />} />
              <FormControlLabel label="Re-process tenders already done" control={<Switch size="small" checked={force} onChange={e => setForce(e.target.checked)} />} />
            </Flex>
            {error && <Alert severity="error">{error}</Alert>}
            <Button id="go" variant="contained" size="large" startIcon={<Play size={18} />} disabled={!file || busy || !config.has_key} onClick={start}>{busy ? 'Uploading…' : 'Run'}</Button>
            <Typography variant="caption" color="text.secondary">Runs continue on the server after you leave this page.</Typography>
          </Flex>
        </Panel>
      </Col>
      <Col span={6}>
        <Panel title="What a run does">
          <Stepper orientation="vertical" nonLinear>
            {STEPS.map(([name, text]) => (
              <Step key={name} active expanded>
                <StepLabel>{name}</StepLabel>
                <StepContent><Typography variant="body2" color="text.secondary">{text}</Typography></StepContent>
              </Step>))}
          </Stepper>
        </Panel>
      </Col>
    </Grid12>
  );
}
