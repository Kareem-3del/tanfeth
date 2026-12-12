import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, LinearProgress, Paper, Typography } from '@mui/material';
import { Download } from 'lucide-react';
import { Flex, Section } from '../components/bits.jsx';
import { api } from '../lib.js';
import { MONO } from '../theme.js';

const DOES = [
  ['Send from the tender page', 'One button on an Etimad tender collects its details and files and sends them here. No archive to download and upload again.'],
  ['See the result inside Etimad', 'A card follows the run until it ends: bill-of-quantities lines, the audit, the fidelity score, and the Excel and PDF files to download.'],
  ['Know what is already here', 'A tender this lab already has is marked on the tenders list and on its own page, so it is not sent twice.'],
  ['Send many at once', 'On the tenders list, every tender matching the current search can be queued. The queue runs in a background tab and survives closing the page.'],
];
const STEPS = [
  'Download the archive and unzip it into a folder you will keep.',
  <>Open <Box component="span" sx={{ fontFamily: MONO }}>chrome://extensions</Box> and turn on Developer mode (top right).</>,
  'Choose “Load unpacked” and pick the unzipped folder.',
  'Open a tender on Etimad, open the extension panel, and enter this lab’s address, user name and password under the lab settings. This is asked once.',
  'To update later: download again, replace the folder’s contents, and press Reload on the extension.',
];

/* The Etimad browser extension that feeds this lab: what it does, the current build, and how to install it. */
export default function Extension() {
  const [info, setInfo] = useState(null);
  useEffect(() => { api('/api/extension').then(setInfo).catch(() => setInfo({ available: false })); }, []);
  if (!info) return <LinearProgress />;
  return (
    <Box sx={{ maxWidth: 920 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 0.5 }}>Etimad extension</Typography>
      <Typography color="text.secondary" sx={{ mb: 3, maxWidth: '70ch' }}>
        A Chrome extension that works inside your own Etimad session and sends tenders straight to this lab. It only reads from Etimad; it never submits or changes anything there.
      </Typography>

      <Paper variant="outlined" sx={{ p: 2.5, mb: 4 }}>
        {info.available ? (
          <Flex align="center" justify="space-between" gap={3} wrap>
            <Box>
              <Typography sx={{ fontWeight: 600 }}>Version {info.version}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontFamily: MONO }}>
                etimad-collector.zip · {(info.size / 1024).toFixed(0)} KB · built {new Date(info.updated * 1000).toLocaleDateString('en-GB')}
              </Typography>
            </Box>
            <Button id="extension-download" variant="contained" startIcon={<Download size={17} />} component="a" href="/extension/etimad-collector.zip" download>
              Download the extension
            </Button>
          </Flex>
        ) : <Alert severity="warning">The extension archive is not on this server. Deploy the lab again from a machine that has the extension folder.</Alert>}
      </Paper>

      <Section index={1} title="What it does">
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
          {DOES.map(([title, text]) => (
            <Paper key={title} variant="outlined" sx={{ p: 2 }}>
              <Typography sx={{ fontWeight: 600, mb: 0.5 }}>{title}</Typography>
              <Typography variant="body2" color="text.secondary">{text}</Typography>
            </Paper>
          ))}
        </Box>
      </Section>

      <Section index={2} title="Install it">
        <Box component="ol" sx={{ m: 0, pl: 2.5, maxWidth: '75ch', '& li': { mb: 1 } }}>
          {STEPS.map((step, i) => <Typography key={i} component="li" variant="body2">{step}</Typography>)}
        </Box>
      </Section>
    </Box>
  );
}
