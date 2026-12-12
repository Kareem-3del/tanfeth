'use client';
import Box from '@mui/material/Box';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { useId, useState, type ReactNode } from 'react';

import { useT } from '@/lib/i18n';
import { tokens } from '@/theme/theme';
import { LtrChart } from './ltr-chart';
import { CITIES } from './city-list';
import { projectLonLat, SAUDI_ATTRIBUTION, SAUDI_REGIONS, SAUDI_VIEWBOX } from './saudi-geo';

/**
 * Saudi Arabia's 13 administrative regions, drawn from their real boundaries
 * (geoBoundaries / OpenStreetMap, ODbL — credited under the map). North is up and east is
 * right: geography is never mirrored for RTL.
 *
 * Colour follows the job: `diverging` around a centre (price level vs. the average — cheaper
 * in green, dearer in red, neutral grey near the centre) or `sequential` (one blue hue,
 * light → dark). Regions without data are hatched. Values are printed on the map (and on
 * hover/focus), so colour is never the only channel.
 */
const SEQ = ['#e8f1fc', '#b9d4f5', '#7fb2ec', '#3d8fe4', '#1d5fae', '#0e3f78'];
const RISE = ['#fbe5e2', '#f4b3ab', '#ea7d70', '#d64b3d'];
const FALL = ['#e1f3e5', '#a9dcb4', '#69c07f', '#2f9a4d'];
const NEUTRAL = '#ecebe8';
const SMALL = 4000; // regions smaller than this (px² in the viewBox) print the value only
/** Hand-placed label offsets where the centroid sits badly (a long thin strip, a crowded corner). */
const NUDGE: Record<string, [number, number]> = { northern: [125, 26], jouf: [-22, 8] };
/** Extra offsets for region labels when the city layer is on, so names don't sit on a city dot. */
const NUDGE_CITIES: Record<string, [number, number]> = { tabuk: [25, 55], madinah: [10, 62], qassim: [-30, 52], hail: [-5, 58], jouf: [-45, 40], makkah: [45, -45], asir: [20, -28] };

function pick(ramp: string[], t: number) {
  return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(t * ramp.length)))];
}
function textOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5 ? '#ffffff' : tokens.ink;
}

export interface RegionDatum { code: string; name: string; value: number | null; sub?: ReactNode; tip?: string; /** a second figure printed under the value (e.g. the price under a % difference) */ label2?: string }

export interface CityDatum { name: string; value?: string; label2?: string; sub?: string }

export function RegionMap({ data, format, scale, center = 0, selected, onSelect, height = 470, legend, cities = [], showCities: showCitiesDefault = true }: {
  data: RegionDatum[]; format: (v: number) => string; scale: 'diverging' | 'sequential'; center?: number;
  /** figures for the cities that have data; every major city is drawn as a landmark either way */
  cities?: CityDatum[]; showCities?: boolean;
  selected?: string | null; onSelect?: (code: string) => void; height?: number; legend?: { low: ReactNode; high: ReactNode; mid?: ReactNode };
}) {
  const t = useT('map');
  const hatch = `hatch-${useId().replace(/:/g, '')}`;
  const [hover, setHover] = useState<string | null>(null);
  const [cityHover, setCityHover] = useState<string | null>(null);
  // the reader can show or hide the city layer; region labels move back when it is hidden
  const [showCities, setShowCities] = useState(showCitiesDefault);
  const cityData = new Map(cities.map((c) => [c.name, c]));
  const vals = data.map((d) => d.value).filter((v): v is number => v !== null);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = scale === 'diverging' ? Math.max(Math.abs(max - center), Math.abs(min - center), 1e-9) : Math.max(max - min, 1e-9);
  const fill = (v: number | null) => {
    if (v === null) return null;
    if (scale === 'sequential') return pick(SEQ, (v - min) / span);
    const dd = (v - center) / span;
    return Math.abs(dd) < 0.08 ? NEUTRAL : pick(dd > 0 ? RISE : FALL, Math.abs(dd));
  };
  const { width: W, height: H } = SAUDI_VIEWBOX;
  const active = data.find((d) => d.code === hover);

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-start', mb: 0.5 }}>
        <FormControlLabel
          control={<Switch size="small" checked={showCities} onChange={(e) => { setShowCities(e.target.checked); setCityHover(null); }} />}
          label={t('toggleCities')}
          sx={{ m: 0, gap: 0.5, '& .MuiFormControlLabel-label': { fontSize: 12.5, color: tokens.ink2 } }}
        />
      </Box>
      {/* LTR cache: the hover card is placed with `left`, which the RTL stylesheet would mirror */}
      <LtrChart sx={{ position: 'relative', mx: 'auto', maxWidth: (height / H) * W, aspectRatio: `${W} / ${H}` }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" role="group" aria-label={t('aria')} style={{ display: 'block', overflow: 'visible' }}>
          <defs>
            <pattern id={hatch} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="10" height="10" fill={tokens.sunken} />
              <line x1="0" y1="0" x2="0" y2="10" stroke={tokens.lineStrong} strokeWidth="2.5" />
            </pattern>
          </defs>
          {/* regions */}
          {data.map((d, i) => {
            const g = SAUDI_REGIONS[d.code];
            if (!g) return null;
            const bg = fill(d.value);
            const isSel = selected === d.code;
            const isHover = hover === d.code;
            return (
              <motion.path
                key={d.code}
                d={g.d}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.035 }}
                fill={bg ?? `url(#${hatch})`}
                stroke={isSel ? tokens.ink : '#ffffff'}
                strokeWidth={isSel ? 3 : 1.5}
                strokeLinejoin="round"
                tabIndex={0}
                role="button"
                aria-pressed={onSelect ? isSel : undefined}
                aria-label={`${d.name}: ${d.value === null ? t('noData') : format(d.value)}`}
                onClick={() => onSelect?.(d.code)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect?.(d.code); } }}
                onMouseEnter={() => setHover(d.code)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(d.code)}
                onBlur={() => setHover(null)}
                style={{ cursor: onSelect ? 'pointer' : 'default', transition: 'fill .4s ease, filter .2s ease', filter: isHover ? 'brightness(0.94)' : 'none', outline: 'none' }}
              />
            );
          })}
          {/* selected region drawn again on top so its outline is not covered by neighbours */}
          {selected && SAUDI_REGIONS[selected] && (
            <path d={SAUDI_REGIONS[selected].d} fill="none" stroke={tokens.ink} strokeWidth={3} strokeLinejoin="round" pointerEvents="none" />
          )}
          {/* labels */}
          {data.map((d) => {
            const g = SAUDI_REGIONS[d.code];
            if (!g) return null;
            const bg = fill(d.value) ?? tokens.sunken;
            const col = textOn(bg);
            // a halo in the region's own colour keeps the label readable where it crosses a neighbour
            const halo = { stroke: bg, strokeWidth: 6, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const };
            const small = g.area < SMALL;
            const [nx, ny] = (showCities && NUDGE_CITIES[d.code]) || NUDGE[d.code] || [0, 0];
            const lx = g.cx + nx;
            const ly = g.cy + ny;
            return (
              <g key={`l-${d.code}`} pointerEvents="none" style={{ direction: 'rtl' }}>
                {!small && <text x={lx} y={ly - 12} textAnchor="middle" fontSize={25} fontWeight={500} fill={col} {...halo} style={{ fontFamily: 'var(--font-plex), sans-serif' }}>{d.name}</text>}
                <text x={lx} y={small ? ly + 7 : ly + 22} textAnchor="middle" fontSize={small ? 18 : 27} fontWeight={600} fill={d.value === null ? tokens.muted : col} {...halo} style={{ fontFamily: 'var(--font-plex-mono), monospace', direction: 'ltr' }}>
                  {d.value === null ? (small ? '' : '—') : format(d.value)}
                </text>
                {!small && d.label2 && d.value !== null && (
                  <text x={lx} y={ly + 47} textAnchor="middle" fontSize={19} fill={col} opacity={0.85} {...halo} style={{ fontFamily: 'var(--font-plex-mono), monospace', direction: 'ltr' }}>{d.label2}</text>
                )}
              </g>
            );
          })}
          {/* cities: landmarks for all, figures for those with data */}
          {showCities && CITIES.map((c) => {
            const [x, y] = projectLonLat(c.lon, c.lat);
            const dd = cityData.get(c.name);
            const has = !!dd?.value;
            const dx = c.side === 'e' ? 12 : -12;
            return (
              <g
                key={c.name}
                tabIndex={0}
                role="img"
                aria-label={dd?.value ? `${c.name}: ${dd.value}` : c.name}
                onMouseEnter={() => setCityHover(c.name)}
                onMouseLeave={() => setCityHover(null)}
                onFocus={() => setCityHover(c.name)}
                onBlur={() => setCityHover(null)}
                style={{ cursor: 'default', outline: 'none' }}
              >
                <circle cx={x} cy={y} r={18} fill="transparent" />
                <circle cx={x} cy={y} r={has ? 7 : 4.5} fill={has ? tokens.ink : '#ffffff'} stroke={has ? '#ffffff' : tokens.ink2} strokeWidth={has ? 2.5 : 1.5} />
                <text x={x + dx} y={y + 6} textAnchor={c.side === 'e' ? 'end' : 'start'} fontSize={has ? 19 : 16} fontWeight={has ? 600 : 400} fill={tokens.ink} stroke="#ffffff" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke" style={{ direction: 'rtl', fontFamily: 'var(--font-plex), sans-serif' }} pointerEvents="none">
                  {c.name}
                </text>
              </g>
            );
          })}
        </svg>
        {/* hover card */}
        {active && SAUDI_REGIONS[active.code] && (
          <Box
            dir="rtl"
            sx={{
              position: 'absolute', pointerEvents: 'none', zIndex: 2, minWidth: 140, px: 1.5, py: 1, borderRadius: '10px', bgcolor: tokens.ink, color: '#fff', boxShadow: '0 10px 24px -12px rgba(0,0,0,.5)',
              left: `${(SAUDI_REGIONS[active.code].cx / W) * 100}%`, top: `${(SAUDI_REGIONS[active.code].cy / H) * 100}%`, transform: 'translate(-50%, calc(-100% - 22px))',
            }}
          >
            <Typography sx={{ fontSize: 12.5, fontWeight: 500 }}>{active.name}</Typography>
            <Typography className="mono" dir={active.value === null ? undefined : 'ltr'} sx={{ fontSize: 16, fontWeight: 500, textAlign: 'right' }}>{active.value === null ? t('noData') : format(active.value)}</Typography>
            {active.label2 && active.value !== null && <Typography className="mono" sx={{ fontSize: 13 }}>{active.label2}</Typography>}
            {active.sub && active.value !== null && <Typography sx={{ fontSize: 11, opacity: 0.7 }}>{active.sub}</Typography>}
          </Box>
        )}
        {cityHover && (() => {
          const c = CITIES.find((x) => x.name === cityHover)!;
          const [x, y] = projectLonLat(c.lon, c.lat);
          const dd = cityData.get(c.name);
          return (
            <Box dir="rtl" sx={{ position: 'absolute', pointerEvents: 'none', zIndex: 3, minWidth: 130, px: 1.5, py: 1, borderRadius: '10px', bgcolor: tokens.ink, color: '#fff', left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, transform: 'translate(-50%, calc(-100% - 14px))' }}>
              <Typography sx={{ fontSize: 12.5, fontWeight: 500 }}>{c.name}</Typography>
              {dd?.value ? <Typography className="mono" dir="ltr" sx={{ fontSize: 15, fontWeight: 500, textAlign: 'right' }}>{dd.value}</Typography> : <Typography sx={{ fontSize: 11.5, opacity: 0.7 }}>{t('cityNoData')}</Typography>}
              {dd?.label2 && <Typography className="mono" sx={{ fontSize: 13 }}>{dd.label2}</Typography>}
              {dd?.sub && <Typography sx={{ fontSize: 11, opacity: 0.7 }}>{dd.sub}</Typography>}
            </Box>
          );
        })()}
      </LtrChart>

      {/* legend: the ramp with its ends named */}
      <Box sx={{ mt: 2, maxWidth: 520, mx: 'auto' }}>
        <Box dir="ltr" sx={{ display: 'flex', height: 8, borderRadius: 99, overflow: 'hidden' }}>
          {(scale === 'sequential' ? SEQ : [...[...FALL].reverse(), NEUTRAL, ...RISE]).map((c) => <Box key={c} sx={{ flex: 1, bgcolor: c }} />)}
        </Box>
        <Box dir="ltr" sx={{ mt: 0.75, display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: tokens.muted }}>
          <span>{legend?.low ?? (scale === 'sequential' ? format(min) : format(center - span))}</span>
          {legend?.mid && <span>{legend.mid}</span>}
          <span>{legend?.high ?? format(max)}</span>
        </Box>
        <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.25, fontSize: 11, color: tokens.faint }}>
          <Box component="span" sx={{ width: 14, height: 10, borderRadius: '2px', background: `repeating-linear-gradient(45deg, ${tokens.sunken} 0 3px, ${tokens.lineStrong} 3px 4.5px)` }} />
          <span>{t('noData')}</span>
          {showCities && (
            <>
              <span>·</span>
              <Box component="span" sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: tokens.ink, border: '2px solid #fff', boxShadow: `0 0 0 1px ${tokens.ink}` }} />
              <span>{t('cityData')}</span>
              <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#fff', border: `1.5px solid ${tokens.ink2}` }} />
              <span>{t('cityRef')}</span>
            </>
          )}
          <span>·</span>
          <span dir="ltr">{SAUDI_ATTRIBUTION}</span>
        </Box>
      </Box>
    </Box>
  );
}
