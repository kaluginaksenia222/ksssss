import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, EASE} from '../design/tokens';

// Ролик «Подтяжка одной груди + абдоминопластика» (врач в операционной).
// 3 анимации, все в одной зоне по центру (рабочая зона Reels), без звуков:
// хук-вопрос → «уровень» асимметрии (одна сторона ниже → выравниваем) → план операции галочками → финал.

export const STOLZL = 'Stolzl, InterTightCyr, InterTightLat, sans-serif';
export const MONTSERRAT = 'MontserratCyr, MontserratLat, sans-serif';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const CX = 540;
const HALF = 326;
const ICE = '#BFE9F0'; // холодный бирюзовый — в тон хирургическому халату
const CORAL = '#FF8A7A';

const metal: React.CSSProperties = {
  backgroundImage: `linear-gradient(100deg, #E9EDF3 0%, #B9C2D0 35%, #FFFFFF 60%, #C9CFDA 75%, ${COLORS.beige} 100%)`,
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  filter: 'drop-shadow(0 3px 12px rgba(0,0,0,0.6))',
};
const glass: React.CSSProperties = {
  backgroundColor: 'rgba(10, 18, 30, 0.58)',
  border: '1.5px solid rgba(255,255,255,0.22)',
  backdropFilter: 'blur(12px)',
  boxShadow: '0 8px 26px rgba(0,0,0,0.3)',
};
const txt = (size: number): React.CSSProperties => ({fontFamily: STOLZL, fontWeight: 700, fontSize: size, color: COLORS.white});
const thin = (size: number): React.CSSProperties => ({fontFamily: MONTSERRAT, fontWeight: 300, fontSize: size, color: COLORS.white});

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

// ── Хук: «подтяжка одной груди?» → «можно» ─────────────────────────────────────
export const HookQuestion: React.FC<{at: number; yesAt: number; until: number; top: number}> = ({at, yesAt, until, top}) => {
  const {frame, fps} = useT();
  const show = useShow(at, until);
  const a = spring({frame: frame - at * fps, fps, config: {damping: 14, stiffness: 170}});
  const b = spring({frame: frame - (at + 0.25) * fps, fps, config: {damping: 14, stiffness: 170}});
  const q = ramp(frame, fps, at + 0.6, at + 1.0);
  const yes = spring({frame: frame - yesAt * fps, fps, config: {damping: 12, stiffness: 200, mass: 0.6}});
  const qOut = 1 - ramp(frame, fps, yesAt - 0.1, yesAt + 0.15, EASE.inOut);
  return (
    <Box top={top} show={show}>
      <div style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 64, lineHeight: '72px', ...metal, opacity: Math.min(1, a * 2), translate: `0px ${(1 - a) * 24}px`}}>ПОДТЯЖКА</div>
      <div style={{display: 'flex', alignItems: 'baseline', opacity: Math.min(1, b * 2), translate: `0px ${(1 - b) * 24}px`}}>
        <span style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 64, lineHeight: '72px', ...metal}}>ОДНОЙ ГРУДИ</span>
        <span style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 64, lineHeight: '72px', color: CORAL, marginLeft: 6, opacity: q * qOut, display: 'inline-block', scale: String(0.6 + q * 0.4), filter: 'drop-shadow(0 3px 12px rgba(0,0,0,0.6))'}}>?</span>
      </div>
      <div style={{...glass, borderRadius: 999, padding: '8px 26px', marginTop: 14, display: 'flex', alignItems: 'center', gap: 12, opacity: Math.min(1, yes * 1.5), scale: String(0.7 + yes * 0.3)}}>
        <svg width={30} height={30} viewBox="0 0 34 34">
          <circle cx="17" cy="17" r="16" fill={ICE} />
          <path d="M10 17.5 L15 22.5 L24.5 12" stroke="#0A2A33" strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ramp(frame, fps, yesAt + 0.1, yesAt + 0.4)} />
        </svg>
        <span style={txt(30)}>ДА, МОЖНО</span>
      </div>
    </Box>
  );
};

// ── 1. Уровень: одна сторона ниже другой → подтягиваем до симметрии ────────────────
// Схема-«уровень»: две дуги (контур) и пунктир-горизонт. Без анатомических подробностей.
export const Symmetry: React.FC<{at: number; dropAt: number; until: number; at2: number; liftAt: number; symAt: number; until2: number; top: number}> = ({at, dropAt, until, at2, liftAt, symAt, until2, top}) => {
  const {frame, fps} = useT();
  const s1 = useShow(at, until);
  const s2 = useShow(at2, until2);
  const show = Math.max(s1, s2);
  if (show <= 0) return null;
  const drop = ramp(frame, fps, dropAt, dropAt + 0.9, EASE.inOut);
  const lift = ramp(frame, fps, liftAt, liftAt + 1.1, EASE.inOut);
  const sym = ramp(frame, fps, symAt, symAt + 0.5);
  const dy = 34 * drop * (1 - lift);
  const W = 560;
  const H = 190;
  const base = 120; // нижняя точка дуг на «горизонте»
  const arc = (cx: number, y: number) => `M${cx - 92} ${y - 70} C${cx - 92} ${y + 4} ${cx - 40} ${y + 6} ${cx} ${y + 6} C${cx + 40} ${y + 6} ${cx + 92} ${y + 4} ${cx + 92} ${y - 70}`;
  const L = W / 2 - 130;
  const R = W / 2 + 130;
  const draw = ramp(frame, fps, at + 0.1, at + 0.8, EASE.inOut);
  const label = sym > 0.5 ? 'симметрия' : lift > 0.2 ? 'подтягиваем одну сторону' : drop > 0.5 ? 'одна сторона ниже' : 'контур груди';
  const lineCol = sym > 0.5 ? ICE : 'rgba(255,255,255,0.55)';
  return (
    <Box top={top} show={show}>
      <div style={{...glass, borderRadius: 28, width: HALF * 2, padding: '18px 0 16px', display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{overflow: 'visible'}}>
          {/* горизонт */}
          <line x1={20} x2={W - 20} y1={base + 6} y2={base + 6} stroke={lineCol} strokeWidth={2.5} strokeDasharray={sym > 0.5 ? '0' : '10 10'} />
          {/* левая — эталон */}
          <path d={arc(L, base)} fill="none" stroke={ICE} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
          {/* правая — провисает, потом поднимается */}
          <path d={arc(R, base + dy)} fill="none" stroke={drop > 0.3 && lift < 0.7 ? CORAL : ICE} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
          {/* разница уровней */}
          {dy > 2 ? (
            <g opacity={Math.min(1, dy / 20)}>
              <line x1={R + 112} x2={R + 112} y1={base + 6} y2={base + 6 + dy} stroke={CORAL} strokeWidth={3} />
              <line x1={R + 104} x2={R + 120} y1={base + 6} y2={base + 6} stroke={CORAL} strokeWidth={3} />
              <line x1={R + 104} x2={R + 120} y1={base + 6 + dy} y2={base + 6 + dy} stroke={CORAL} strokeWidth={3} />
            </g>
          ) : null}
          {/* стрелка подъёма */}
          {lift > 0 && lift < 1 ? (
            <path d={`M${R} ${base + 60} L${R} ${base + 22} M${R - 12} ${base + 34} L${R} ${base + 22} L${R + 12} ${base + 34}`} stroke={ICE} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={Math.sin(lift * Math.PI)} />
          ) : null}
        </svg>
        <div style={{...thin(30), marginTop: 6, color: sym > 0.5 ? ICE : COLORS.white}}>{label}</div>
      </div>
    </Box>
  );
};

// ── 2. План операции: пункты отмечаются по мере рассказа ───────────────────────
export const Plan: React.FC<{at: number; items: {text: string; at: number}[]; until: number; top: number}> = ({at, items, until, top}) => {
  const {frame, fps} = useT();
  const show = useShow(at, until);
  if (show <= 0) return null;
  return (
    <Box top={top} show={show}>
      <div style={{...glass, borderRadius: 28, width: HALF * 2 - 60, padding: '18px 28px 14px', boxSizing: 'border-box'}}>
        <div style={{...txt(26), letterSpacing: 2, color: ICE, marginBottom: 6, textAlign: 'center'}}>ПЛАН НА СЕГОДНЯ</div>
        {items.map((it, i) => {
          const p = spring({frame: frame - it.at * fps, fps, config: {damping: 16, stiffness: 190}});
          const tick = ramp(frame, fps, it.at + 0.15, it.at + 0.45);
          if (p <= 0.001) return null;
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 14, height: 50, opacity: Math.min(1, p * 1.6), translate: `${(1 - p) * -20}px 0px`}}>
              <svg width={30} height={30} viewBox="0 0 34 34" style={{flexShrink: 0}}>
                <circle cx="17" cy="17" r="15.5" fill="none" stroke={ICE} strokeWidth={2.4} />
                <path d="M10 17.5 L15 22.5 L24.5 12" stroke={ICE} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tick} />
              </svg>
              <span style={thin(32)}>{it.text}</span>
            </div>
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
  return (
    <Box top={top} show={1}>
      <div style={{opacity: a, translate: `0px ${(1 - a) * 18}px`, filter: `blur(${(1 - a) * 8}px)`}}>
        <div style={{fontFamily: STOLZL, fontWeight: 700, fontSize: 58, lineHeight: '66px', textAlign: 'center', ...metal}}>{line}</div>
      </div>
      <div style={{...glass, borderRadius: 999, padding: '8px 22px', marginTop: 12, ...txt(28), opacity: b, scale: String(0.85 + b * 0.15)}}>{sub}</div>
    </Box>
  );
};
