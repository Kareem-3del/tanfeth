'use client';
import Box from '@mui/material/Box';
import type { SxProps, Theme } from '@mui/material/styles';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type Variants } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Motion vocabulary for the whole platform — one easing, three durations, nothing bouncy.
 * Things enter by rising a few pixels and fading in; numbers count to their value;
 * bars grow from zero. `MotionConfig reducedMotion="user"` (in Providers) turns all of it off
 * for people who ask their OS for less motion.
 */
export const EASE = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

const stagger = (gap = 0.06, delay = 0): Variants => ({ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } });

export const MotionBox = motion.create(Box);

/** Fades a block up into place, on mount or when it scrolls into view. */
export function Reveal({ children, delay = 0, inView = false, sx }: { children: ReactNode; delay?: number; inView?: boolean; sx?: SxProps<Theme> }) {
  const trigger = inView ? { whileInView: 'show', viewport: { once: true, margin: '-60px' } } : { animate: 'show' };
  return (
    <MotionBox variants={fadeUp} initial="hidden" {...trigger} transition={{ delay }} sx={sx}>
      {children}
    </MotionBox>
  );
}

/** Children marked `<StaggerItem>` enter one after another. */
export function Stagger({ children, gap = 0.06, delay = 0, inView = false, sx }: { children: ReactNode; gap?: number; delay?: number; inView?: boolean; sx?: SxProps<Theme> }) {
  const trigger = inView ? { whileInView: 'show', viewport: { once: true, margin: '-60px' } } : { animate: 'show' };
  return (
    <MotionBox variants={stagger(gap, delay)} initial="hidden" {...trigger} sx={sx}>
      {children}
    </MotionBox>
  );
}

export function StaggerItem({ children, sx, hover = false }: { children: ReactNode; sx?: SxProps<Theme>; hover?: boolean }) {
  return (
    <MotionBox variants={fadeUp} whileHover={hover ? { y: -3 } : undefined} transition={{ duration: 0.25, ease: EASE }} sx={sx}>
      {children}
    </MotionBox>
  );
}

/** A number that counts up to its value the first time it is seen, then eases between values. */
export function CountUp({ value, format, duration = 1.1, mono = false }: { value: number; format: (v: number) => string; duration?: number; mono?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));

  useEffect(() => {
    if (!seen) return;
    if (reduce) { mv.set(value); return; }
    const c = animate(mv, value, { duration, ease: EASE });
    return () => c.stop();
  }, [seen, value, duration, reduce, mv]);

  return <motion.span ref={ref} className={mono ? 'num mono' : 'num'}>{text}</motion.span>;
}

/**
 * A bar that grows to `pct` (0–100) along the inline axis. `from` picks the anchor so
 * diverging bars can grow out of a centre line.
 */
export function GrowBar({ pct, color, height = 8, from = 'start', delay = 0, radius = 99, sx }: {
  pct: number; color: string; height?: number; from?: 'start' | 'end'; delay?: number; radius?: number; sx?: SxProps<Theme>;
}) {
  // Watch the full-width wrapper, not the bar: a bar scaled to 0 has no area, so the
  // IntersectionObserver may never report it as visible and it would stay at scaleX(0).
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  return (
    <Box ref={ref} sx={{ width: '100%', display: 'flex', justifyContent: from === 'start' ? 'flex-start' : 'flex-end' }}>
      <MotionBox
        initial={false}
        animate={{ scaleX: seen || reduce ? 1 : 0 }}
        transition={{ duration: reduce ? 0 : 0.9, ease: EASE, delay }}
        sx={[{ height, width: `${Math.max(0, Math.min(100, pct))}%`, bgcolor: color, borderRadius: `${radius}px`, transform: 'scaleX(0)', transformOrigin: from === 'start' ? 'right' : 'left' }, ...(Array.isArray(sx) ? sx : [sx])]}
      />
    </Box>
  );
}

/** An SVG polyline that draws itself. Points are 0–1 in both axes (y up). */
export function DrawLine({ points, width = 300, height = 80, color, strokeWidth = 2, area = false, delay = 0, duration = 1.6 }: {
  points: number[]; width?: number; height?: number; color: string; strokeWidth?: number; area?: boolean; delay?: number; duration?: number;
}) {
  const pad = strokeWidth;
  const xs = points.map((_, i) => pad + (i / Math.max(1, points.length - 1)) * (width - pad * 2));
  const ys = points.map((p) => pad + (1 - p) * (height - pad * 2));
  const d = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ');
  const fillId = `fill-${color.replace(/[^a-z0-9]/gi, '')}`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" preserveAspectRatio="none" aria-hidden style={{ overflow: 'visible' }}>
      {area && (
        <>
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <motion.path
            d={`${d} L${xs[xs.length - 1]} ${height} L${xs[0]} ${height} Z`}
            fill={`url(#${fillId})`}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: delay + duration * 0.6 }}
          />
        </>
      )}
      <motion.path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration, ease: EASE, delay }}
      />
    </svg>
  );
}
