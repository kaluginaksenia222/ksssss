import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import {C, F, fontsLoaded} from './fonts';
import {FACE_AT} from './face';
import {PAGES} from './transcript';

// Рилс про кофе в «Скворешнике» — в стиле первого референса «Говорящая голова с приёмами»
// (.claude/skills/talking-head-tricks/, как ролик burgundy-remont): огромный заголовок за головой,
// субтитры сбоку от лица, отдаление кадра на «надоело», круг на кремовом с «подборкой»,
// плашки на груди, «120» за головой, тихая подложка и свуши.
// Паузы и повтор «120 наименований сиропа» вырезаны заранее (scripts/cut.filter) — здесь склеенный исходник.
// Время — секунды склеенного ролика (scripts/transcript_cut.json).

const FPS = 30;
const W = 1080;
const H = 1920;
const FACE = {x: 620, y: 960};
const SAFE = {left: 50, right: 1035, top: 225, bottom: 1552, notchY: 1095, notchRight: 950};
const safeRight = (yBottom: number) => (yBottom > SAFE.notchY ? SAFE.notchRight : SAFE.right);
const END = 1562 / FPS;

const T = {
  hookEnd: 4.0,
  zoomOut: [11.4, 13.62], // «уже настолько оно приелось, надоело» → резкий возврат на «что мне хотелось»
  punch1: [19.1, 19.9], // «Скворешник»
  circle: [20.0, 25.75], // «подборку заведений… по мнению жителей»
  punch2: [26.6, 28.2], // «настолько вкусный кофе»
  punch3: [35.4, 36.45], // «расцветаешь»
  big120: [36.5, 38.9], // «более 120 сиропов» — цифра за головой
  final: [48.7, END], // «Скворешник» за головой до конца
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const io = Easing.bezier(0.65, 0, 0.35, 1);
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number, e = io) => interpolate(t, [a, b], [0, 1], {...clamp, easing: e});
const inside = (t: number, [a, b]: number[]) => t >= a && t < b;
const pop = (t: number, at: number, d = 0.32) =>
  interpolate(t, [at, at + d], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.7))});
const win = (t: number, a: number, b: number, fade = 0.15) => Math.min(ramp(t, a, a + fade, out), 1 - ramp(t, b - fade, b));
const pad = (f: number) => String(f).padStart(4, '0');

// ---------- раскладка кадра ----------
type Layout = {scale: number; tx: number; ty: number; round: number; bg: string; circle: boolean; cx: number; cy: number};
const layout = (t: number, frame: number): Layout => {
  const [cx, cy] = FACE_AT[frame] ?? [FACE.x, FACE.y];
  let scale = 1, tx = 0, ty = 0, round = 0, bg = C.coffeeDeep, circle = false;
  scale *= 1 + 0.08 * win(t, T.punch1[0], T.punch1[1], 0.12);
  scale *= 1 + 0.06 * win(t, T.punch2[0], T.punch2[1], 0.14);
  scale *= 1 + 0.1 * win(t, T.punch3[0], T.punch3[1], 0.12);
  if (inside(t, T.zoomOut)) {
    const p = ramp(t, T.zoomOut[0], T.zoomOut[1] - 0.2) * (1 - ramp(t, T.zoomOut[1] - 0.16, T.zoomOut[1], out));
    scale *= 1 - 0.4 * p;
    round = 40 * p;
  }
  if (false && inside(t, T.circle)) { // круг отключён: заказчик просит не убирать голову в круг
    tx += 540 - cx;
    ty += 760 - cy;
    scale *= 0.35 + 0.65 * pop(t, T.circle[0], 0.38);
    bg = C.cream;
    circle = true;
  }
  return {scale, tx, ty, round, bg, circle, cx, cy};
};

// ---------- субтитры сбоку от лица, караоке ----------
const CAPTION_OFF: [number, number][] = [
  [30.3, 32.35], // «насыщенный, плотный» — словами на кадре
  [36.5, 38.9], // «120 сиропов» — цифрой
  [44.4, 46.3], // «попкорн и ириску» — плашками
];
const findPage = (t: number) =>
  PAGES.find((p, i) => t >= p.s - 0.05 && t < (PAGES[i + 1]?.s ?? p.e + 0.6) - 0.05 && t < p.e + 0.9);
const capWidth = (t: number) => {
  const page = findPage(t);
  if (!page) return 0;
  return Math.max(...page.lines.map((l) => l.map((w) => w.t).join(' ').length)) * 22 + 12;
};
const Captions: React.FC<{t: number; color?: string; align?: 'left' | 'center'; size?: number; shadow?: boolean}> = ({
  t, color = C.white, align = 'left', size = 40, shadow = true,
}) => {
  if (CAPTION_OFF.some(([a, b]) => t >= a && t < b)) return null;
  const page = findPage(t);
  if (!page) return null;
  const k = ramp(t, page.s - 0.05, page.s + 0.08, out);
  return (
    <div
      style={{
        fontFamily: F.body, fontWeight: 400, fontSize: size, lineHeight: 1.02, letterSpacing: '-0.045em', color, textAlign: align,
        textShadow: shadow ? '0 2px 14px rgba(0,0,0,0.55), 0 1px 3px rgba(0,0,0,0.4)' : 'none',
        opacity: k, transform: `translateY(${(1 - k) * 8}px)`, whiteSpace: 'nowrap',
      }}
    >
      {page.lines.map((line, i) => (
        <div key={i}>
          {line.map((w, j) => (
            <span key={j} style={{opacity: t >= w.s - 0.02 ? 1 : 0.42}}>
              {w.t}
              {j < line.length - 1 ? ' ' : ''}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};
const SideCaptions: React.FC<{t: number; x?: number; y?: number}> = ({t, x = 760, y = 1000}) => (
  <div style={{position: 'absolute', left: Math.min(x, safeRight(y + 84) - capWidth(t)), top: y}}>
    <Captions t={t} />
  </div>
);

// ---------- героиня без фона (поверх текста «за головой») ----------
const Person: React.FC<{frame: number}> = ({frame}) => (
  <Img src={staticFile(`cut/c_${pad(frame)}.webp`)} style={{position: 'absolute', width: W, height: H}} />
);

const letters = (txt: string, t: number, at: number, step = 0.035) =>
  txt.split('').map((ch, i) => {
    const p = ramp(t, at + i * step, at + i * step + 0.38, out);
    return (
      <span key={i} style={{display: 'inline-block', transform: `translateY(${(1 - p) * 90}px)`, opacity: p, filter: `blur(${(1 - p) * 10}px)`}}>
        {ch === ' ' ? '\u00A0' : ch}
      </span>
    );
  });

// ---------- хук: «ВКУСНЫЙ КОФЕ» за головой ----------
const HookTitle: React.FC<{t: number}> = ({t}) => {
  const o = 1 - ramp(t, T.hookEnd - 0.25, T.hookEnd);
  return (
    <div style={{position: 'absolute', top: 400, width: W, textAlign: 'center', opacity: o}}>
      <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: 84, lineHeight: 0.86, color: C.white, letterSpacing: '-0.01em', textShadow: '0 6px 30px rgba(0,0,0,0.25)'}}>
        <div>{letters('ВКУСНЫЙ', t, 0.12)}</div>
        <div>{letters('КОФЕ', t, 0.42)}</div>
      </div>
    </div>
  );
};
const HookSub: React.FC<{t: number}> = ({t}) => {
  const p = ramp(t, 1.0, 1.4, out) * (1 - ramp(t, T.hookEnd - 0.25, T.hookEnd));
  return (
    <div style={{position: 'absolute', left: 0, right: 0, textAlign: 'center', top: 590, opacity: p, transform: `translateY(${(1 - p) * 14}px)`}}>
      <div style={{fontFamily: F.script, fontSize: 52, color: C.white, lineHeight: 1, textShadow: '0 2px 12px rgba(0,0,0,0.45)'}}>в Екатеринбурге</div>
      <div style={{fontFamily: F.body, fontSize: 34, letterSpacing: '-0.04em', color: C.white, marginTop: 6, textShadow: '0 2px 12px rgba(0,0,0,0.45)'}}>срочный рилс на коленке</div>
    </div>
  );
};

// ---------- плашка на груди ----------
const Pin: React.FC = () => (
  <svg width="40" height="40" viewBox="0 0 24 24">
    <path d="M12 22s7-6.6 7-12.2A7 7 0 0 0 5 9.8C5 15.4 12 22 12 22z" fill={C.coffee} />
    <circle cx="12" cy="9.8" r="2.6" fill={C.cream} />
  </svg>
);
const Check: React.FC<{k: number}> = ({k}) => (
  <div style={{width: 34, height: 34, borderRadius: 999, background: C.coffee, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${k})`}}>
    <svg width="20" height="20" viewBox="0 0 20 20">
      <path d="M4 10.5 L8.3 14.5 L16 6" fill="none" stroke={C.cream} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="20" strokeDashoffset={20 * (1 - k)} />
    </svg>
  </div>
);
type PillT = {w: string; at: number; icon?: 'pin' | 'check' | 'dot'};
const PillStack: React.FC<{t: number; a: number; b: number; items: PillT[]; left?: number; top?: number}> = ({t, a, b, items, left = 64, top = 1130}) => {
  if (t < a || t > b) return null;
  const o = 1 - ramp(t, b - 0.3, b);
  return (
    <div style={{position: 'absolute', left, top, display: 'flex', flexDirection: 'column', gap: 16, opacity: o}}>
      {items.map(({w, at, icon = 'dot'}) => {
        if (t < at) return null;
        const p = pop(t, at, 0.36);
        const ck = ramp(t, at + 0.35, at + 0.6, out);
        return (
          <div key={w} style={{alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 14, padding: icon === 'check' ? '10px 12px 10px 26px' : '10px 26px 10px 14px', borderRadius: 999, background: 'rgba(244,238,230,0.96)', boxShadow: '0 12px 30px rgba(0,0,0,0.3)', transform: `translateX(${(1 - p) * -60}px) scale(${0.9 + 0.1 * p})`, opacity: Math.min(1, p * 2)}}>
            {icon === 'pin' && <Pin />}
            {icon === 'dot' && <div style={{width: 22, height: 22, borderRadius: 999, background: `radial-gradient(circle at 35% 30%, ${C.crema}, ${C.coffee} 70%)`, marginLeft: 6}} />}
            <span style={{fontFamily: F.body, fontWeight: 500, fontSize: 32, letterSpacing: '-0.03em', color: C.coffeeDeep}}>{w}</span>
            {icon === 'check' && <Check k={ck} />}
          </div>
        );
      })}
    </div>
  );
};

// ---------- «насыщенный, плотный»: слова на кадре ----------
const Taste: React.FC<{t: number}> = ({t}) => {
  if (t < 30.3 || t > 32.5) return null;
  const gone = ramp(t, 32.1, 32.45);
  return (
    <div style={{position: 'absolute', left: 74, top: 1090}}>
      {([['насыщенный', 30.38], ['плотный', 31.66]] as const).map(([w, at], i) => {
        const p = ramp(t, at, at + 0.25, out);
        return (
          <div key={w} style={{fontFamily: i === 0 ? F.body : F.script, fontSize: i === 0 ? 50 : 80, lineHeight: i === 0 ? '64px' : '84px', letterSpacing: i === 0 ? '-0.045em' : 0, color: C.white, textShadow: '0 2px 14px rgba(0,0,0,0.55)', opacity: p * (1 - gone), transform: `translateX(${(1 - p) * -30 - gone * 60}px)`, filter: `blur(${gone * 8}px)`}}>
            {w}
          </div>
        );
      })}
    </div>
  );
};

// ---------- круг: «подборка заведений Екатеринбурга» ----------
const Bar: React.FC<{w: number; dark?: boolean}> = ({w, dark}) => (
  <div style={{width: w, height: 14, borderRadius: 7, background: dark ? C.coffee : 'rgba(58,36,24,0.16)'}} />
);
const RANK = [21.28, 21.6, 21.9];
const ListCard: React.FC<{t: number}> = ({t}) => {
  if (t < 20.6 || t >= T.circle[1]) return null;
  const p = pop(t, 20.74, 0.42);
  const o = 1 - ramp(t, T.circle[1] - 0.25, T.circle[1]);
  const top = ramp(t, 23.3, 23.6, out); // «самый вкусный кофе» — первая строка подсвечивается
  return (
    <div style={{position: 'absolute', left: 150, top: 1110, width: 780, padding: '28px 34px 30px', boxSizing: 'border-box', borderRadius: 26, background: '#FCF8F2', boxShadow: '0 24px 60px rgba(58,36,24,0.22)', opacity: Math.min(1, p * 1.5) * o, transform: `translateY(${(1 - p) * 120}px) scale(${0.88 + 0.12 * p})`}}>
      <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
        <span style={{fontFamily: F.body, fontWeight: 500, fontSize: 32, letterSpacing: '-0.03em', color: C.coffeeDeep}}>подборка заведений</span>
        <span style={{fontFamily: F.body, fontSize: 24, letterSpacing: '-0.03em', color: 'rgba(58,36,24,0.55)'}}>Екатеринбург</span>
      </div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 16, marginTop: 24}}>
        {RANK.map((at, i) => {
          const q = ramp(t, at, at + 0.25, out);
          const hi = i === 0 ? top : 0;
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 18, opacity: q, transform: `translateX(${(1 - q) * -20}px)`, padding: '8px 12px', marginLeft: -12, borderRadius: 14, background: `rgba(200,153,106,${0.28 * hi})`}}>
              <span style={{fontFamily: F.caps, fontWeight: 600, fontSize: 30, color: C.coffee, width: 22}}>{i + 1}</span>
              <div style={{width: 44, height: 44, borderRadius: 12, background: `radial-gradient(circle at 35% 30%, ${C.crema}, ${C.coffee} 75%)`}} />
              <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                <Bar w={[300, 250, 280][i]} dark={hi > 0.5} />
                <Bar w={[180, 200, 150][i]} />
              </div>
              {i === 0 && (
                <span style={{marginLeft: 'auto', fontFamily: F.script, fontSize: 52, lineHeight: 1, color: C.coffee, opacity: hi, transform: `scale(${0.8 + 0.2 * hi}) rotate(-4deg)`}}>самый вкусный</span>
              )}
            </div>
          );
        })}
      </div>
      <div style={{marginTop: 18, fontFamily: F.body, fontSize: 26, letterSpacing: '-0.03em', color: 'rgba(58,36,24,0.6)', opacity: ramp(t, 24.64, 24.9, out)}}>по мнению жителей</div>
    </div>
  );
};

// ---------- «120» за головой ----------
const Big120: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, T.big120)) return null;
  const o = 1 - ramp(t, T.big120[1] - 0.2, T.big120[1]);
  return (
    <div style={{position: 'absolute', top: 400, width: W, textAlign: 'center', opacity: o}}>
      <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: 150, lineHeight: 0.9, color: C.white, letterSpacing: '-0.02em', textShadow: '0 8px 40px rgba(0,0,0,0.3)'}}>
        {letters('120', t, 37.1, 0.07)}
      </div>
    </div>
  );
};
const Sub120: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, T.big120)) return null;
  const p = ramp(t, 37.75, 38.1, out) * (1 - ramp(t, T.big120[1] - 0.2, T.big120[1]));
  const q = ramp(t, 36.85, 37.15, out) * (1 - ramp(t, T.big120[1] - 0.2, T.big120[1]));
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, textAlign: 'center', top: 350, opacity: q, fontFamily: F.body, fontSize: 34, letterSpacing: '-0.04em', color: C.white, textShadow: '0 2px 12px rgba(0,0,0,0.45)'}}>более</div>
      <div style={{position: 'absolute', left: 0, right: 0, textAlign: 'center', top: 545, opacity: p, transform: `translateY(${(1 - p) * 14}px)`, fontFamily: F.script, fontSize: 60, color: C.white, textShadow: '0 2px 14px rgba(0,0,0,0.5)'}}>сиропов</div>
    </>
  );
};

// ---------- финал: «СКВОРЕШНИК» за головой ----------
const FinalTitle: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, T.final)) return null;
  return (
    <div style={{position: 'absolute', top: 400, width: W, textAlign: 'center'}}>
      <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: 80, lineHeight: 0.9, color: C.white, letterSpacing: '-0.01em', textShadow: '0 6px 30px rgba(0,0,0,0.25)'}}>
        {letters('СКВОРЕШНИК', t, 48.8, 0.03)}
      </div>
    </div>
  );
};
const FinalSub: React.FC<{t: number}> = ({t}) => {
  const p = ramp(t, 49.66, 50.0, out);
  if (t < 49.6) return null;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, textAlign: 'center', top: 500, opacity: p, transform: `translateY(${(1 - p) * 14}px)`}}>
      <div style={{fontFamily: F.script, fontSize: 52, color: C.white, lineHeight: 1, textShadow: '0 2px 12px rgba(0,0,0,0.45)'}}>обязательно</div>
      <div style={{fontFamily: F.body, fontSize: 34, letterSpacing: '-0.04em', color: C.white, marginTop: 4, textShadow: '0 2px 12px rgba(0,0,0,0.45)'}}>кафе Энтимати</div>
    </div>
  );
};

// ---------- верхняя строка ----------
const TopBar: React.FC<{t: number; dark: boolean}> = ({t, dark}) => {
  const p = ramp(t, T.hookEnd, T.hookEnd + 0.4, out);
  const color = dark ? C.coffee : C.white;
  const st: React.CSSProperties = {fontFamily: F.body, fontSize: 24, letterSpacing: '-0.04em', color, textShadow: dark ? 'none' : '0 1px 8px rgba(0,0,0,0.45)'};
  return (
    <div style={{position: 'absolute', top: SAFE.top + 14, left: SAFE.left + 24, right: W - SAFE.right + 24, display: 'flex', justifyContent: 'space-between', opacity: p}}>
      <span style={st}>сохраняй, чтобы не потерять</span>
      <span style={st}>кофе · Екатеринбург</span>
    </div>
  );
};

// ---------- звук ----------
const SFX: [number, string, number][] = [
  [0.08, 'whoosh', 0.35], [0.4, 'impact', 0.28],
  [8.12, 'mouse_click', 0.28], [9.88, 'mouse_click', 0.28],
  [11.4, 'whoosh', 0.22], [13.5, 'whoosh', 0.3],
  [19.12, 'mouse_click', 0.3],
  [20.0, 'mouse_click', 0.3], [20.74, 'whoosh', 0.2], [23.3, 'pop', 0.22], [25.6, 'whoosh', 0.26],
  [28.9, 'mouse_click', 0.26],
  [30.38, 'keyboard_click', 0.3], [31.66, 'keyboard_click', 0.3],
  [35.45, 'shimmer', 0.22],
  [36.5, 'whoosh', 0.28], [37.15, 'impact', 0.22],
  [43.3, 'mouse_click', 0.26], [44.54, 'mouse_click', 0.28], [45.38, 'mouse_click', 0.28],
  [48.75, 'whoosh', 0.3],
];

export const Reel: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const L = layout(t, frame);

  const hook = t < T.hookEnd + 0.05;
  const fin = inside(t, T.final);
  const showPerson = false; // без текста за головой (просьба заказчика)
  const circleR = 300;
  const circleY = 760;

  return (
    <AbsoluteFill style={{background: L.bg, overflow: 'hidden'}}>
      <AbsoluteFill
        style={{
          transform: `translate(${L.tx}px, ${L.ty}px) scale(${L.scale})`,
          transformOrigin: L.circle ? `${L.cx}px ${L.cy}px` : '50% 50%',
          clipPath: L.circle ? `circle(${circleR}px at ${L.cx}px ${L.cy}px)` : undefined,
          borderRadius: L.round,
          overflow: 'hidden',
        }}
      >
        <OffthreadVideo src={staticFile('source.mp4')} muted style={{width: W, height: H}} />
        {hook && <HookTitle t={t} />}
        <Big120 t={t} />
        <FinalTitle t={t} />
        {showPerson && <Person frame={frame} />}
        {hook && <HookSub t={t} />}
        <Sub120 t={t} />
        {fin && <FinalSub t={t} />}
        {!L.circle && L.scale < 0.999 && <SideCaptions t={t} />}
      </AbsoluteFill>

      {!L.circle && L.scale >= 0.999 && <SideCaptions t={t} />}

      <PillStack t={t} a={8.0} b={10.5} items={[{w: 'Симпл', at: 8.12}, {w: 'Энтимати', at: 9.88}]} />
      <PillStack t={t} a={19.1} b={19.95} items={[{w: 'Скворешник', at: 19.18, icon: 'pin'}]} />
      <PillStack t={t} a={28.8} b={30.3} items={[{w: 'капучино', at: 28.96}]} />
      <PillStack t={t} a={43.2} b={44.3} items={[{w: 'с ванилью', at: 43.34}]} />
      <PillStack t={t} a={44.4} b={47.3} items={[{w: 'попкорн', at: 44.54, icon: 'check'}, {w: 'ириска', at: 45.38, icon: 'check'}]} />
      <Taste t={t} />

      {false && (
        <>
          <div style={{position: 'absolute', top: circleY - circleR - 110, width: W, textAlign: 'center', fontFamily: F.script, fontSize: 64, color: C.coffee, opacity: ramp(t, 20.1, 20.4, out)}}>я вчера увидела</div>
          <ListCard t={t} />
        </>
      )}

      <TopBar t={t} dark={L.circle} />

      {/* голос — склеенный исходник; тихая подложка; свуши на приёмах, клики на плашках */}
      <Audio src={staticFile('voice.wav')} />
      <Audio src={staticFile('music/calm_pad.wav')} loop volume={(f) => 0.14 * interpolate(f, [0, 20, 1530, 1560], [0, 1, 1, 0], clamp)} />
      {SFX.map(([at, name, v], i) => (
        <Sequence key={i} from={Math.round(at * FPS)} durationInFrames={40}>
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
