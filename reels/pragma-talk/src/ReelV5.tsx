// v5: как v4 + вставка «наливаю лимонад в бокал» (просьба менеджера) на «вы просто посмотрите на эту красивую акцентную».
// v4: исходник с GitHub (тег 13) — вставки с коробками уже не зеркальные. Монтаж тот же.
// v3: тот же монтаж, исходник — файл с GitHub (тег 12), сжат намного слабее копии из чата.
// v2: правильный исходник заказчика (те же слова, другие вставки в начале). Монтаж — как v1.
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
import {PAGES} from './transcript';

// Разговорная распаковка Pragma. Речь целиком, ничего не вырезано (просьба заказчика).
// Оформление — как в утверждённом ролике pragma-tricks: заголовок «дофаминовая / РАСПАКОВКА PRAGMA»
// с крутящимися звёздами, субтитры по центру, у каждого предмета — фото с Маркета, название и артикул,
// звук печати из набора заказчика на заголовке и подписях. Без вырезки и без кругов. Музыки нет.

const FPS = 30;
const W = 1080;
const H = 1920;
const SAFE = {left: 50, right: 1035, top: 225, bottom: 1552};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number, e = out) => interpolate(t, [a, b], [0, 1], {...clamp, easing: e});
const pop = (t: number, at: number, d = 0.36) =>
  interpolate(t, [at, at + d], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.7))});

const HOOK_END = 3.9; // первая склейка нового исходника (3,97 с)
const SAVE_AT = 81.6;
const POUR: [number, number] = [18.85, 21.05]; // вставка из src_in/lemonade/pour.mov (с 8,6 с записи)
const POUR_FROM = 0.6; // public/pour.mp4 начинается с 8,0 с записи // «сохраните, чтобы не потерять» — на последней фразе

// ---------- предметы: когда звучит название ----------
type Item = {name: string; art: string; img: string; s: number; e: number; side: 'left' | 'right'};
const ITEMS: Item[] = [
  {name: 'бокалы Pragma', art: '5743997020', img: 'm_glasses.jpg', s: 17.96, e: 22.2, side: 'right'},
  {name: 'стеклянная банка', art: '5743882667', img: 'm_jar.jpg', s: 23.22, e: 34.1, side: 'left'},
  {name: 'маслёнка Pragma', art: '5803175456', img: 'm_butter.jpg', s: 44.54, e: 56.2, side: 'right'},
  {name: 'форма для запекания', art: '5743816294', img: 'm_form.jpg', s: 57.52, e: 65.6, side: 'left'},
  {name: 'набор банок', art: '5743882667', img: 'm_jars.jpg', s: 67.12, e: 73.3, side: 'right'},
];

// ---------- удары крупностью на ярких словах ----------
const PUNCH: [number, number][] = [
  [1.2, 2.4], // невероятно
  [19.18, 21.96], // посмотрите
  [33.52, 34.1], // сделаете
  [44.54, 45.2], // это оно
  [63.6, 64.72], // девки
  [71.68, 73.3], // наконец-то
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
          <div>{line('РАСПАКОВКА', 0.1)}</div>
          <div>{line('PRAGMA', 0.42)}</div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 110, top: 225, opacity: sub, transform: `translateX(${(1 - sub) * -20}px) rotate(-6deg)`}}>
        <div style={{fontFamily: F.script, fontSize: 84, color: C.white, lineHeight: 1, textShadow: redOutline}}>дофаминовая</div>
      </div>
      <Burst t={t} at={0.25} x={930} y={270} size={190} color={C.green} spin={60} />
      <Burst t={t} at={0.5} x={165} y={515} size={150} color={C.red} spin={-80} rays={10} inner={10} />
      <Burst t={t} at={1.0} x={640} y={238} size={86} color={C.orange} spin={90} rays={8} inner={11} />
      <Burst t={t} at={1.25} x={985} y={690} size={72} color={C.green} spin={110} rays={10} inner={10} />
      <Burst t={t} at={1.45} x={90} y={670} size={64} color={C.orange} spin={-100} rays={8} inner={11} />
    </div>
  );
};

// ---------- предмет: фото с Маркета + название и артикул ----------
const ItemCard: React.FC<{t: number; it: Item}> = ({t, it}) => {
  if (t < it.s || t >= it.e) return null;
  const p = pop(t, it.s, 0.42);
  const o = 1 - ramp(t, it.e - 0.2, it.e);
  const w = 260;
  const left = it.side === 'left' ? 80 : W - 80 - w;
  const rot = it.side === 'left' ? -5 : 5;
  return (
    <div style={{position: 'absolute', left, top: 330, width: w, opacity: Math.min(1, p * 1.5) * o}}>
      <div
        style={{
          width: w, height: w * (860 / 880), background: C.white, padding: 9, borderRadius: 18, boxSizing: 'border-box',
          transform: `translateY(${(1 - p) * 110}px) rotate(${rot + (1 - p) * rot * 2}deg) scale(${0.85 + 0.15 * p})`,
          filter: `blur(${(1 - Math.min(p, 1)) * 8}px)`, boxShadow: '0 22px 56px rgba(0,0,0,0.32)',
        }}
      >
        <Img src={staticFile(it.img)} style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: 10}} />
      </div>
      <div style={{position: 'absolute', top: w * (860 / 880) + 18, ...(it.side === 'left' ? {left: 0} : {right: 0}), textAlign: it.side === 'left' ? 'left' : 'right', color: C.white, textShadow: shadow, fontFamily: F.body, letterSpacing: '-0.03em', whiteSpace: 'nowrap'}}>
        <div style={{fontSize: 38, lineHeight: '46px'}}>{it.name}</div>
        <div style={{fontSize: 32, lineHeight: '40px'}}>арт. {it.art}</div>
      </div>
    </div>
  );
};

// ---------- верхняя строка и финальная надпись ----------
const TopBar: React.FC<{t: number}> = ({t}) => {
  const p = ramp(t, HOOK_END, HOOK_END + 0.4) * (1 - ramp(t, SAVE_AT - 0.2, SAVE_AT));
  const st: React.CSSProperties = {fontFamily: F.body, fontSize: 24, letterSpacing: '-0.04em', color: C.white, textShadow: '0 1px 8px rgba(0,0,0,0.45)'};
  return (
    <div style={{position: 'absolute', top: SAFE.top + 14, left: SAFE.left + 24, right: W - SAFE.right + 24, display: 'flex', justifyContent: 'space-between', opacity: p}}>
      <span style={st}>сохраняй подборку</span>
      <span style={st}>Pragma · новогодняя коллекция</span>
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

export const ReelV5: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const t = frame / FPS;

  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${punchScale(t)})`, transformOrigin: '50% 38%'}}>
        <OffthreadVideo src={staticFile('source_v4.mp4')} muted style={{width: W, height: H}} />
      </AbsoluteFill>
      <Sequence from={Math.round(POUR[0] * FPS)} durationInFrames={Math.round((POUR[1] - POUR[0]) * FPS)}>
        <OffthreadVideo src={staticFile('pour.mp4')} muted startFrom={Math.round(POUR_FROM * FPS)} style={{width: W, height: H, objectFit: 'cover'}} />
      </Sequence>
      <Hook t={t} />
      {ITEMS.map((it, i) => (
        <ItemCard key={i} t={t} it={it} />
      ))}
      <Captions t={t} />
      <TopBar t={t} />
      <SaveTitle t={t} />

      {/* голос — оригинал */}
      <Audio src={staticFile('voice_v4.wav')} />
      {/* печать из набора заказчика: заголовок, каждая подпись предмета, финальная надпись */}
      <Sequence from={3} durationInFrames={27}>
        <Audio src={staticFile('sfx/user_set/typing_title.wav')} volume={0.45} />
      </Sequence>
      {ITEMS.map((it, i) => (
        <Sequence key={i} from={Math.round(it.s * FPS)} durationInFrames={19}>
          <Audio src={staticFile(`sfx/user_set/typing_${'abc'[i % 3]}.wav`)} volume={0.4} />
        </Sequence>
      ))}
      <Sequence from={Math.round(SAVE_AT * FPS)} durationInFrames={19}>
        <Audio src={staticFile('sfx/user_set/typing_b.wav')} volume={0.4} />
      </Sequence>
    </AbsoluteFill>
  );
};
