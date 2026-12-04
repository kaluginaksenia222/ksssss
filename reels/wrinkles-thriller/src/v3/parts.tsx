import React from 'react';
import {AbsoluteFill, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, EASE} from '../design/tokens';

// Ролик «Пластика — не про морщины». Начало — «триллер» (ч/б): киношные полосы, зерно, мерцание,
// виньетка, надпись «основано на реальных историях», рывок-глитч в цвет. Дальше — обычный
// экспертный монтаж, 3 анимации по центру (рабочая зона Reels), шрифт Stolzl, без звуков на анимациях.

export const STOLZL = 'Stolzl, InterTightCyr, InterTightLat, sans-serif';
export const MONTSERRAT = 'MontserratCyr, MontserratLat, sans-serif';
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
const useShow = (at: number, until: number) => {
  const {frame, fps} = useT();
  return Math.min(ramp(frame, fps, at, at + 0.35), 1 - ramp(frame, fps, until - 0.35, until, EASE.inOut));
};
const Box: React.FC<{top: number; show: number; children: React.ReactNode}> = ({top, show, children}) => (
  <div style={{position: 'absolute', top, left: CX - HALF, width: HALF * 2, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: show, translate: `0px ${(1 - show) * 14}px`}}>
    {children}
  </div>
);

// ── ТРИЛЛЕР ────────────────────────────────────────────────────────────────
// Слои поверх ч/б видео: виньетка, зерно, мерцание света, киношные полосы сверху/снизу
export const ThrillerLook: React.FC<{until: number}> = ({until}) => {
  const {frame, fps} = useT();
  const out = 1 - ramp(frame, fps, until - 0.25, until, EASE.inOut);
  const bars = interpolate(frame, [0, 0.6 * fps], [0, 1], {...clamp, easing: EASE.out}) * out;
  const flick = 0.06 + 0.06 * random(`f${Math.floor(frame / 2)}`);
  const gx = Math.floor(random(`gx${frame}`) * 200);
  const gy = Math.floor(random(`gy${frame}`) * 200);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 75% 60% at 50% 42%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.75) 100%)', opacity: out}} />
      <AbsoluteFill style={{backgroundColor: '#000', opacity: flick * out}} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 0.16 * out, mixBlendMode: 'overlay'}}>
        <filter id="grain" x="0" y="0">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={frame % 30} />
        </filter>
        <rect x={-gx} y={-gy} width={1300} height={2150} filter="url(#grain)" />
      </svg>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 250 * bars, backgroundColor: '#000'}} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 250 * bars, backgroundColor: '#000'}} />
    </AbsoluteFill>
  );
};

// Надпись в начале: «основано на реальных историях» — буквы печатаются, курсор мигает
export const TrueStory: React.FC<{until: number}> = ({until}) => {
  const {frame, fps} = useT();
  const text = 'ОСНОВАНО НА РЕАЛЬНЫХ ИСТОРИЯХ';
  const n = Math.max(0, Math.min(text.length, Math.floor((frame / fps - 0.4) * 26)));
  const out = 1 - ramp(frame, fps, until - 0.4, until, EASE.inOut);
  const caret = Math.floor(frame / 8) % 2 === 0 || n < text.length;
  return (
    <div style={{position: 'absolute', top: 345, left: 0, right: 0, textAlign: 'center', opacity: out}}>
      <span style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 22, letterSpacing: '0.32em', color: 'rgba(255,255,255,0.85)'}}>
        {text.slice(0, n)}
        <span style={{opacity: caret ? 1 : 0, color: '#C9302C'}}>▌</span>
      </span>
    </div>
  );
};

// Главная «триллерная» фраза: крупно, с дрожью красного/голубого контура
export const ThrillerLine: React.FC<{at: number; until: number; top: number; lines: string[]}> = ({at, until, top, lines}) => {
  const {frame, fps} = useT();
  const v = ramp(frame, fps, at, at + 0.25);
  const out = 1 - ramp(frame, fps, until - 0.3, until, EASE.inOut);
  const jit = (random(`j${Math.floor(frame / 3)}`) - 0.5) * 5 * (1 - ramp(frame, fps, at + 0.3, at + 1.0));
  const base: React.CSSProperties = {fontFamily: STOLZL, fontWeight: 700, fontSize: 62, lineHeight: '70px', textAlign: 'center', letterSpacing: '0.02em'};
  return (
    <div style={{position: 'absolute', top, left: CX - HALF, width: HALF * 2, opacity: v * out}}>
      <div style={{position: 'relative'}}>
        <div style={{...base, position: 'absolute', inset: 0, color: 'rgba(201,48,44,0.8)', translate: `${3 + jit}px 0px`}}>{lines.map((l) => <div key={l}>{l}</div>)}</div>
        <div style={{...base, position: 'absolute', inset: 0, color: 'rgba(80,200,230,0.6)', translate: `${-3 - jit}px 0px`}}>{lines.map((l) => <div key={l}>{l}</div>)}</div>
        <div style={{...base, position: 'relative', color: COLORS.white, textShadow: '0 4px 18px rgba(0,0,0,0.8)'}}>{lines.map((l) => <div key={l}>{l}</div>)}</div>
      </div>
    </div>
  );
};

// Рывок из ч/б в цвет: белая вспышка + сдвиг полос
export const GlitchCut: React.FC<{at: number}> = ({at}) => {
  const {frame, fps} = useT();
  const p = interpolate(frame, [at * fps, (at + 0.35) * fps], [0, 1], clamp);
  if (p <= 0 || p >= 1) {
    return null;
  }
  const k = 1 - p;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{backgroundColor: '#FFF', opacity: k * k * 0.75}} />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} style={{position: 'absolute', left: 0, right: 0, top: 200 + i * 340 + random(`y${i}${frame}`) * 80, height: 18 + random(`h${i}${frame}`) * 30, backgroundColor: i % 2 ? 'rgba(201,48,44,0.5)' : 'rgba(255,255,255,0.45)', translate: `${(random(`x${i}${frame}`) - 0.5) * 120 * k}px 0px`}} />
      ))}
    </AbsoluteFill>
  );
};

// ── Хук обычной части ───────────────────────────────────────────────────────
export const RevealTitle: React.FC<{at: number; until: number; top: number}> = ({at, until, top}) => {
  const {frame, fps} = useT();
  const out = 1 - ramp(frame, fps, until - 0.35, until, EASE.inOut);
  const a = spring({frame: frame - at * fps, fps, config: {damping: 14, stiffness: 170}});
  const strike = ramp(frame, fps, at + 0.9, at + 1.3, EASE.inOut);
  return (
    <Box top={top} show={out}>
      <div style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 56, lineHeight: '64px', ...metal, opacity: Math.min(1, a * 2), translate: `0px ${(1 - a) * 24}px`}}>ПЛАСТИКА</div>
      <div style={{display: 'flex', alignItems: 'center', gap: 16, opacity: Math.min(1, a * 2)}}>
        <span style={{...txt(40), textShadow: '0 3px 14px rgba(0,0,0,0.7)'}}>НЕ ПРО</span>
        <span style={{position: 'relative', fontFamily: STOLZL, fontWeight: 700, fontSize: 64, lineHeight: '72px', ...metal}}>
          МОРЩИНЫ
          <svg width={300} height={72} viewBox="0 0 300 72" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            <path d="M4 40 C80 30 180 46 296 32" fill="none" stroke="#FF6B5E" strokeWidth={8} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - strike} />
          </svg>
        </span>
      </div>
    </Box>
  );
};

// ── 1. Морщины: вокруг глаз и рта проступают линии ──────────────────────────────
export const WrinkleMap: React.FC<{at: number; eyesAt: number; mouthAt: number; until: number; top: number}> = ({at, eyesAt, mouthAt, until, top}) => {
  const {frame, fps} = useT();
  const show = useShow(at, until);
  const draw = ramp(frame, fps, at, at + 0.8, EASE.inOut);
  const e = ramp(frame, fps, eyesAt, eyesAt + 0.6, EASE.inOut);
  const m = ramp(frame, fps, mouthAt, mouthAt + 0.6, EASE.inOut);
  const line = (d: string, p: number, k: number) => <path key={d} d={d} fill="none" stroke="#F3B59A" strokeWidth={3} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - Math.max(0, Math.min(1, p * 1.6 - k * 0.2))} />;
  return (
    <Box top={top} show={show}>
      <div style={{...glass, borderRadius: 30, padding: '12px 26px', display: 'flex', alignItems: 'center', gap: 22}}>
        <svg width={190} height={230} viewBox="0 0 190 230">
          <path d="M95 12 C48 12 26 52 28 100 C30 152 58 206 95 216 C132 206 160 152 162 100 C164 52 142 12 95 12 Z" fill="none" stroke={COLORS.white} strokeWidth={4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
          <path d="M52 92 Q68 82 82 92 M108 92 Q122 82 138 92" fill="none" stroke={COLORS.white} strokeWidth={4} strokeLinecap="round" opacity={draw} />
          <path d="M72 160 Q95 172 118 160" fill="none" stroke={COLORS.white} strokeWidth={4} strokeLinecap="round" opacity={draw} />
          {/* «гусиные лапки» у глаз */}
          {[0, 1, 2].map((k) => line(`M44 ${90 + (k - 1) * 8} l-12 ${(k - 1) * 7}`, e, k))}
          {[0, 1, 2].map((k) => line(`M146 ${90 + (k - 1) * 8} l12 ${(k - 1) * 7}`, e, k))}
          {/* носогубные и у рта */}
          {line('M72 128 Q62 146 66 162', m, 0)}
          {line('M118 128 Q128 146 124 162', m, 1)}
          {line('M84 178 Q95 184 106 178', m, 2)}
        </svg>
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          <div style={{...glass, borderRadius: 999, padding: '8px 18px', ...txt(24), opacity: e}}>вокруг глаз</div>
          <div style={{...glass, borderRadius: 999, padding: '8px 18px', ...txt(24), opacity: m}}>вокруг рта</div>
        </div>
      </div>
    </Box>
  );
};

// ── 2. Хирург: поднимает ткани и фиксирует ✓ · мимические морщины ✗ ───────────────
export const SurgeonCan: React.FC<{at: number; liftAt: number; fixAt: number; skinAt: number; noAt: number; until: number; top: number}> = ({at, liftAt, fixAt, skinAt, noAt, until, top}) => {
  const {frame, fps} = useT();
  const show = useShow(at, until);
  const row = (text: string, when: number, ok: boolean) => {
    const v = spring({frame: frame - when * fps, fps, config: {damping: 14, stiffness: 170}});
    return (
      <div style={{...glass, width: 480, borderRadius: 18, padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: Math.min(1, v * 2), translate: `${(1 - v) * 24}px 0px`, borderColor: ok ? glass.borderColor : 'rgba(255,138,126,0.7)'}}>
        <span style={txt(26)}>{text}</span>
        <svg width={34} height={34} viewBox="0 0 34 34" style={{scale: String(v)}}>
          <circle cx={17} cy={17} r={16} fill={ok ? COLORS.beige : 'none'} stroke={ok ? COLORS.beige : '#FF8A7E'} strokeWidth={2.5} />
          {ok ? <path d="M10 17.5 L15 22.5 L24.5 12" stroke={COLORS.navy} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M12 12 L22 22 M22 12 L12 22" stroke="#FF8A7E" strokeWidth={3} strokeLinecap="round" />}
        </svg>
      </div>
    );
  };
  return (
    <Box top={top} show={show}>
      <div style={{...txt(20), letterSpacing: '0.24em', opacity: 0.9, marginBottom: 12, textShadow: '0 2px 10px rgba(0,0,0,0.7)'}}>ПЛАСТИЧЕСКИЙ ХИРУРГ</div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
        {row('поднять опущенные ткани', liftAt, true)}
        {row('зафиксировать в новом положении', fixAt, true)}
        {row('убрать избытки кожи', skinAt, true)}
        {row('мимические морщины', noAt, false)}
      </div>
    </Box>
  );
};

// ── 3. Путь пациента: хирург → косметолог ─────────────────────────────────────
export const Path: React.FC<{at: number; nextAt: number; tasksAt: number[]; until: number; top: number}> = ({at, nextAt, tasksAt, until, top}) => {
  const {frame, fps, t} = useT();
  const show = useShow(at, until);
  const line = ramp(frame, fps, nextAt - 0.3, nextAt + 0.5, EASE.inOut);
  const dot = (t * 0.8) % 1;
  const node = (label: string, v: number) => (
    <div style={{...glass, borderRadius: 999, padding: '10px 22px', ...txt(26), opacity: Math.min(1, v * 2), scale: String(0.8 + v * 0.2)}}>{label}</div>
  );
  const a = spring({frame: frame - at * fps, fps, config: {damping: 14, stiffness: 160}});
  const b = spring({frame: frame - nextAt * fps, fps, config: {damping: 14, stiffness: 160}});
  return (
    <Box top={top} show={show}>
      <div style={{display: 'flex', alignItems: 'center'}}>
        {node('хирург', a)}
        <div style={{position: 'relative', width: 130, height: 6, margin: '0 10px'}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)', clipPath: `inset(0 ${(1 - line) * 100}% 0 0)`}} />
          {line > 0.95 ? <div style={{position: 'absolute', top: -4, left: dot * 116, width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.beige}} /> : null}
        </div>
        {node('косметолог', b)}
      </div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 10, marginTop: 20, alignItems: 'center'}}>
        {['мимические морщины', 'восполнение объёмов'].map((s, i) => {
          const v = ramp(frame, fps, tasksAt[i], tasksAt[i] + 0.35);
          return (
            <div key={s} style={{...glass, borderRadius: 999, padding: '8px 20px', ...txt(24), opacity: v, translate: `0px ${(1 - v) * 10}px`, borderColor: COLORS.beige}}>{s}</div>
          );
        })}
      </div>
    </Box>
  );
};

// ── Финал ───────────────────────────────────────────────────────────────────
export const Final: React.FC<{at: number; top: number; line: string; sub: string}> = ({at, top, line, sub}) => {
  const {frame, fps} = useT();
  const a = ramp(frame, fps, at, at + 0.5);
  const b = ramp(frame, fps, at + 0.35, at + 0.85);
  const st: React.CSSProperties = {fontFamily: STOLZL, fontWeight: 700, fontSize: 58, lineHeight: '66px', textAlign: 'center', ...metal};
  return (
    <Box top={top} show={1}>
      <div style={{opacity: a, translate: `0px ${(1 - a) * 18}px`, filter: `blur(${(1 - a) * 8}px)`}}>
        <div style={st}>{line}</div>
      </div>
      <div style={{...glass, borderRadius: 999, padding: '8px 22px', marginTop: 12, ...txt(28), opacity: b, scale: String(0.85 + b * 0.15)}}>{sub}</div>
    </Box>
  );
};
