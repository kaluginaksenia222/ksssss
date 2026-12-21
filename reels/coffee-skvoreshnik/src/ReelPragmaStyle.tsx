import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import {C, F, fontsLoaded} from './fonts';
import {PAGES} from './transcript';

// Рилс про кофе в «Скворешнике» (Энтимати, Екатеринбург). Паузы и повтор «120 наименований сиропа» вырезаны
// заранее в ffmpeg (work/cut.filter), здесь — склеенный исходник. Оформление как в pragma-talk:
// заголовок с крутящимися звёздами, субтитры по центру, всплывающие надписи на ключевых словах,
// звук печати из набора заказчика. Без вырезки и кругов. Музыки нет.

const FPS = 30;
const W = 1080;
const H = 1920;
const SAFE = {left: 50, right: 1035, top: 225, bottom: 1552};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number, e = out) => interpolate(t, [a, b], [0, 1], {...clamp, easing: e});
const pop = (t: number, at: number, d = 0.36) =>
  interpolate(t, [at, at + d], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.7))});

const HOOK_END = 4.0; // до «об этом кофе»
const SAVE_AT = 49.6; // «обязательно выпить чашечку» — последняя фраза

// ---------- всплывающие надписи на ключевых словах ----------
type Tag = {big: string; script: string; scriptFirst?: boolean; s: number; e: number; top: number; size: number};
const TAGS: Tag[] = [
  {big: 'СКВОРЕШНИК', script: 'кафе Энтимати', scriptFirst: true, s: 18.5, e: 21.2, top: 330, size: 120},
  {big: '120', script: 'сиропов', s: 37.24, e: 38.95, top: 300, size: 230},
  {big: 'ПОПКОРН', script: 'и ириска', s: 44.5, e: 47.3, top: 330, size: 130},
];
// ---------- удары крупностью на ярких словах ----------
const PUNCH: [number, number][] = [
  [12.86, 13.5], // надоело
  [26.7, 28.1], // настолько вкусный
  [30.38, 32.3], // насыщенный, плотный
  [35.3, 36.4], // расцветаешь
  [44.16, 44.5], // обожаю
  [49.66, 50.4], // обязательно
];
const punchScale = (t: number) =>
  PUNCH.reduce((s, [a, b]) => s * (1 + 0.07 * Math.min(ramp(t, a - 0.05, a + 0.15), 1 - ramp(t, b, b + 0.2))), 1);

// ---------- субтитры по центру ----------
const shadow = '0 2px 16px rgba(0,0,0,0.6), 0 1px 4px rgba(0,0,0,0.5)';
const Captions: React.FC<{t: number}> = ({t}) => {
  const i = PAGES.findIndex((p, k) => t >= p.s - 0.05 && t < Math.min((PAGES[k + 1]?.s ?? p.e + 0.6) - 0.05, p.e + 0.8));
  if (i < 0) return null;
  const page = PAGES[i];
  const k = ramp(t, page.s - 0.05, page.s + 0.08);
  return (
    <div
      style={{
        position: 'absolute', top: 1170, width: W, textAlign: 'center',
        fontFamily: F.body, fontWeight: 400, fontSize: 50, lineHeight: 1.04, letterSpacing: '-0.045em',
        color: C.white, textShadow: shadow, whiteSpace: 'nowrap', opacity: k, transform: `translateY(${(1 - k) * 8}px)`,
      }}
    >
      {page.lines.map((line, li) => (
        <div key={li}>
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

// ---------- звёзды-вспышки ----------
const burstPoints = (rays: number, inner: number) => {
  const pts: string[] = [];
  for (let k = 0; k < rays * 2; k++) {
    const r = k % 2 === 0 ? (k % 4 === 0 ? 50 : 40) : inner;
    const a = (Math.PI * k) / rays - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
};
const Burst: React.FC<{t: number; at: number; x: number; y: number; size: number; color: string; spin: number; rays?: number; inner?: number}> = ({
  t, at, x, y, size, color, spin, rays = 12, inner = 9,
}) => {
  if (t < at) return null;
  const p = pop(t, at, 0.4);
  const breathe = 1 + 0.08 * Math.sin((t - at) * 5);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{position: 'absolute', left: x - size / 2, top: y - size / 2, transform: `scale(${p * breathe}) rotate(${(t - at) * spin}deg)`, filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.22))'}}
    >
      <polygon points={burstPoints(rays, inner)} fill={color} />
    </svg>
  );
};

// ---------- хук: заголовок ----------
const redOutline =
  [...Array(16)].map((_, k) => {
    const a = (Math.PI * 2 * k) / 16;
    return `${(Math.cos(a) * 4).toFixed(1)}px ${(Math.sin(a) * 4).toFixed(1)}px 0 ${C.red}`;
  }).join(', ') + ', 0 4px 14px rgba(0,0,0,0.3)';

const Hook: React.FC<{t: number}> = ({t}) => {
  if (t >= HOOK_END + 0.25) return null;
  const o = 1 - ramp(t, HOOK_END, HOOK_END + 0.25);
  const line = (txt: string, at: number) =>
    txt.split('').map((ch, i) => {
      const p = ramp(t, at + i * 0.03, at + i * 0.03 + 0.36);
      return (
        <span key={i} style={{display: 'inline-block', transform: `translateY(${(1 - p) * 90}px)`, opacity: p, filter: `blur(${(1 - p) * 10}px)`}}>
          {ch}
        </span>
      );
    });
  const sub = ramp(t, 0.9, 1.3);
  return (
    <div style={{position: 'absolute', inset: 0, opacity: o}}>
      <div style={{position: 'absolute', top: 300, width: W, textAlign: 'center'}}>
        <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: 150, lineHeight: 0.88, color: C.white, letterSpacing: '-0.01em', textShadow: '0 6px 30px rgba(0,0,0,0.3)'}}>
          <div>{line('КОФЕ', 0.1)}</div>
          <div style={{fontSize: 118}}>{line('ЕКАТЕРИНБУРГА', 0.3)}</div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 90, top: 215, opacity: sub, transform: `translateX(${(1 - sub) * -20}px) rotate(-6deg)`}}>
        <div style={{fontFamily: F.script, fontSize: 84, color: C.white, lineHeight: 1, textShadow: redOutline}}>самый вкусный</div>
      </div>
      <Burst t={t} at={0.25} x={930} y={270} size={190} color={C.green} spin={60} />
      <Burst t={t} at={0.5} x={130} y={660} size={130} color={C.red} spin={-80} rays={10} inner={10} />
      <Burst t={t} at={1.0} x={640} y={238} size={86} color={C.orange} spin={90} rays={8} inner={11} />
      <Burst t={t} at={1.25} x={250} y={250} size={60} color={C.green} spin={110} rays={10} inner={10} />
      <Burst t={t} at={1.45} x={960} y={620} size={64} color={C.orange} spin={-100} rays={8} inner={11} />
    </div>
  );
};

// ---------- надпись: крупное слово + слово прописью с красной обводкой ----------
const TagView: React.FC<{t: number; g: Tag}> = ({t, g}) => {
  if (t < g.s || t >= g.e) return null;
  const p = pop(t, g.s, 0.42);
  const q = ramp(t, g.s + 0.2, g.s + 0.55);
  const o = 1 - ramp(t, g.e - 0.2, g.e);
  const big = (
    <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: g.size, lineHeight: 0.9, color: C.white, textShadow: '0 6px 30px rgba(0,0,0,0.35)', transform: `translateY(${(1 - p) * 80}px) scale(${0.85 + 0.15 * p})`, filter: `blur(${(1 - Math.min(p, 1)) * 8}px)`}}>
      {g.big}
    </div>
  );
  const sc = (
    <div style={{fontFamily: F.script, fontSize: 86, lineHeight: 1.1, color: C.white, textShadow: redOutline, opacity: q, transform: `rotate(-5deg) translateY(${(1 - q) * 20}px)`}}>
      {g.script}
    </div>
  );
  return (
    <div style={{position: 'absolute', top: g.top, width: W, textAlign: 'center', opacity: Math.min(1, p * 1.5) * o}}>
      {g.scriptFirst ? sc : big}
      {g.scriptFirst ? big : sc}
      <Burst t={t} at={g.s + 0.25} x={920} y={-10} size={120} color={C.green} spin={60} />
      <Burst t={t} at={g.s + 0.4} x={150} y={g.size + 60} size={90} color={C.orange} spin={-80} rays={10} inner={10} />
    </div>
  );
};

// ---------- верхняя строка и финальная надпись ----------
const TopBar: React.FC<{t: number}> = ({t}) => {
  const p = ramp(t, HOOK_END, HOOK_END + 0.4) * (1 - ramp(t, SAVE_AT - 0.2, SAVE_AT));
  const st: React.CSSProperties = {fontFamily: F.body, fontSize: 24, letterSpacing: '-0.04em', color: C.white, textShadow: '0 1px 8px rgba(0,0,0,0.45)'};
  return (
    <div style={{position: 'absolute', top: SAFE.top + 14, left: SAFE.left + 24, right: W - SAFE.right + 24, display: 'flex', justifyContent: 'space-between', opacity: p}}>
      <span style={st}>кофе в Екатеринбурге</span>
      <span style={st}>Энтимати · Скворешник</span>
    </div>
  );
};
const SaveTitle: React.FC<{t: number}> = ({t}) => {
  if (t < SAVE_AT) return null;
  const l1 = ramp(t, SAVE_AT, SAVE_AT + 0.4);
  const l2 = ramp(t, SAVE_AT + 0.25, SAVE_AT + 0.65);
  const st = (p: number): React.CSSProperties => ({transform: `translateY(${(1 - p) * 50}px)`, opacity: p, filter: `blur(${(1 - p) * 8}px)`});
  return (
    <div style={{position: 'absolute', top: 290, width: W, textAlign: 'center', fontFamily: F.caps, fontWeight: 600, fontSize: 118, lineHeight: 0.92, color: C.white, textShadow: '0 6px 30px rgba(0,0,0,0.35)'}}>
      <div style={st(l1)}>СОХРАНИТЕ,</div>
      <div style={st(l2)}>
        <span style={{fontFamily: F.script, fontWeight: 400, fontSize: 104, textShadow: redOutline, marginRight: 16}}>чтобы</span>НЕ ПОТЕРЯТЬ
      </div>
      <Burst t={t} at={SAVE_AT + 0.5} x={930} y={-10} size={130} color={C.green} spin={60} />
      <Burst t={t} at={SAVE_AT + 0.7} x={140} y={250} size={100} color={C.red} spin={-80} rays={10} inner={10} />
    </div>
  );
};

export const ReelPragmaStyle: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const t = frame / FPS;

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${punchScale(t)})`, transformOrigin: '50% 38%'}}>
        <OffthreadVideo src={staticFile('source.mp4')} muted style={{width: W, height: H}} />
      </AbsoluteFill>
      <Hook t={t} />
      {TAGS.map((g, i) => (
        <TagView key={i} t={t} g={g} />
      ))}
      <Captions t={t} />
      <TopBar t={t} />
      <SaveTitle t={t} />

      {/* голос — оригинал */}
      <Audio src={staticFile('voice.wav')} />
      {/* печать из набора заказчика: заголовок, каждая надпись, финальная надпись */}
      <Sequence from={3} durationInFrames={27}>
        <Audio src={staticFile('sfx/user_set/typing_title.wav')} volume={0.45} />
      </Sequence>
      {TAGS.map((g, i) => (
        <Sequence key={i} from={Math.round(g.s * FPS)} durationInFrames={19}>
          <Audio src={staticFile(`sfx/user_set/typing_${'abc'[i % 3]}.wav`)} volume={0.4} />
        </Sequence>
      ))}
      <Sequence from={Math.round(SAVE_AT * FPS)} durationInFrames={19}>
        <Audio src={staticFile('sfx/user_set/typing_b.wav')} volume={0.4} />
      </Sequence>
    </AbsoluteFill>
  );
};
