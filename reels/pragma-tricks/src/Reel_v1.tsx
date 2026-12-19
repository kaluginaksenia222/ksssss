import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill,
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
// Звука нет совсем (просьба заказчика).
// Склейки исходника: 2.27 (коробки), 3.8 (бокалы), 5.4 (маслёнка), 7.3 (она с крышкой), 8.87 (банка), 11.8 (форма), 14.4 (банки).

const FPS = 30;
const W = 1080;
const H = 1920;
const SAFE = {left: 50, right: 1035, top: 225, bottom: 1552};

const T = {
  hook: [0, 2.27],
  boxes: [2.27, 3.8],
  glasses: [3.8, 5.4],
  butter: [5.4, 7.3], // круг на красном
  lid: [7.3, 8.87], // она поднимает крышку: удар крупностью (вырезка тут рвётся — лицо закрыто крышкой)
  jar: [8.87, 11.8],
  form: [11.8, 14.4], // отдаление на кремовом
  jars: [14.4, 16.57],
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
  {s: 0.35, e: 2.22, lines: ['распаковываю', 'новогоднюю коллекцию']},
  {s: 2.4, e: 3.76, lines: ['пять предметов', 'артикулы в ролике']},
  {s: 3.85, e: 5.36, lines: ['бокалы Pragma 27', 'арт. 5743997020']},
  {s: 5.45, e: 8.82, lines: ['маслёнка Pragma 27', 'арт. 5803175456']},
  {s: 8.92, e: 11.76, lines: ['стеклянная банка', 'арт. 5743882667']},
  {s: 11.85, e: 14.36, lines: ['форма для запекания', 'арт. 5743816294']},
  {s: 14.45, e: 16.57, lines: ['набор банок', 'арт. 5743882667']},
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
  // коробки на столе: кадр плавно отдаляется на кремовом и резко возвращается на склейке
  if (inside(t, T.boxes)) {
    const p = ramp(t, T.boxes[0], T.boxes[0] + 1.2);
    scale *= 1 - 0.36 * p;
    round = 40 * p;
    bg = C.cream;
  }
  // бокалы: удар крупностью
  if (inside(t, T.glasses)) scale *= 1 + 0.08 * ramp(t, 4.6, 4.8, out);
  // маслёнка: лёгкий удар крупностью (без круга — просьба заказчика)
  if (inside(t, T.butter)) scale *= 1 + 0.07 * ramp(t, 6.3, 6.5, out);
  if (inside(t, T.lid)) scale *= 1 + 0.08 * ramp(t, 7.3, 7.5, out);
  // банка: удар крупностью на середине
  if (inside(t, T.jar)) scale *= 1 + 0.1 * ramp(t, 10.3, 10.5, out);
  // форма: отдаление на кремовом, кадр уходит вниз — сверху место под фото с Маркета
  if (inside(t, T.form)) {
    const p = ramp(t, T.form[0], T.form[0] + 1.0);
    scale *= 1 - 0.4 * p;
    ty += 240 * p;
    round = 40 * p;
    bg = C.cream;
  }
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
const HookSub: React.FC<{t: number}> = ({t}) => {
  const p = ramp(t, 0.9, 1.3, out);
  return (
    <div style={{position: 'absolute', left: 110, top: 245, opacity: p, transform: `translateX(${(1 - p) * -20}px) rotate(-6deg)`}}>
      <div style={{fontFamily: F.script, fontSize: 84, color: C.white, lineHeight: 1, textShadow: '0 2px 12px rgba(0,0,0,0.4)'}}>новогодняя</div>
    </div>
  );
};
// красный кружок с цифрой — «5 предметов», как кружки 1/2/3 в стиле
const Badge: React.FC<{t: number; at: number; x: number; y: number; txt: string; outAt: number}> = ({t, at, x, y, txt, outAt}) => {
  if (t < at || t >= outAt) return null;
  const p = pop(t, at, 0.36);
  return (
    <div
      style={{
        position: 'absolute', left: x - 70, top: y - 70, width: 140, height: 140, borderRadius: 999, background: C.red,
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.white,
        fontFamily: F.script, fontSize: 96, lineHeight: 1, paddingTop: 10, boxSizing: 'border-box',
        transform: `scale(${p}) rotate(${(1 - p) * -30}deg)`, filter: `blur(${(1 - Math.min(p, 1)) * 6}px)`,
        boxShadow: '0 14px 34px rgba(0,0,0,0.3)',
      }}
    >
      {txt}
    </div>
  );
};

// ---------- верхняя строка ----------
const TopBar: React.FC<{t: number; dark: boolean}> = ({t, dark}) => {
  const p = ramp(t, 2.3, 2.7, out);
  const color = dark ? C.ink : C.white;
  const st: React.CSSProperties = {fontFamily: F.body, fontSize: 24, letterSpacing: '-0.04em', color, textShadow: dark ? 'none' : '0 1px 8px rgba(0,0,0,0.45)'};
  return (
    <div style={{position: 'absolute', top: SAFE.top + 14, left: SAFE.left + 24, right: W - SAFE.right + 24, display: 'flex', justifyContent: 'space-between', opacity: p}}>
      <span style={st}>сохраняй подборку</span>
      <span style={st}>Pragma 27 · новогодняя коллекция</span>
    </div>
  );
};

export const ReelV1: React.FC = () => {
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
          <OffthreadVideo src={staticFile('source_v1.mp4')} muted style={{width: W, height: H}} />
          {hook && <HookTitle t={t} />}
          {hook && <HookSub t={t} />}
        </AbsoluteFill>
      )}

      {/* фото товаров с Маркета */}
      <Card src="m_glasses.jpg" t={t} at={4.05} x={80} y={340} w={330} rot={-6} outAt={T.glasses[1]} />
      <Card src="m_butter.jpg" t={t} at={5.75} x={680} y={340} w={300} rot={7} outAt={T.butter[1]} />
      <Card src="m_jar.jpg" t={t} at={9.2} x={660} y={340} w={330} rot={6} outAt={T.jar[1]} />
      <Card src="m_form.jpg" t={t} at={12.2} x={300} y={280} w={480} rot={-3} outAt={T.form[1]} />
      <Card src="m_jars.jpg" t={t} at={14.7} x={80} y={340} w={330} rot={-6} />

      <Badge t={t} at={1.25} x={880} y={1270} txt="5" outAt={T.hook[1]} />

      {/* субтитры по центру картинки; в круге — под кругом */}
      <CenterCaptions t={t} y={inside(t, T.form) ? 1310 : 905} />

      <TopBar t={t} dark={L.bg === C.cream} />
    </AbsoluteFill>
  );
};
