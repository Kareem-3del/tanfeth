import { Flex } from './components/bits.jsx';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AppBar, Box, Button, Chip, Drawer, LinearProgress, List, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Toolbar, Tooltip, Typography } from '@mui/material';
import { Cpu, FilePlus2, FlaskConical, LayoutDashboard, ListChecks, Puzzle, SquareTerminal } from 'lucide-react';
import { api, kfmt, runState, short } from './lib.js';
import { MONO } from './theme.js';
import Overview from './pages/Overview.jsx';
import NewRun from './pages/NewRun.jsx';
import Engines from './pages/Engines.jsx';
import Run from './pages/Run.jsx';
import Compare from './pages/Compare.jsx';
import Extension from './pages/Extension.jsx';
import Rules from './pages/Rules.jsx';
import Terminal from './components/Terminal.jsx';

const SIDE = 248;
const LabContext = createContext(null);
export const useLab = () => useContext(LabContext);

const DOT = { done: 'success.main', running: 'warning.main', queued: 'text.disabled', failed: 'error.main' };

/* Polls one run while it is busy; keeps a short history of what each request has written, for the live chart. */
export function useRun(id) {
  const [run, setRun] = useState(null);
  const [samples, setSamples] = useState([]);
  const [missing, setMissing] = useState(false);
  const load = useCallback(async () => {
    try {
      const d = await api(`/api/run/${id}`);
      setRun(d);
      if (Object.values(d.tasks).some(t => t.state === 'running')) {
        setSamples(s => [...s.slice(-400), { t: d.now, ...Object.fromEntries(Object.entries(d.tasks).map(([k, t]) => [k, t.chars || 0])) }]);
      }
      return d.busy;
    } catch (e) {
      setMissing(true);
      return false;
    }
  }, [id]);
  useEffect(() => {
    setRun(null); setSamples([]); setMissing(false);
    let stop = false, timer = null;
    const tick = async () => { const busy = await load(); if (!stop && busy) timer = setTimeout(tick, 800); };
    tick();
    return () => { stop = true; clearTimeout(timer); };
  }, [id, load]);
  return { run, samples, missing, reload: load };
}

function RunScope({ children }) {
  const { id } = useParams();
  const data = useRun(id);
  const lab = useLab();
  useEffect(() => { lab.setRunData(data.run ? data : null); return () => lab.setRunData(null); }, [data.run, data.samples]); // eslint-disable-line
  if (data.missing) return <Navigate to="/" replace />;
  if (!data.run) return <LinearProgress />;
  // a run that was busy and then stops polling needs one restart when the user acts on it
  return children({ ...data, refresh: async () => { const busy = await data.reload(); if (busy) { const again = async () => { if (await data.reload()) setTimeout(again, 800); }; setTimeout(again, 800); } } });
}

export default function App() {
  const [stats, setStats] = useState(null);
  const [config, setConfig] = useState({ model: '', has_key: true, roles: null });
  const refreshConfig = useCallback(() => api('/api/config').then(setConfig).catch(() => {}), []);
  const [terminal, setTerminal] = useState(false);
  const [terminalCmd, setTerminalCmd] = useState('live');
  const [upload, setUpload] = useState(null);
  const openTerminal = useCallback(cmd => { if (cmd) setTerminalCmd(cmd); setTerminal(true); }, []);
  const [runData, setRunData] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  const refreshStats = useCallback(async () => { try { setStats(await api('/api/stats')); } catch (e) { /* server restarting */ } }, []);

  useEffect(() => {
    refreshConfig();
    refreshStats();
    const timer = setInterval(refreshStats, 3000);
    return () => clearInterval(timer);
  }, [refreshStats, refreshConfig]);

  const runId = (location.pathname.match(/^\/(?:run|compare)\/([0-9a-f]{8})/) || [])[1];
  const nav = [
    { to: '/', label: 'Overview', icon: <LayoutDashboard size={18} />, on: location.pathname === '/' },
    { to: '/new', label: 'New run', icon: <FilePlus2 size={18} />, on: location.pathname === '/new' },
    { to: '/engines', label: 'Engines', icon: <Cpu size={18} />, on: location.pathname === '/engines' },
    { to: '/rules', label: 'Smart-fill rules', icon: <ListChecks size={18} />, on: location.pathname === '/rules' },
    { to: '/extension', label: 'Etimad extension', icon: <Puzzle size={18} />, on: location.pathname === '/extension' },
  ];
  const lim = stats && stats.limits, inUse = lim ? 100 - (lim.available / lim.itpm) * 100 : 0;

  return (
    <LabContext.Provider value={{ stats, config, refreshStats, refreshConfig, setRunData, runData, upload, setUpload, openTerminal }}>
      <Box sx={{ display: 'flex', minHeight: '100vh' }}>
        <Drawer variant="permanent" sx={{ width: SIDE, flexShrink: 0, '& .MuiDrawer-paper': { width: SIDE, borderRight: 1, borderColor: 'divider', bgcolor: 'background.default' } }}>
          <Flex align="center" gap={1.25} sx={{ px: 2, pt: 2.5, pb: 2 }}>
            <Box sx={{ width: 30, height: 30, borderRadius: 1, display: 'grid', placeItems: 'center', bgcolor: 'rgba(62,207,142,0.12)', color: 'primary.main' }}><FlaskConical size={17} /></Box>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: 15, lineHeight: 1.2, letterSpacing: '-0.01em' }}>Booklet Lab</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2 }}>Tender booklet audit</Typography>
            </Box>
          </Flex>
          <List dense sx={{ px: 1 }}>
            {nav.map(n => (
              <ListItemButton key={n.to} component={Link} to={n.to} selected={n.on} sx={{ borderRadius: 1, mb: 0.25 }}>
                <ListItemIcon sx={{ minWidth: 32, color: n.on ? 'primary.main' : 'text.secondary' }}>{n.icon}</ListItemIcon>
                <ListItemText primary={n.label} />
              </ListItemButton>
            ))}
          </List>
          <List dense sx={{ px: 1, flex: 1, overflow: 'auto' }} subheader={<ListSubheader sx={{ bgcolor: 'transparent', lineHeight: '30px' }}>RUNS</ListSubheader>}>
            {((stats && stats.runs) || []).map(r => (
              <Tooltip key={r.job} title={r.title} placement="right">
                <ListItemButton selected={r.job === runId} onClick={() => navigate(`/run/${r.job}`)} sx={{ borderRadius: 1, py: 0.25 }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: DOT[runState(r)], mr: 1.25, flexShrink: 0 }} />
                  <ListItemText primary={short(r)} slotProps={{ primary: { noWrap: true, sx: { fontFamily: MONO, fontSize: 12 } } }} />
                  <Typography variant="caption" color="text.secondary" sx={{ fontFamily: MONO }}>{r.first_score != null ? `${r.first_score}%` : ''}</Typography>
                </ListItemButton>
              </Tooltip>
            ))}
            {stats && !stats.runs.length && <Typography variant="caption" color="text.secondary" sx={{ px: 2 }}>No runs yet</Typography>}
          </List>
          {lim && (
            <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
              <Flex justify="space-between"><Typography variant="caption" color="text.secondary">Input tokens / min in use</Typography>
                <Typography variant="caption" sx={{ fontFamily: MONO }}>{kfmt(lim.itpm - lim.available)} / {kfmt(lim.itpm)}</Typography></Flex>
              <LinearProgress variant="determinate" value={inUse} color={inUse > 85 ? 'error' : inUse > 60 ? 'warning' : 'primary'} sx={{ mt: 0.5, height: 4, borderRadius: 2 }} />
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Machine-extracted output. An authorised officer reviews it before any official use.</Typography>
            </Box>
          )}
        </Drawer>

        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <AppBar position="sticky" color="transparent" sx={{ backdropFilter: 'blur(8px)', bgcolor: 'rgba(12,16,15,0.85)', borderBottom: 1, borderColor: 'divider' }}>
            <Toolbar variant="dense" sx={{ gap: 1.5 }}>
              <Typography variant="subtitle1" color="text.secondary" sx={{ flex: 1 }} noWrap>{nav.find(n => n.on)?.label || (runId ? 'Run' : 'Booklet Lab')}</Typography>
              {config.roles && <Chip size="small" variant="outlined" component={Link} to="/engines" clickable sx={{ fontFamily: MONO }}
                label={config.roles.extract.model === config.roles.review.model ? config.roles.extract.model : `${config.roles.extract.model} → ${config.roles.review.model}`} />}
              {stats && <Chip size="small" variant="outlined" color={stats.totals.busy ? 'warning' : 'default'} label={`${stats.totals.busy} running`} />}
              <Button size="small" variant={terminal ? 'contained' : 'outlined'} startIcon={<SquareTerminal size={16} />} onClick={() => setTerminal(v => !v)}>
                {terminal ? 'Close terminal' : 'Open terminal'}
              </Button>
            </Toolbar>
          </AppBar>
          <Box component="main" sx={{ px: { xs: 2, md: 4 }, pt: 3.5, pb: terminal ? '52vh' : 8, maxWidth: 1440, width: '100%' }}>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/new" element={<NewRun />} />
              <Route path="/engines" element={<Engines />} />
              <Route path="/extension" element={<Extension />} />
              <Route path="/rules" element={<Rules />} />
              <Route path="/run/:id" element={<RunScope>{props => <Run {...props} />}</RunScope>} />
              <Route path="/compare/:id" element={<RunScope>{props => <Compare {...props} />}</RunScope>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Box>
        </Box>
        <Terminal open={terminal} onClose={() => setTerminal(false)} left={SIDE} cmd={terminalCmd} setCmd={setTerminalCmd} />
      </Box>
    </LabContext.Provider>
  );
}
