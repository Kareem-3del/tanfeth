'use client';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Reveal } from '@/components/motion';
import { AiBadge, ConfidenceChip, ErrorNote, PageHeader, Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtMoney } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Confidence } from '@/lib/types';
import { tokens } from '@/theme/theme';

interface Answer {
  question: string; answer: string; generatedBy: 'ai' | 'template';
  facts: Array<{ ref: number; product: string; unit: string | null; expectedUnitPrice: number; range: [number, number]; confidence: Confidence; deals: number; newestDeal: string | null; productId: string }>;
}

export default function AskPage() {
  const t = useT('ask');
  const [q, setQ] = useState('');
  const [history, setHistory] = useState<Answer[]>([]);
  const ask = useMutation({
    mutationFn: (question: string) => api<Answer>('/ask', { method: 'POST', json: { question } }),
    onSuccess: (a) => { setHistory((h) => [a, ...h]); setQ(''); },
  });
  const examples = [t('ex1'), t('ex2'), t('ex3')];

  return (
    <>
      <PageHeader title={t('title')} lead={t('lead')} />
      <Panel>
        <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); if (q.trim()) ask.mutate(q.trim()); }} sx={{ display: 'flex', gap: 1 }}>
          <TextField value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('placeholder')} autoFocus />
          <Button type="submit" variant="contained" disabled={ask.isPending || !q.trim()} endIcon={<Send size={15} />}>{t('send')}</Button>
        </Box>
        <Box sx={{ mt: 1.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {examples.map((e) => <Chip key={e} label={e} variant="outlined" size="small" onClick={() => ask.mutate(e)} sx={{ transition: 'all .2s ease', '&:hover': { borderColor: tokens.brass, color: tokens.brassStrong, bgcolor: `${tokens.brassSoft} !important` } }} />)}
        </Box>
      </Panel>
      <ErrorNote error={ask.error} />
      <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {history.map((a, i) => (
          <Reveal key={history.length - i}><Panel>
            <Typography sx={{ fontWeight: 600, mb: 1.5 }}>{a.question}</Typography>
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>{a.generatedBy === 'ai' ? <AiBadge /> : <Chip size="small" label={t('template')} sx={{ height: 22 }} />}</Box>
            <Typography sx={{ whiteSpace: 'pre-line', lineHeight: 1.9 }}>{a.answer}</Typography>
            {a.facts.length > 0 && (
              <Box sx={{ mt: 2, pt: 2, borderTop: `1px solid ${tokens.line}`, display: 'grid', gap: 1, gridTemplateColumns: { md: '1fr 1fr' } }}>
                {a.facts.map((f) => (
                  <Box key={f.ref} component={Link} href={`/products/${f.productId}`} sx={{ display: 'block', textDecoration: 'none', color: 'inherit', border: `1px solid ${tokens.line}`, borderRadius: '12px', p: 1.5, transition: 'border-color .2s ease, transform .2s ease, box-shadow .2s ease', '&:hover': { borderColor: tokens.brass, transform: 'translateY(-2px)', boxShadow: '0 10px 24px -14px rgba(17,17,17,.22)' } }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                      <Typography sx={{ fontSize: 12, color: tokens.brassStrong }}>[{f.ref}]</Typography>
                      <ConfidenceChip value={f.confidence} />
                    </Box>
                    <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 500 }}>{f.product}</Typography>
                    <Typography className="num" sx={{ fontSize: 18, fontWeight: 600 }}>{fmtMoney(f.expectedUnitPrice)} <span style={{ fontSize: 12, color: tokens.muted, fontWeight: 400 }}>/ {f.unit ?? '—'}</span></Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('factMeta', { n: f.deals, date: fmtDate(f.newestDeal) })}</Typography>
                  </Box>
                ))}
              </Box>
            )}
          </Panel></Reveal>
        ))}
      </Box>
    </>
  );
}
