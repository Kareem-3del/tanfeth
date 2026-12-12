'use client';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import InputBase from '@mui/material/InputBase';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3, Calculator, ChartNoAxesCombined, Database, FileSearch, Gauge, LayoutGrid, LogOut, MessageSquareText, Package, BookOpen, PanelRightClose, PanelRightOpen, Search, ShieldCheck, Workflow,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { brand, brandMark } from '@/config/brand';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';
import { useT } from '@/lib/i18n';
import type { Overview } from '@/lib/types';
import { tokens } from '@/theme/theme';
import { EASE } from './motion';

const NAV = [
  { href: '/', key: 'overview', icon: LayoutGrid },
  { href: '/insights', key: 'insights', icon: ChartNoAxesCombined },
  { href: '/products', key: 'products', icon: Package },
  { href: '/estimate', key: 'estimate', icon: Calculator },
  { href: '/checks', key: 'checks', icon: FileSearch },
  { href: '/accuracy', key: 'accuracy', icon: Gauge },
  { href: '/sectors', key: 'sectors', icon: BarChart3 },
  { href: '/ask', key: 'ask', icon: MessageSquareText },
  { href: '/pipeline', key: 'pipeline', icon: Workflow },
  { href: '/review', key: 'review', icon: ShieldCheck, roles: ['admin', 'analyst'] },
  { href: '/admin', key: 'admin', icon: Database, roles: ['admin'] },
] as const;

const COLLAPSE_KEY = 'pp-sidebar-collapsed';

/** The mark: an outlined square with the brand letter — quiet, like the reference. */
export function BrandMark({ size = 30, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        width: size, height: size, fontSize: size * 0.48, borderRadius: `${Math.round(size * 0.26)}px`, display: 'inline-grid', placeItems: 'center', fontWeight: 600, flexShrink: 0,
        border: `1.5px solid ${dark ? 'rgba(255,255,255,.7)' : tokens.ink}`, color: dark ? '#fff' : tokens.ink,
      }}
    >
      {brandMark()}
    </Box>
  );
}

function NavItem({ href, icon: Icon, label, active, collapsed, badge, onClick }: {
  href?: string; icon: LucideIcon; label: string; active?: boolean; collapsed: boolean; badge?: number; onClick?: () => void;
}) {
  const inner = (
    <>
      {active && (
        <motion.span layoutId="nav-active" transition={{ type: 'spring', stiffness: 460, damping: 38 }} style={{ position: 'absolute', inset: 0, borderRadius: 9, background: tokens.paper }} />
      )}
      <Box component="span" sx={{ position: 'relative', display: 'inline-flex', '& svg': { transition: 'transform .2s ease' } }}>
        <Icon size={16} strokeWidth={1.8} color={active ? tokens.ink : tokens.muted} aria-hidden />
      </Box>
      {!collapsed && <Box component="span" sx={{ position: 'relative', flex: 1, whiteSpace: 'nowrap' }}>{label}</Box>}
      {!!badge && (
        <Box component="span" className="num" sx={{ position: collapsed ? 'absolute' : 'relative', top: collapsed ? 2 : undefined, insetInlineEnd: collapsed ? 2 : undefined, px: 0.75, borderRadius: 99, fontSize: 10.5, fontWeight: 500, bgcolor: tokens.ink, color: '#fff', lineHeight: '17px' }}>{badge}</Box>
      )}
    </>
  );
  const sx = {
    all: 'unset', boxSizing: 'border-box', cursor: 'pointer',
    position: 'relative', display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 1.25, flexShrink: 0,
    px: 1.25, py: 0.95, borderRadius: '9px', fontSize: 13, textDecoration: 'none', fontWeight: active ? 500 : 400,
    color: active ? tokens.ink : tokens.ink2, transition: 'background-color .15s ease',
    '&:hover': { bgcolor: active ? undefined : tokens.sunken },
    '&:hover svg': { transform: 'scale(1.06)' },
    '&:focus-visible': { outline: `2px solid ${tokens.ink}`, outlineOffset: 1 },
  } as const;
  const el = href
    ? <Box component={Link} href={href} sx={sx}>{inner}</Box>
    : <Box component="button" type="button" onClick={onClick} sx={sx}>{inner}</Box>;
  return collapsed ? <Tooltip title={label} placement="left">{el}</Tooltip> : el;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const t = useT('nav');
  const pathname = usePathname();
  const router = useRouter();
  const { token, user, signOut } = useAuth();
  const [ready, setReady] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // The session lives in localStorage: wait for it before deciding to send someone to sign-in.
  useEffect(() => {
    setReady(true);
    try { setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1'); } catch { /* storage blocked: stay expanded */ }
  }, []);
  useEffect(() => {
    if (ready && !token) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [ready, token, pathname, router]);

  const overview = useQuery({ queryKey: ['overview'], queryFn: () => api<Overview>('/overview'), enabled: ready && !!token });
  if (!ready || !token) return null;

  const items = NAV.filter((n) => !('roles' in n) || (user && (n.roles as readonly string[]).includes(user.role)));
  const reviews = overview.data?.counts.open_reviews ?? 0;
  const toggle = () => setCollapsed((c) => {
    try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); } catch { /* ignore */ }
    return !c;
  });
  const Toggle = collapsed ? PanelRightOpen : PanelRightClose;

  return (
    <Box sx={{ minHeight: '100dvh', display: { md: 'flex' }, gap: 1, p: { md: 1 } }}>
      <motion.aside
        animate={{ width: collapsed ? 64 : 232 }}
        transition={{ duration: 0.3, ease: EASE }}
        style={{ flexShrink: 0 }}
        className="pp-aside"
      >
        <Box
          sx={{
            position: { md: 'sticky' }, top: 8, display: 'flex', flexDirection: 'column', overflow: 'hidden',
            bgcolor: tokens.surface, border: { md: `1px solid ${tokens.line}` }, borderBottom: { xs: `1px solid ${tokens.line}` }, borderRadius: { md: '14px' },
            height: { md: 'calc(100dvh - 16px)' },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', gap: 1, px: collapsed ? 1 : 2, pt: 2, pb: 2.5 }}>
            {!collapsed && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                <BrandMark size={26} />
                <Typography noWrap sx={{ fontSize: 14, fontWeight: 600 }}>{brand.name}</Typography>
              </Box>
            )}
            <Box component="button" type="button" aria-label={t('signOut')} onClick={() => { signOut(); router.replace('/login'); }} sx={{ all: 'unset', cursor: 'pointer', display: { xs: 'grid', md: 'none' }, placeItems: 'center', width: 36, height: 36, borderRadius: '8px', color: tokens.muted, '&:hover': { color: tokens.ink, bgcolor: tokens.sunken }, '&:focus-visible': { outline: `2px solid ${tokens.ink}` } }}>
              <LogOut size={16} />
            </Box>
            <Tooltip title={t(collapsed ? 'expand' : 'collapse')}>
              <Box component="button" type="button" onClick={toggle} aria-label={t(collapsed ? 'expand' : 'collapse')} sx={{ all: 'unset', cursor: 'pointer', display: { xs: 'none', md: 'grid' }, placeItems: 'center', width: 26, height: 26, borderRadius: '7px', color: tokens.muted, border: `1px solid ${tokens.line}`, '&:hover': { color: tokens.ink, bgcolor: tokens.sunken } }}>
                <Toggle size={14} />
              </Box>
            </Tooltip>
          </Box>

          {collapsed ? (
            <Box sx={{ px: 1, pb: 1, display: { xs: 'none', md: 'block' } }}><NavItem href="/products" icon={Search} label={t('quickSearch')} collapsed /></Box>
          ) : <QuickSearch />}

          <Box component="nav" sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, gap: 0.25, px: 1, pb: 1, overflowX: { xs: 'auto', md: 'visible' } }}>
            {items.map((n) => (
              <NavItem
                key={n.href}
                href={n.href}
                icon={n.icon}
                label={t(n.key)}
                active={n.href === '/' ? pathname === '/' : pathname.startsWith(n.href)}
                collapsed={collapsed}
                badge={n.key === 'review' ? reviews : undefined}
              />
            ))}
          </Box>

          <Box sx={{ mt: 'auto', display: { xs: 'none', md: 'flex' }, flexDirection: 'column', gap: 0.25, px: 1, pb: 1.5 }}>
            <NavItem href="/showcase" icon={BookOpen} label={t('showcase')} collapsed={collapsed} />
            <NavItem icon={LogOut} label={t('signOut')} collapsed={collapsed} onClick={() => { signOut(); router.replace('/login'); }} />
            {!collapsed && (
              <Box sx={{ mt: 1, mx: 0.5, pt: 1.5, borderTop: `1px solid ${tokens.line}` }}>
                <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 500 }}>{user?.name}</Typography>
                <Typography noWrap sx={{ fontSize: 11.5, color: tokens.muted }}>{user && t(`role.${user.role}`)}</Typography>
              </Box>
            )}
          </Box>
        </Box>
      </motion.aside>

      <Box component="main" sx={{ flex: 1, minWidth: 0 }}>
        {overview.data && overview.data.counts.demo_sources > 0 && (
          <Alert severity="warning" sx={{ mx: { md: 0 }, mb: 1, py: 0, fontSize: 12.5, borderRadius: { xs: 0, md: '12px' } }}>{t('demoBanner')}</Alert>
        )}
        <Box sx={{ mx: 'auto', maxWidth: 1280, px: { xs: 2, md: 3 }, pt: { xs: 2, md: 2.5 }, pb: 6 }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}

/** Product search at the top of the sidebar; lands on the products list. */
function QuickSearch() {
  const t = useT('nav');
  const router = useRouter();
  const [q, setQ] = useState('');
  return (
    <Box sx={{ display: { xs: 'none', md: 'block' }, px: 1, pb: 1.5 }}>
      <Box
        component="form"
        role="search"
        onSubmit={(e: React.FormEvent) => { e.preventDefault(); router.push(`/products?q=${encodeURIComponent(q.trim())}`); }}
        sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.6, borderRadius: '9px', bgcolor: tokens.paper, border: '1px solid transparent', transition: 'border-color .2s ease, background-color .2s ease', '&:focus-within': { borderColor: tokens.lineStrong, bgcolor: tokens.surface } }}
      >
        <Search size={14} color={tokens.muted} aria-hidden />
        <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('quickSearchShort')} sx={{ flex: 1, fontSize: 12.5 }} inputProps={{ 'aria-label': t('quickSearch') }} />
      </Box>
    </Box>
  );
}
