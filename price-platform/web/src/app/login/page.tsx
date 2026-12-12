'use client';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import { book, DoubleRule, GlossLink, mono, naskh } from '@/components/showcase/book';
import { brand, brandMark } from '@/config/brand';
import { api } from '@/lib/api';
import { useAuth, type SessionUser } from '@/lib/auth-store';
import { useT } from '@/lib/i18n';

/** Sign-in in the same book voice as the public page: one statement, one gloss, the form. */
function LoginForm() {
  const t = useT('login');
  const opening = useT('showcase.opening');
  const router = useRouter();
  const next = useSearchParams().get('next') || '/';
  const signIn = useAuth((s) => s.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFailed(false);
    try {
      const r = await api<{ accessToken: string; user: SessionUser }>('/auth/login', { method: 'POST', json: { email, password } });
      signIn(r.accessToken, r.user);
      router.replace(next.startsWith('/') ? next : '/');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const mark = (
    <Box component={Link} href="/showcase" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25, color: book.ink, textDecoration: 'none' }}>
      <Box component="span" aria-hidden sx={{ width: 30, height: 30, display: 'inline-grid', placeItems: 'center', border: `1.5px solid ${book.ink}`, borderRadius: '2px', fontSize: 15, fontWeight: 600 }}>{brandMark()}</Box>
      <Box component="span" sx={{ fontSize: 15.5, fontWeight: 600 }}>{brand.name}</Box>
    </Box>
  );

  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', gridTemplateColumns: { md: '1fr 1fr' }, bgcolor: book.paper, color: book.ink }}>
      {/* statement side (start = right in RTL) */}
      <Box component="section" sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'space-between', p: 'clamp(32px, 5vw, 72px)', borderInlineEnd: `1px solid ${book.rule}` }}>
        {mark}
        <Box sx={{ maxWidth: 560 }}>
          <Box component="p" sx={{ m: 0, fontFamily: naskh, fontWeight: 700, fontSize: 'clamp(36px, 3.6vw, 54px)', lineHeight: 1.45 }}>{opening('title1')}<br />{opening('title2')}</Box>
          <Box component="p" sx={{ m: 0, mt: 2, fontSize: 17, lineHeight: 1.9, color: book.ink2 }}>{t('heroBody')}</Box>
          <DoubleRule sx={{ mt: 5, mb: 3 }} />
          <Box sx={{ paddingInlineStart: 2, borderInlineStart: `2px solid ${book.gloss}`, color: book.gloss }}>
            <Box sx={{ fontSize: 12.5, color: book.muted }}>{t('glossLabel')}</Box>
            <Box component="p" sx={{ m: 0, mt: 0.5, fontSize: 15, lineHeight: 1.85 }}><Box component="span" sx={{ fontFamily: mono, fontSize: 13, marginInlineEnd: 1 }}>(1)</Box>{t('gloss')}</Box>
          </Box>
        </Box>
        <GlossLink href="/showcase#example" sx={{ alignSelf: 'flex-start', fontSize: 14.5 }}>{t('showcase')}</GlossLink>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', px: 3, py: 6 }}>
        <Box component="form" onSubmit={submit} sx={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: { xs: 'block', md: 'none' }, mb: 3 }}>{mark}</Box>
          <Box sx={{ mb: 1 }}>
            <Typography component="h1" sx={{ fontFamily: naskh, fontWeight: 700, fontSize: 32, lineHeight: 1.5 }}>{t('welcome')}</Typography>
            <Typography sx={{ mt: 0.5, color: book.muted, fontSize: 15 }}>{t('welcomeHint')}</Typography>
          </Box>
          <TextField label={t('email')} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required slotProps={{ htmlInput: { dir: 'ltr' } }} sx={fieldSx} />
          <TextField label={t('password')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required slotProps={{ htmlInput: { dir: 'ltr' } }} sx={fieldSx} />
          {failed && <Alert severity="error" sx={{ borderRadius: '2px' }}>{t('failed')}</Alert>}
          <Button
            type="submit"
            disabled={busy}
            sx={{ minHeight: 48, borderRadius: '2px', fontSize: 15.5, bgcolor: book.ink, color: book.paper, '&:hover': { bgcolor: book.ink2 }, '&.Mui-disabled': { bgcolor: book.rule, color: book.muted }, '&:focus-visible': { outline: `2px solid ${book.gloss}`, outlineOffset: 3 } }}
          >
            {busy ? t('signingIn') : t('submit')}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

const fieldSx = {
  '& .MuiOutlinedInput-root': { borderRadius: '2px', bgcolor: '#fbfaf6' },
  '& .MuiOutlinedInput-root.Mui-focused': { boxShadow: 'none' },
  '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: book.gloss, borderWidth: 2 },
  '& .MuiInputLabel-root.Mui-focused': { color: book.gloss },
} as const;

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
