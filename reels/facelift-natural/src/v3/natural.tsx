import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, EASE} from '../design/tokens';

// Анимации ролика «Подтяжка лица без эффекта маски» — их немного (3 + хук и финал), все новые,
// все по центру кадра (x 540) в рабочей зоне, шрифт Stolzl, без звуков.

export const STOLZL = 'Stolzl, InterTightCyr, InterTightLat, sans-serif';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const CX = 540;
const HALF = 326;

export const metal: React.CSSProperties = {
  backgroundImage: `linear-gradient(100deg, #E9EDF3 0%, #B9C2D0 35%, #FFFFFF 60%, #C9CFDA 75%, ${COLORS.beige} 100%)`,
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  filter: 'drop-shadow(0 3px 12px rgba(0,0,0,0.6))',
};
const glass: React.CSSProperties = {
  backgroundColor: 'rgba(10, 14, 30, 0.6)',
  border: '1.5px solid rgba(255,255,255,0.25)',
  backdropFilter: 'blur(12px)',
  boxShadow: '0 8px 26px rgba(0,0,0,0.3)',
};
const txt = (size: number): React.CSSProperties => ({fontFamily: STOLZL, fontWeight: 700, fontSize: size, color: COLORS.white});

const useT = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return {frame, fps, t: frame / fps};
};
const ramp = (frame: number, fps: number, a: number, b: number, easing = EASE.out) =>
  interpolate(frame, [a * fps, b * fps], [0, 1], {...clamp, easing});
const Box: React.FC<{top: number; show: number; children: React.ReactNode}> = ({top, show, children}) => (
  <div style={{position: 'absolute', top, left: CX - HALF, width: HALF * 2, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: show, translate: `0px ${(1 - show) * 14}px`}}>
    {children}
  </div>
);
const useShow = (at: number, until: number) => {
  const {frame, fps} = useT();
  return Math.min(ramp(frame, fps, at, at + 0.35), 1 - ramp(frame, fps, until - 0.35, until, EASE.inOut));
};

// ── Хук: строки «печатаются» крупно по одной, последняя — с «?» ─────────────────
export const QuestionHook: React.FC<{until: number; top: number}> = ({until, top}) => {
  const {frame, fps, t} = useT();
  const out = 1 - ramp(frame, fps, until - 0.35, until, EASE.inOut);
  const l1 = spring({frame: frame - 0.3 * fps, fps, config: {damping: 14, stiffness: 170}});
  const l2 = spring({frame: frame - 0.75 * fps, fps, config: {damping: 14, stiffness: 170}});
  const l3 = spring({frame: frame - 1.2 * fps, fps, config: {damping: 10, stiffness: 160}});
  const q = t > 1.4 ? Math.sin((t - 1.4) * 7) * 12 * Math.exp(-(t - 1.4) * 1.6) : 0;
  return (
    <Box top={top} show={out}>
      <div style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 64, lineHeight: '72px', ...metal, opacity: Math.min(1, l1 * 2), translate: `0px ${(1 - l1) * 30}px`}}>ПОДТЯЖКА ЛИЦА</div>
      <div style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 40, lineHeight: '50px', color: COLORS.white, textShadow: '0 3px 14px rgba(0,0,0,0.7)', opacity: Math.min(1, l2 * 2), translate: `0px ${(1 - l2) * 24}px`}}>БЕЗ ЭФФЕКТА</div>
      {/* обёртка анимируется, а градиент — на отдельных словах: так буквы не рвутся */}
      <div style={{display: 'flex', alignItems: 'baseline', opacity: Math.min(1, l3 * 2), scale: String(0.7 + l3 * 0.3)}}>
        <span style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 72, lineHeight: '80px', ...metal, padding: '0 4px'}}>МАСКИ</span>
        <span style={{display: 'inline-block', fontFamily: STOLZL, fontWeight: 700, fontSize: 72, lineHeight: '80px', color: COLORS.beige, textShadow: '0 3px 12px rgba(0,0,0,0.6)', rotate: `${q}deg`, transformOrigin: '50% 10%'}}>?</span>
      </div>
    </Box>
  );
};

// ── Ручка «натяжения»: уходит к максимуму и возвращается к «естественно» ─────────
export const TensionKnob: React.FC<{at: number; maxAt: number; backAt: number; until: number; top: number}> = ({at, maxAt, backAt, until, top}) => {
  const {frame, fps} = useT();
  const show = useShow(at, until);
  // угол стрелки: −120° (слабо) … +120° (максимум); «естественно» — около −20°
  const ang = interpolate(frame, [at * fps, maxAt * fps, (maxAt + 0.6) * fps, backAt * fps, (backAt + 0.8) * fps], [-60, -60, 110, 110, -20], {...clamp, easing: EASE.inOut});
  const back = ramp(frame, fps, backAt + 0.3, backAt + 0.8);
  const R = 90;
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [120 + R * Math.sin((a * Math.PI) / 180), 120 - R * Math.cos((a * Math.PI) / 180)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M${x0} ${y0} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  return (
    <Box top={top} show={show}>
      <div style={{...glass, borderRadius: 30, padding: '14px 26px', display: 'flex', alignItems: 'center', gap: 22}}>
        <svg width={240} height={190} viewBox="0 0 240 190">
          <path d={arc(-120, 120)} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={12} strokeLinecap="round" />
          <path d={arc(-50, 10)} fill="none" stroke={COLORS.beige} strokeWidth={12} strokeLinecap="round" opacity={0.9} />
          <path d={arc(70, 120)} fill="none" stroke="#FF8A7E" strokeWidth={12} strokeLinecap="round" opacity={0.85} />
          <g transform={`rotate(${ang} 120 120)`}>
            <path d="M120 120 L120 44" stroke={COLORS.white} strokeWidth={6} strokeLinecap="round" />
          </g>
          <circle cx={120} cy={120} r={12} fill={COLORS.white} />
          <text x={120} y={176} textAnchor="middle" fontFamily="Stolzl, sans-serif" fontWeight={700} fontSize={18} fill="rgba(255,255,255,0.8)">НАТЯЖЕНИЕ</text>
        </svg>
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          <div style={{...txt(24), color: '#FF8A7E', opacity: 1 - back * 0.6, textDecoration: back > 0.5 ? 'line-through' : 'none'}}>максимум</div>
          <div style={{...txt(28), color: COLORS.beige, opacity: 0.4 + back * 0.6, scale: String(1 + back * 0.08), transformOrigin: '0% 50%'}}>естественно</div>
        </div>
      </div>
    </Box>
  );
};

// ── Слои: кожа сверху, глубокие структуры лица и шеи подсвечиваются ────────────────
export const Layers: React.FC<{at: number; deepAt: number; uniqueAt: number; until: number; top: number}> = ({at, deepAt, uniqueAt, until, top}) => {
  const {frame, fps, t} = useT();
  const show = useShow(at, until);
  const open = ramp(frame, fps, deepAt - 0.3, deepAt + 0.5, EASE.inOut);
  const glow = ramp(frame, fps, deepAt, deepAt + 0.5) * (0.75 + 0.25 * Math.sin(t * 5));
  const uniq = ramp(frame, fps, uniqueAt, uniqueAt + 0.4);
  const layer = (label: string, i: number, hi: number) => (
    <div style={{...glass, width: 420, height: 58, borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', ...txt(26),
      translate: `0px ${i * open * 8}px`, transform: `rotate(${-6 + open * 6}deg) skewX(${(1 - open) * -14}deg)`,
      borderColor: hi > 0.1 ? COLORS.beige : glass.borderColor, boxShadow: hi > 0.1 ? `0 0 ${24 * hi}px rgba(248,240,229,0.55)` : glass.boxShadow,
      color: hi > 0.1 ? COLORS.beige : COLORS.white}}>
      {label}
    </div>
  );
  return (
    <Box top={top} show={show}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
        {layer('кожа', 0, 0)}
        {layer('глубокие структуры', 1, glow)}
        {layer('лицо и шея', 2, glow * 0.6)}
      </div>
      <div style={{...glass, borderRadius: 999, padding: '8px 22px', marginTop: 40, ...txt(26), opacity: uniq, scale: String(0.85 + uniq * 0.15)}}>у каждого — индивидуально</div>
    </Box>
  );
};

// ── Подруга ≠ вы ────────────────────────────────────────────────────────────
const Face: React.FC<{variant: number}> = ({variant}) => (
  <svg width={130} height={150} viewBox="0 0 130 150">
    <path d={variant === 0 ? 'M65 10 C30 10 18 40 20 72 C22 104 40 132 65 138 C90 132 108 104 110 72 C112 40 100 10 65 10 Z' : 'M65 12 C34 12 22 44 26 78 C30 108 44 128 65 136 C86 128 100 108 104 78 C108 44 96 12 65 12 Z'} fill="none" stroke={COLORS.white} strokeWidth={5} />
    <circle cx={variant === 0 ? 46 : 48} cy={66} r={5} fill={COLORS.white} />
    <circle cx={variant === 0 ? 84 : 82} cy={66} r={5} fill={COLORS.white} />
    <path d={variant === 0 ? 'M48 100 Q65 112 82 100' : 'M50 102 Q65 108 80 102'} fill="none" stroke={COLORS.white} strokeWidth={4} strokeLinecap="round" />
  </svg>
);

export const NotTheSame: React.FC<{at: number; youAt: number; neAt: number; until: number; top: number}> = ({at, youAt, neAt, until, top}) => {
  const {frame, fps} = useT();
  const show = useShow(at, until);
  const a = spring({frame: frame - at * fps, fps, config: {damping: 14, stiffness: 160}});
  const b = spring({frame: frame - youAt * fps, fps, config: {damping: 14, stiffness: 160}});
  const ne = spring({frame: frame - neAt * fps, fps, config: {damping: 10, stiffness: 180}});
  const card = (label: string, v: number, variant: number) => (
    <div style={{...glass, borderRadius: 26, padding: '14px 20px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: Math.min(1, v * 2), scale: String(0.8 + v * 0.2)}}>
      <Face variant={variant} />
      <div style={txt(26)}>{label}</div>
    </div>
  );
  return (
    <Box top={top} show={show}>
      <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
        {card('подруга', a, 0)}
        <div style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 80, color: COLORS.beige, textShadow: '0 3px 14px rgba(0,0,0,0.6)', opacity: Math.min(1, ne * 2), scale: String(0.5 + ne * 0.5)}}>≠</div>
        {card('вы', b, 1)}
      </div>
      <div style={{...txt(24), marginTop: 14, opacity: ramp(frame, fps, neAt + 0.2, neAt + 0.6), textShadow: '0 2px 10px rgba(0,0,0,0.7)'}}>анатомически разные</div>
    </Box>
  );
};

// ── Финал ───────────────────────────────────────────────────────────────────
export const Final: React.FC<{at: number; top: number; line: string; sub: string}> = ({at, top, line, sub}) => {
  const {frame, fps} = useT();
  const a = ramp(frame, fps, at, at + 0.5);
  const b = ramp(frame, fps, at + 0.35, at + 0.85);
  const sweep = interpolate(frame, [(at + 0.5) * fps, (at + 1.4) * fps], [-30, 130], clamp);
  const st: React.CSSProperties = {fontFamily: STOLZL, fontWeight: 700, fontSize: 64, lineHeight: '72px', textAlign: 'center', ...metal};
  return (
    <Box top={top} show={1}>
      <div style={{position: 'relative', opacity: a, translate: `0px ${(1 - a) * 18}px`, filter: `blur(${(1 - a) * 8}px)`}}>
        <div style={st}>{line}</div>
        <div style={{position: 'absolute', inset: 0, ...st, backgroundImage: `linear-gradient(100deg, rgba(255,255,255,0) ${sweep - 12}%, rgba(255,255,255,0.95) ${sweep}%, rgba(255,255,255,0) ${sweep + 12}%)`, filter: 'none'}}>{line}</div>
      </div>
      <div style={{...glass, borderRadius: 999, padding: '8px 22px', marginTop: 12, ...txt(28), opacity: b, scale: String(0.85 + b * 0.15)}}>{sub}</div>
    </Box>
  );
};
