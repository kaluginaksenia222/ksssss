import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  Easing,
  Img,
  OffthreadVideo,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import {C, F, fontsLoaded} from './fonts';

// Распаковка Pragma в стиле «Говорящая голова с приёмами» (как рилс про бургунди).
// По просьбе заказчика: ничего не вырезаем (без масок героини) и без круга. Стиль заголовка и подписей — как в стиле.
// Речи в исходнике нет — субтитры пишем сами: что за предмет и его артикул. Стоят ПО ЦЕНТРУ кадра (просьба заказчика).
// Звук (v4, просьба заказчика): только печать — живые отрывки «катаката» из её набора звуков
// (library/sfx/user_set/typing_*.wav, целыми кусками, не по одному щелчку): на заголовок и на появление каждой подписи.
// Склейки исходника: 2.27 (коробки), 3.8 (бокалы), 5.4 (маслёнка), 7.3 (она с крышкой), 8.87 (банка), 11.8 (форма), 14.4 (банки).

const FPS = 30;
const W = 1080;
const H = 1920;
const SAFE = {left: 50, right: 1035, top: 225, bottom: 1552};

const T = {
  hook: [0, 2.27],
  table: [2.27, 3.8], // все предметы на столе
  glasses: [3.8, 5.9],
  butter: [5.9, 7.47],
  lid: [7.47, 9.07], // она поднимает крышку маслёнки
  jar: [9.07, 15.13],
  jars: [15.13, 16.53],
  form: [16.53, 17.9],
  final: [17.9, 19.07], // все предметы, без подписи
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const io = Easing.bezier(0.65, 0, 0.35, 1);
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number, e = io) => interpolate(t, [a, b], [0, 1], {...clamp, easing: e});
const inside = (t: number, [a, b]: number[]) => t >= a && t < b;
const pop = (t: number, at: number, d = 0.34) =>
  interpolate(t, [at, at + d], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.7))});

// ---------- субтитры по центру: 2 строки, слова проявляются по очереди ----------
type Page = {s: number; e: number; lines: string[]};
const PAGES: Page[] = [
  {s: 3.85, e: 5.86, lines: ['бокалы Pragma', 'арт. 5743997020']},
  {s: 5.95, e: 9.02, lines: ['маслёнка Pragma', 'арт. 5803175456']},
  {s: 9.12, e: 15.08, lines: ['стеклянная банка', 'арт. 5743882667']},
  {s: 15.18, e: 16.49, lines: ['набор банок', 'арт. 5743882667']},
  {s: 16.58, e: 17.86, lines: ['форма для запекания', 'арт. 5743816294']},
  {s: 17.95, e: 19.07, lines: ['сохраните', 'чтобы не потерять']}, // финал — просьба заказчика
];
const Captions: React.FC<{t: number; size?: number}> = ({t, size = 46}) => {
  const page = PAGES.find((p) => t >= p.s && t < p.e);
  if (!page) return null;
  const words = page.lines.map((l) => l.split(' '));
  const total = words.flat().length;
  let n = 0;
  return (
    <div
      style={{
        fontFamily: F.body, fontWeight: 400, fontSize: size, lineHeight: 1.05, letterSpacing: '-0.045em',
        color: C.white, textAlign: 'center', whiteSpace: 'nowrap',
        textShadow: '0 2px 16px rgba(0,0,0,0.55), 0 1px 4px rgba(0,0,0,0.4)',
      }}
    >
      {words.map((line, i) => (
        <div key={i}>
          {line.map((w, j) => {
            const at = page.s + (n++ / total) * Math.min(0.7, (page.e - page.s) * 0.4);
            return (
              <span key={j} style={{opacity: t >= at ? 1 : 0.42}}>
                {w}
                {j < line.length - 1 ? ' ' : ''}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};
const CenterCaptions: React.FC<{t: number; y?: number; size?: number}> = ({t, y = 905, size}) => (
  <div style={{position: 'absolute', top: y, width: W}}>
    <Captions t={t} size={size} />
  </div>
);

// ---------- раскладка кадра ----------
type Layout = {scale: number; tx: number; ty: number; round: number; bg: string};
const layout = (t: number): Layout => {
  let scale = 1, tx = 0, ty = 0, round = 0, bg = C.ink;
  // бокалы: удар крупностью
  if (inside(t, T.glasses)) scale *= 1 + 0.08 * ramp(t, 4.67, 4.87, out);
  // маслёнка: лёгкий удар крупностью (без круга — просьба заказчика)
  if (inside(t, T.butter)) scale *= 1 + 0.07 * ramp(t, 6.7, 6.9, out);
  if (inside(t, T.lid)) scale *= 1 + 0.08 * ramp(t, 7.47, 7.67, out);
  // банка: удар крупностью на середине
  if (inside(t, T.jar)) scale *= 1 + 0.1 * ramp(t, 12.0, 12.2, out);
  return {scale, tx, ty, round, bg};
};

// ---------- фото товара с Маркета ----------
const Card: React.FC<{src: string; t: number; at: number; x: number; y: number; w: number; rot: number; outAt?: number}> = ({src, t, at, x, y, w, rot, outAt = 999}) => {
  if (t < at || t >= outAt) return null;
  const p = pop(t, at, 0.4);
  return (
    <div
      style={{
        position: 'absolute', left: x, top: y, width: w, height: w * (860 / 880),
        background: C.white, padding: 10, borderRadius: 18, boxSizing: 'border-box',
        transform: `translateY(${(1 - p) * 120}px) rotate(${rot + (1 - p) * rot * 2}deg) scale(${0.85 + 0.15 * p})`,
        opacity: Math.min(1, p * 1.5), filter: `blur(${(1 - Math.min(p, 1)) * 8}px)`,
        boxShadow: '0 24px 60px rgba(0,0,0,0.32)',
      }}
    >
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: 10}} />
    </div>
  );
};

// ---------- хук: огромный заголовок над головой (без вырезки — просьба заказчика) ----------
const HookTitle: React.FC<{t: number}> = ({t}) => {
  const line = (txt: string, at: number) =>
    txt.split('').map((ch, i) => {
      const p = ramp(t, at + i * 0.03, at + i * 0.03 + 0.36, out);
      return (
        <span key={i} style={{display: 'inline-block', transform: `translateY(${(1 - p) * 90}px)`, opacity: p, filter: `blur(${(1 - p) * 10}px)`}}>
          {ch}
        </span>
      );
    });
  return (
    <div style={{position: 'absolute', top: 330, width: W, textAlign: 'center'}}>
      <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: 150, lineHeight: 0.88, color: C.white, letterSpacing: '-0.01em', textShadow: '0 6px 30px rgba(0,0,0,0.3)'}}>
        <div>{line('РАСПАКОВКА', 0.1)}</div>
        <div>{line('PRAGMA', 0.42)}</div>
      </div>
    </div>
  );
};
// красная обводка слова «новогодняя» (просьба заказчика)
const redOutline =
  [...Array(16)].map((_, k) => {
    const a = (Math.PI * 2 * k) / 16;
    return `${(Math.cos(a) * 4).toFixed(1)}px ${(Math.sin(a) * 4).toFixed(1)}px 0 ${C.red}`;
  }).join(', ') + ', 0 4px 14px rgba(0,0,0,0.3)';
const HookSub: React.FC<{t: number}> = ({t}) => {
  const p = ramp(t, 0.9, 1.3, out);
  return (
    <div style={{position: 'absolute', left: 110, top: 245, opacity: p, transform: `translateX(${(1 - p) * -20}px) rotate(-6deg)`}}>
      <div style={{fontFamily: F.script, fontSize: 84, color: C.white, lineHeight: 1, textShadow: redOutline}}>новогодняя</div>
    </div>
  );
};


// ---------- яркие «дофаминовые» стикеры-вспышки у заголовка: выскакивают и всё время крутятся ----------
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
  t, at, x, y, size, color, spin, rays = 12, inner = 7,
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
const HookBursts: React.FC<{t: number}> = ({t}) => (
  <>
    <Burst t={t} at={0.25} x={930} y={300} size={190} color={C.green} spin={60} inner={9} />
    <Burst t={t} at={0.5} x={165} y={545} size={150} color={C.red} spin={-80} rays={10} inner={10} />
    <Burst t={t} at={1.0} x={640} y={268} size={86} color={C.orange} spin={90} rays={8} inner={11} />
    <Burst t={t} at={1.25} x={985} y={720} size={72} color={C.green} spin={110} rays={10} inner={10} />
    <Burst t={t} at={1.45} x={90} y={700} size={64} color={C.orange} spin={-100} rays={8} inner={11} />
  </>
);

// ---------- верхняя строка ----------
const TopBar: React.FC<{t: number; dark: boolean}> = ({t, dark}) => {
  const p = ramp(t, 2.3, 2.7, out);
  const color = dark ? C.ink : C.white;
  const st: React.CSSProperties = {fontFamily: F.body, fontSize: 24, letterSpacing: '-0.04em', color, textShadow: dark ? 'none' : '0 1px 8px rgba(0,0,0,0.45)'};
  return (
    <div style={{position: 'absolute', top: SAFE.top + 14, left: SAFE.left + 24, right: W - SAFE.right + 24, display: 'flex', justifyContent: 'space-between', opacity: p}}>
      <span style={st}>сохраняй подборку</span>
      <span style={st}>Pragma · новогодняя коллекция</span>
    </div>
  );
};

export const Reel: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);

  const frame = useCurrentFrame();
  const t = frame / FPS;
  const L = layout(t);
  const hook = inside(t, T.hook);

  return (
    <AbsoluteFill style={{background: L.bg, overflow: 'hidden'}}>
      {(
        <AbsoluteFill
          style={{
            transform: `translate(${L.tx}px, ${L.ty}px) scale(${L.scale})`,
            transformOrigin: '50% 50%',
            borderRadius: L.round,
            overflow: 'hidden',
          }}
        >
          <OffthreadVideo src={staticFile('source_hq.mp4')} muted style={{width: W, height: H}} />
          {hook && <HookTitle t={t} />}
          {hook && <HookSub t={t} />}
          {hook && <HookBursts t={t} />}
        </AbsoluteFill>
      )}

      {/* фото товаров с Маркета */}
      <Card src="m_glasses.jpg" t={t} at={4.05} x={80} y={340} w={330} rot={-6} outAt={T.glasses[1]} />
      <Card src="m_butter.jpg" t={t} at={6.2} x={680} y={340} w={300} rot={7} outAt={T.butter[1]} />
      <Card src="m_jar.jpg" t={t} at={9.4} x={660} y={340} w={330} rot={6} outAt={T.jar[1]} />
      <Card src="m_form.jpg" t={t} at={16.8} x={660} y={340} w={330} rot={6} outAt={T.form[1]} />
      <Card src="m_jars.jpg" t={t} at={15.4} x={80} y={340} w={330} rot={-6} outAt={T.jars[1]} />


      {/* субтитры по центру картинки; в круге — под кругом */}
      <CenterCaptions t={t} />

      <TopBar t={t} dark={L.bg === C.cream} />
      {/* печать: заголовок и каждая подпись — свой отрывок, чтобы не повторялось */}
      <Sequence from={3} durationInFrames={27}>
        <Audio src={staticFile('sfx/user_set/typing_title.wav')} volume={0.9} />
      </Sequence>
      {PAGES.map((pg, i) => (
        <Sequence key={i} from={Math.round(pg.s * FPS)} durationInFrames={19}>
          <Audio src={staticFile(`sfx/user_set/typing_${'abc'[i % 3]}.wav`)} volume={0.85} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
