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

// «Дофаминовая распаковка бренда Pragma»: заголовок и подписи печатаются, как на печатной машинке,
// под каждый символ — щелчок клавиши (library/sfx/key_type_1..5.wav, из набора заказчика). Музыки нет.
// Всё оформление — в безопасной зоне (library/design/reels-safe-zone.png): x 50–1035, y 225–1552.

const FPS = 30;
const W = 1080;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number, e = out) => interpolate(t, [a, b], [0, 1], {...clamp, easing: e});
const pop = (t: number, at: number, d = 0.35) =>
  interpolate(t, [at, at + d], [0, 1], {...clamp, easing: Easing.out(Easing.back(2))});

// ---------- раскладка печати: когда появляется каждый символ ----------
type Typed = {lines: string[]; start: number; cps: number};
// время появления символа: строки печатаются подряд, на переносе строки — короткая пауза
const charTimes = ({lines, start, cps}: Typed) => {
  const res: {line: number; i: number; at: number; ch: string}[] = [];
  let t = start;
  lines.forEach((l, li) => {
    [...l].forEach((ch, i) => {
      res.push({line: li, i, at: t, ch});
      t += 1 / cps;
    });
    t += 0.12;
  });
  return res;
};

// ---------- сценарий (секунды; склейки исходника: 2.27, 3.8, 5.4, 7.3, 8.87, 11.8, 14.4) ----------
const TITLE: Typed & {end: number} = {lines: ['дофаминовая', 'распаковка', 'бренда Pragma'], start: 0.25, cps: 17, end: 3.62};

type Item = Typed & {end: number};
const item = (name: string, art: string, start: number, end: number, cps = 22): Item => ({
  lines: [name, `арт. ${art}`],
  start,
  end,
  cps,
});
const ITEMS: Item[] = [
  item('Бокалы Pragma 27', '5743997020', 3.92, 5.32, 30),
  item('Маслёнка Pragma 27', '5803175456', 5.52, 8.8),
  item('Стеклянная банка', '5743882667', 8.99, 11.72),
  item('Форма для запекания', '5743816294', 11.92, 14.32),
  item('Набор банок', '5743882667', 14.52, 16.57),
];

// ---------- звезда-вспышка, как на референсе ----------
const Star: React.FC<{x: number; y: number; size: number; color: string; t: number; at: number; spin?: number; out?: number}> = ({
  x, y, size, color, t, at, spin = 40, out: outAt = 99,
}) => {
  if (t < at) return null;
  const p = pop(t, at, 0.4);
  const o = 1 - ramp(t, outAt, outAt + 0.2);
  const tw = 1 + 0.12 * Math.sin((t - at) * 7); // мерцание
  const pts: string[] = [];
  const n = 8;
  for (let k = 0; k < n * 2; k++) {
    const r = k % 2 === 0 ? 50 : 13 + (k % 4 === 1 ? 0 : 4);
    const len = k % 4 === 0 ? r : k % 2 === 0 ? r * 0.72 : r; // лучи разной длины
    const a = (Math.PI * k) / n - Math.PI / 2;
    pts.push(`${50 + len * Math.cos(a)},${50 + len * Math.sin(a)}`);
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        position: 'absolute', left: x - size / 2, top: y - size / 2, opacity: o,
        transform: `scale(${p * tw}) rotate(${(t - at) * spin + (1 - p) * -90}deg)`,
        filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.18))',
      }}
    >
      <polygon points={pts.join(' ')} fill={color} />
    </svg>
  );
};

// обводка текста: белые буквы с цветным контуром — читаются и на белой стене, и на ёлке
const outline = (c: string, w: number) =>
  [...Array(16)].map((_, k) => {
    const a = (Math.PI * 2 * k) / 16;
    return `${(Math.cos(a) * w).toFixed(1)}px ${(Math.sin(a) * w).toFixed(1)}px 0 ${c}`;
  }).join(', ') + `, 0 ${w + 6}px 18px rgba(0,0,0,0.22)`;

const Caret: React.FC<{t: number; color: string; h: number}> = ({t, color, h}) => (
  <span style={{display: 'inline-block', width: Math.max(4, h * 0.07), height: h * 0.82, marginLeft: 6, verticalAlign: '-0.08em', background: color, opacity: Math.floor(t * 3) % 2 === 0 ? 1 : 0}} />
);

// ---------- заголовок ----------
const Title: React.FC<{t: number}> = ({t}) => {
  if (t > TITLE.end + 0.25) return null;
  const chars = charTimes(TITLE);
  const last = chars[chars.length - 1].at;
  const o = 1 - ramp(t, TITLE.end, TITLE.end + 0.22);
  const typing = t < last + 0.6;
  return (
    <div style={{position: 'absolute', top: 248, width: W, textAlign: 'center', opacity: o, transform: `translateY(${-30 * (1 - o)}px)`, filter: `blur(${(1 - o) * 6}px)`}}>
      {TITLE.lines.map((l, li) => {
        const shown = chars.filter((c) => c.line === li && c.at <= t);
        const isPragma = li === 2;
        const lastLine = chars.filter((c) => c.at <= t).pop()?.line ?? 0;
        return (
          <div key={li} style={{fontFamily: F.round, fontWeight: 700, fontSize: 74, lineHeight: 1.08, color: C.white, letterSpacing: '-0.01em', height: 80, whiteSpace: 'pre'}}>
            {shown.map((c, k) => {
              const isWord = isPragma && c.i >= 7;
              const p = ramp(t, c.at, c.at + 0.08);
              return (
                <span key={k} style={{textShadow: outline(isWord ? C.green : C.red, 5), display: 'inline-block', transform: `translateY(${(1 - p) * 6}px)`, opacity: 0.4 + 0.6 * p}}>
                  {c.ch === ' ' ? '\u00A0' : c.ch}
                </span>
              );
            })}
            {typing && lastLine === li && <Caret t={t} color={C.red} h={74} />}
          </div>
        );
      })}
    </div>
  );
};

// ---------- подпись предмета: название и артикул ----------
const Label: React.FC<{t: number; it: Item}> = ({t, it}) => {
  if (t < it.start || t > it.end + 0.2) return null;
  const chars = charTimes(it);
  const last = chars[chars.length - 1].at;
  const o = 1 - ramp(t, it.end, it.end + 0.18);
  const lastLine = chars.filter((c) => c.at <= t).pop()?.line ?? 0;
  return (
    <div style={{position: 'absolute', left: 74, top: 282, opacity: o, filter: `blur(${(1 - o) * 5}px)`}}>
      {it.lines.map((l, li) => {
        const shown = chars.filter((c) => c.line === li && c.at <= t).map((c) => c.ch).join('');
        const isArt = li === 1;
        return (
          <div
            key={li}
            style={{
              fontFamily: isArt ? F.type : F.round,
              fontWeight: isArt ? 400 : 700,
              fontSize: isArt ? 38 : 50,
              lineHeight: isArt ? '56px' : '64px',
              color: isArt ? C.white : C.white,
              textShadow: outline(isArt ? C.greenDeep : C.red, isArt ? 4 : 4.5),
              whiteSpace: 'pre',
              letterSpacing: isArt ? '0.02em' : '-0.01em',
            }}
          >
            {shown}
            {t < last + 0.7 && lastLine === li && <Caret t={t} color={isArt ? C.greenDeep : C.red} h={isArt ? 38 : 50} />}
          </div>
        );
      })}
    </div>
  );
};

// звёзды: у заголовка и у каждой подписи (появляются, когда допечатано)
const Stars: React.FC<{t: number}> = ({t}) => {
  const titleDone = charTimes(TITLE).pop()!.at;
  return (
    <>
      <Star t={t} at={0.25} x={150} y={300} size={96} color={C.green} out={TITLE.end} />
      <Star t={t} at={titleDone + 0.05} x={930} y={500} size={120} color={C.red} spin={-35} out={TITLE.end} />
      <Star t={t} at={1.1} x={905} y={262} size={62} color={C.red} spin={60} out={TITLE.end} />
      <Star t={t} at={1.7} x={128} y={470} size={58} color={C.red} spin={-50} out={TITLE.end} />
      {ITEMS.map((it, i) => {
        const done = charTimes(it).pop()!.at;
        return (
          <React.Fragment key={i}>
            <Star t={t} at={done + 0.05} x={i % 2 ? 640 : 610} y={400} size={74} color={i % 2 ? C.green : C.red} spin={i % 2 ? 45 : -45} out={it.end} />
            <Star t={t} at={it.start + 0.1} x={96} y={250} size={40} color={i % 2 ? C.red : C.green} spin={70} out={it.end} />
          </React.Fragment>
        );
      })}
    </>
  );
};

// ---------- звук: щелчок на каждый символ (пробелы — тише) ----------
const KEYS = [1, 2, 3, 4, 5];
const typingSfx = (): {at: number; key: number; v: number}[] => {
  const all = [TITLE, ...ITEMS].flatMap((tp) => charTimes(tp));
  return all.map((c, i) => ({at: c.at, key: KEYS[(i * 7 + c.i) % KEYS.length], v: c.ch === ' ' ? 0.18 : 0.34 + ((i * 13) % 5) * 0.025}));
};
const POPS: number[] = [charTimes(TITLE).pop()!.at + 0.05, ...ITEMS.map((it) => charTimes(it).pop()!.at + 0.05)];

export const ReelV1: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const t = frame / FPS;

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <OffthreadVideo src={staticFile('source.mp4')} muted style={{width: W, height: 1920}} />
      <Title t={t} />
      {ITEMS.map((it, i) => (
        <Label key={i} t={t} it={it} />
      ))}
      <Stars t={t} />

      {typingSfx().map((s, i) => (
        <Sequence key={i} from={Math.round(s.at * FPS)} durationInFrames={6}>
          <Audio src={staticFile(`sfx/key_type_${s.key}.wav`)} volume={s.v} />
        </Sequence>
      ))}
      {POPS.map((at, i) => (
        <Sequence key={`p${i}`} from={Math.round(at * FPS)} durationInFrames={10}>
          <Audio src={staticFile('sfx/pop.wav')} volume={0.22} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
