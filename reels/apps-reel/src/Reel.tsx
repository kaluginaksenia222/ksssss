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

// Разговорный рилс «зарубежные подписки с российской карты».
// Стиль заказчика «Говорящая голова с приёмами» (.claude/skills/talking-head-tricks/) + анимации из присланного примера:
// пастельные слова разного размера, рамка камеры REC. Шрифты — её, как в видео Прагмы: Oswald, Inter, Great Vibes.
// Иконки приложений вылетают из ладони на жесте (1,8 с). Инструкция — на белом фоне в айфоне с её записями экрана.
// Время — секунды склеенного ролика (scripts/cut.py, scripts/transcript_cut.json).

const FPS = 30;
const W = 1080;
const H = 1920;
const END = 1570 / FPS;
const SAFE = {left: 50, right: 1035, top: 225, bottom: 1552, notchY: 1095, notchRight: 950};

const T = {
  burst: 1.78, // ладонь раскрыта — иконки вылетают
  iconsOut: 6.0, // «то смотрите это видео до конца»
  rec: [7.45, 10.45], // «я дизайнер, SMM и маркетолог»
  apps2: [10.7, 11.85], // «пользуюсь этими программами»
  punch: [12.74, 13.95], // «жизненно необходимы»
  hack: [15.8, 16.62], // «лайфхаком»
  white: [16.62, 40.45], // инструкция на белом фоне
  white2: [42.9, 99], // конец — её записи экрана (оплата ChatGPT Plus, сайт CODS) вместо крупного лица
  balance: [40.5, 42.9], // «деньги появились на балансе»
  apps3: [45.55, 47.5], // «ChatGPT, CapCut, iCloud»
  save: [47.5, 50.85], // «сохраняйте это видео»
  link: [50.85, END], // «ссылка на сайт в описании»
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const io = Easing.bezier(0.65, 0, 0.35, 1);
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number, e = io) => interpolate(t, [a, b], [0, 1], {...clamp, easing: e});
const inside = (t: number, [a, b]: number[]) => t >= a && t < b;
const pop = (t: number, at: number, d = 0.32) =>
  interpolate(t, [at, at + d], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.7))});
const win = (t: number, a: number, b: number, fade = 0.15) => Math.min(ramp(t, a, a + fade, out), 1 - ramp(t, b - fade, b));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const shadow = '0 2px 14px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.35)';

// ---------- иконки приложений ----------
type App = 'chatgpt' | 'canva' | 'figma' | 'appstore' | 'capcut' | 'icloud';
const AppIcon: React.FC<{app: App; size: number; style?: React.CSSProperties}> = ({app, size, style}) => (
  <Img
    src={staticFile(`apps/app_${app}.png`)}
    style={{width: size, height: size, filter: 'drop-shadow(0 18px 30px rgba(0,0,0,0.35))', ...style}}
  />
);

// хук: из ладони (≈700,1690) — веером вокруг головы
const PALM = {x: 700, y: 1680};
const BURST: {app: App; x: number; y: number; r: number; d: number}[] = [
  {app: 'chatgpt', x: 190, y: 470, r: -9, d: 0.0},
  {app: 'canva', x: 890, y: 420, r: 8, d: 0.05},
  {app: 'figma', x: 150, y: 800, r: 6, d: 0.1},
  {app: 'appstore', x: 935, y: 780, r: -7, d: 0.15},
  {app: 'capcut', x: 225, y: 1065, r: -5, d: 0.2},
  {app: 'icloud', x: 865, y: 1060, r: 9, d: 0.25},
];
const IconBurst: React.FC<{t: number}> = ({t}) => {
  if (t < T.burst || t > T.iconsOut + 0.7) return null;
  return (
    <>
      {BURST.map(({app, x, y, r, d}, i) => {
        const at = T.burst + d;
        if (t < at) return null;
        const k = ramp(t, at, at + 0.55, out); // полёт по дуге
        const ctrl = {x: lerp(PALM.x, x, 0.5) + (x < 540 ? -120 : 120), y: Math.min(PALM.y, y) - 260};
        const px = (1 - k) * (1 - k) * PALM.x + 2 * (1 - k) * k * ctrl.x + k * k * x;
        const py = (1 - k) * (1 - k) * PALM.y + 2 * (1 - k) * k * ctrl.y + k * k * y;
        const sp = 1 - ramp(t, at, at + 0.45, out); // скорость → размытие
        // лёгкое парение
        const fx = Math.sin((t - at) * 2.1 + i) * 6 * k;
        const fy = Math.cos((t - at) * 1.7 + i * 1.3) * 8 * k;
        // уход вверх
        const outAt = T.iconsOut + i * 0.04;
        const g = ramp(t, outAt, outAt + 0.45, Easing.in(Easing.cubic));
        const gx = (x < 540 ? -1 : 1) * 260 * g;
        const gy = -900 * g;
        const s = lerp(0.25, 1, ramp(t, at, at + 0.4, Easing.out(Easing.back(1.6))));
        const size = 156;
        return (
          <div
            key={app}
            style={{
              position: 'absolute',
              left: px + fx + gx - size / 2,
              top: py + fy + gy - size / 2,
              transform: `rotate(${r + (1 - k) * (x < 540 ? -40 : 40)}deg) scale(${s})`,
              filter: `blur(${sp * 6 + g * 10}px)`,
              opacity: Math.min(1, ramp(t, at, at + 0.08)) * (1 - g * 0.6),
            }}
          >
            <AppIcon app={app} size={size} />
          </div>
        );
      })}
    </>
  );
};

// ---------- пастельные слова (как в примере): разный размер, цвет, буквы поднимаются ----------
const letters = (txt: string, t: number, at: number, step = 0.028) =>
  txt.split('').map((ch, i) => {
    const p = ramp(t, at + i * step, at + i * step + 0.34, out);
    return (
      <span key={i} style={{display: 'inline-block', transform: `translateY(${(1 - p) * 50}px)`, opacity: p, filter: `blur(${(1 - p) * 8}px)`}}>
        {ch === ' ' ? '\u00A0' : ch}
      </span>
    );
  });
type WordT = {w: string; at: number; size: number; color: string; dx?: number; font?: 'caps' | 'body' | 'script'};
const WordStack: React.FC<{t: number; a: number; b: number; words: WordT[]; left?: number; top: number; align?: 'left' | 'center'}> = ({
  t, a, b, words, left = 0, top, align = 'center',
}) => {
  if (t < a || t > b + 0.05) return null;
  const g = ramp(t, b - 0.28, b);
  return (
    <div
      style={{
        position: 'absolute', left: align === 'center' ? 0 : left, right: align === 'center' ? 0 : undefined, top,
        textAlign: align, filter: `blur(${g * 10}px)`, opacity: 1 - g, transform: `translateY(${-g * 30}px)`,
      }}
    >
      {words.map(({w, at, size, color, dx = 0, font = 'body'}) => (
        <div
          key={w}
          style={{
            fontFamily: F[font], fontWeight: font === 'caps' ? 600 : 400, fontSize: size, lineHeight: font === 'script' ? 1.1 : 0.98,
            letterSpacing: font === 'body' ? '-0.045em' : font === 'caps' ? '-0.01em' : 0, color,
            textShadow: '0 4px 24px rgba(0,0,0,0.45), 0 2px 6px rgba(0,0,0,0.35)', transform: `translateX(${dx}px)`, whiteSpace: 'nowrap',
          }}
        >
          {letters(w, t, at)}
        </div>
      ))}
    </div>
  );
};

// ---------- субтитры: мелкие, 2 строки, караоке, сбоку от лица ----------
const CAPTION_OFF: [number, number][] = [
  [2.15, 5.9], // «зарубежными сервисами … с российской карты» — словами на кадре
  [7.5, 9.4], // «дизайнер, SMM, маркетолог» — словами в рамке REC
  [15.8, 16.95], // «лайфхаком» — словом и переход
  [50.88, 60], // «ссылка на сайт в описании» — плашкой
  [45.55, 47.45], // «ChatGPT, CapCut, iCloud» — иконками
];
const findPage = (t: number) =>
  PAGES.find((p, i) => t >= p.s - 0.05 && t < (PAGES[i + 1]?.s ?? p.e + 0.6) - 0.05 && t < p.e + 0.9);
const Captions: React.FC<{t: number; color?: string; size?: number; dark?: boolean; width?: number}> = ({t, color = C.white, size = 44, dark, width}) => {
  if (CAPTION_OFF.some(([a, b]) => t >= a && t < b)) return null;
  const page = findPage(t);
  if (!page) return null;
  const k = ramp(t, page.s - 0.05, page.s + 0.08, out);
  return (
    <div
      style={{
        fontFamily: F.body, fontWeight: 400, fontSize: size, lineHeight: 1.04, letterSpacing: '-0.045em', color,
        textShadow: dark ? 'none' : shadow, opacity: k, transform: `translateY(${(1 - k) * 8}px)`, whiteSpace: width ? 'normal' : 'nowrap', width,
      }}
    >
      {page.lines.map((line, i) => (
        <div key={i}>
          {line.map((w, j) => (
            <span key={j} style={{opacity: t >= w.s - 0.02 ? 1 : 0.4}}>
              {w.t}
              {j < line.length - 1 ? ' ' : ''}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};

// ---------- рамка камеры REC (из примера) ----------
const RecFrame: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, T.rec)) return null;
  const p = win(t, T.rec[0], T.rec[1], 0.18);
  const s = lerp(1.06, 1, ramp(t, T.rec[0], T.rec[0] + 0.3, out));
  const box = {l: 80, t: 335, r: 1000, b: 1520};
  const L = 70;
  const st = {position: 'absolute', width: L, height: L, borderColor: 'rgba(255,255,255,0.92)', borderStyle: 'solid', borderWidth: 0} as const;
  const sec = Math.floor((t - T.rec[0]) * 1);
  const blink = Math.floor((t - T.rec[0]) * 2) % 2 === 0;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: p, transform: `scale(${s})`}}>
      <div style={{...st, left: box.l, top: box.t, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 14}} />
      <div style={{...st, left: box.r - L, top: box.t, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 14}} />
      <div style={{...st, left: box.l, top: box.b - L, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 14}} />
      <div style={{...st, left: box.r - L, top: box.b - L, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 14}} />
      <div style={{position: 'absolute', left: box.l + 30, top: box.t + 26, display: 'flex', alignItems: 'center', gap: 12}}>
        <div style={{width: 22, height: 22, borderRadius: 99, background: C.rec, opacity: blink ? 1 : 0.25}} />
        <span style={{fontFamily: F.body, fontSize: 30, color: C.white, letterSpacing: '-0.02em', textShadow: shadow}}>REC</span>
      </div>
      <span style={{position: 'absolute', left: 0, right: 0, top: box.t + 28, textAlign: 'center', fontFamily: F.body, fontSize: 26, color: C.white, textShadow: shadow}}>
        00:00:0{sec}
      </span>
      <div style={{position: 'absolute', left: box.r - 100, top: box.t + 30, width: 56, height: 26, border: '3px solid #fff', borderRadius: 7, padding: 3, boxSizing: 'border-box'}}>
        <div style={{width: '70%', height: '100%', background: '#fff', borderRadius: 2}} />
      </div>
      {/* фокус в центре */}
      <div style={{position: 'absolute', left: 540 - 22, top: 910 - 22, width: 44, height: 44}}>
        <div style={{position: 'absolute', left: 21, top: 0, width: 2, height: 44, background: 'rgba(255,255,255,0.7)'}} />
        <div style={{position: 'absolute', left: 0, top: 21, width: 44, height: 2, background: 'rgba(255,255,255,0.7)'}} />
      </div>
    </div>
  );
};

// маленький ряд иконок на груди: «пользуюсь этими программами»
const ROW: App[] = ['chatgpt', 'canva', 'figma', 'capcut', 'appstore', 'icloud'];
const AppRow: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, T.apps2)) return null;
  const g = ramp(t, T.apps2[1] - 0.22, T.apps2[1]);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 1235, display: 'flex', justifyContent: 'center', gap: 18, opacity: 1 - g, filter: `blur(${g * 8}px)`}}>
      {ROW.map((a, i) => {
        const p = pop(t, T.apps2[0] + i * 0.06, 0.3);
        return <AppIcon key={a} app={a} size={110} style={{transform: `translateY(${(1 - p) * 60}px) scale(${p})`, opacity: Math.min(1, p * 2)}} />;
      })}
    </div>
  );
};

// ---------- белый фон: айфон с записью экрана ----------
// Привязка записи экрана к речи: [время ролика, время записи]; между точками — линейно, скачки — пропуск загрузок.
type Key = [number, number];
const SCREENS: {src: string; a: number; b: number; keys: Key[]}[] = [
  {
    src: 'screen1_blur.mp4', a: T.white[0], b: 23.62,
    keys: [[16.62, 0], [18.3, 0.9], [19.3, 1.3], [20.4, 2.4], [21.4, 4.1], [21.45, 5.7], [22.5, 8.6], [22.55, 11.7], [23.1, 14.6], [23.62, 16.3]],
  },
  {
    src: 'screen2.mp4', a: 23.62, b: 35.72,
    keys: [[23.62, 0], [25.4, 1.6], [25.45, 2.0], [27.0, 4.9], [27.05, 6.6], [28.4, 8.1], [31.3, 8.4], [31.35, 8.6], [32.4, 9.7], [32.45, 10.0], [34.4, 11.9], [35.72, 12.35]],
  },
  {
    src: 'screen3.mp4', a: 35.72, b: T.white[1],
    keys: [[35.72, 0], [37.9, 1.4], [37.95, 3.2], [39.3, 5.0], [39.35, 10.0], [39.9, 11.0], [39.95, 12.2], [40.45, 13.6]],
  },
  // конец: «подписки оплачиваются прямо с него» — покупка ChatGPT Plus; «ChatGPT…» — экран приветствия Plus
  // (дальше в записи видна почта и телефон — не берём); «сохраняйте … ссылка на сайт» — каталог CODS
  {src: 'end2_blur.mp4', a: T.white2[0], b: 45.2, keys: [[42.9, 6.2], [45.2, 10.9]]},
  {src: 'end3.mp4', a: 45.2, b: 47.54, keys: [[45.2, 0], [47.54, 4.6]]},
  {src: 'end1.mp4', a: 47.54, b: 99, keys: [[47.54, 0], [52.4, 8.9]]},
];
const mapKeys = (t: number, keys: Key[]) => {
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, x] = keys[i];
    const [b, y] = keys[i + 1];
    if (t >= a && t < b) return x + ((t - a) / (b - a)) * (y - x);
  }
  return keys[keys.length - 1][1];
};
const PHONE = {x: 470, y: 380, w: 530, h: 1130, bezel: 14};
const Phone: React.FC<{t: number; frame: number; range: number[]}> = ({t, frame, range}) => {
  const enter = ramp(t, range[0] - 0.05, range[0] + 0.5, out);
  const leave = range[1] < END ? ramp(t, range[1] - 0.3, range[1], Easing.in(Easing.cubic)) : 0;
  const y = (1 - enter) * 1500 + leave * 1500;
  const r = (1 - enter) * 8 - leave * 6;
  const sw = PHONE.w - PHONE.bezel * 2;
  const sh = PHONE.h - PHONE.bezel * 2;
  return (
    <div
      style={{
        position: 'absolute', left: PHONE.x, top: PHONE.y, width: PHONE.w, height: PHONE.h, borderRadius: 78, background: '#111',
        boxShadow: '0 40px 90px rgba(30,27,26,0.28), 0 0 0 3px #2a2a2c inset', transform: `translateY(${y}px) rotate(${r}deg)`,
      }}
    >
      <div style={{position: 'absolute', left: PHONE.bezel, top: PHONE.bezel, width: sw, height: sh, borderRadius: 64, overflow: 'hidden', background: '#fff'}}>
        {SCREENS.map(({src, a, b, keys}) => {
          if (t < a - 0.1 || t >= b) return null;
          const st = mapKeys(Math.max(t, a), keys);
          // кадр записи = st; OffthreadVideo с startFrom, проигрывание со скоростью 1 — поэтому подаём отдельный кадр через Sequence
          return (
            <Sequence key={src} from={frame} durationInFrames={1} layout="none">
              <OffthreadVideo
                src={staticFile(src)}
                muted
                startFrom={Math.round(st * FPS)}
                style={{width: sw, height: sh, objectFit: 'cover'}}
              />
            </Sequence>
          );
        })}
      </div>
    </div>
  );
};
const STEPS: {n: string; w: string; a: number; b: number; color: string}[] = [
  {n: 'шаг 01', w: 'настройки\niPhone', a: 16.82, b: 23.62, color: C.blue},
  {n: 'шаг 02', w: 'сайт\nCODS', a: 23.62, b: 31.4, color: C.pink},
  {n: 'шаг 03', w: 'почта\nи СБП', a: 31.4, b: 35.72, color: C.mint},
  {n: 'шаг 04', w: 'App Store', a: 35.72, b: T.white[1], color: C.lilac},
  {n: 'готово', w: 'оплата\nс баланса', a: 42.98, b: 45.2, color: C.mint},
  {n: 'подписка', w: 'ChatGPT\nPlus', a: 45.2, b: 47.54, color: C.blue},
  {n: 'сохраняй', w: 'сайт\nCODS', a: 47.54, b: 99, color: C.butter},
];
const StepLabel: React.FC<{t: number}> = ({t}) => {
  const s = STEPS.find((x) => t >= x.a && t < x.b);
  if (!s) return null;
  const p = pop(t, s.a, 0.36);
  const g = s.b === T.white[1] ? ramp(t, s.b - 0.3, s.b) : 0;
  return (
    <div style={{position: 'absolute', left: 74, top: 420, opacity: Math.min(1, p * 2) * (1 - g), transform: `translateX(${(1 - p) * -40}px)`}}>
      <div style={{display: 'inline-block', padding: '8px 18px', borderRadius: 999, background: s.color, fontFamily: F.body, fontWeight: 500, fontSize: 30, color: C.ink, letterSpacing: '-0.03em'}}>
        {s.n}
      </div>
      <div style={{marginTop: 22, fontFamily: F.caps, fontWeight: 600, fontSize: 68, lineHeight: 1.0, color: C.ink, letterSpacing: '-0.01em', whiteSpace: 'pre', textTransform: 'uppercase'}}>{s.w}</div>
    </div>
  );
};
// «это важно, карта другой страны не сработает»
const Warn: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, [28.84, 31.4])) return null;
  const p = pop(t, 28.84, 0.36);
  const g = ramp(t, 31.15, 31.4);
  return (
    <div style={{position: 'absolute', left: 74, top: 1060, opacity: Math.min(1, p * 2) * (1 - g), transform: `scale(${0.85 + 0.15 * p}) rotate(-3deg)`, transformOrigin: 'left center'}}>
      <div style={{padding: '18px 24px', borderRadius: 24, background: C.butter, fontFamily: F.body, fontWeight: 500, fontSize: 34, lineHeight: 1.05, color: C.ink, letterSpacing: '-0.04em', boxShadow: '0 14px 30px rgba(30,27,26,0.12)'}}>
        регион карты
        <br />= регион
        <br />аккаунта
      </div>
    </div>
  );
};

// ---------- после инструкции ----------
const Balance: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, T.balance)) return null;
  const p = pop(t, 41.64, 0.4);
  const g = ramp(t, T.balance[1] - 0.25, T.balance[1]);
  if (t < 41.64) return null;
  return (
    <div
      style={{
        position: 'absolute', left: 0, right: 0, top: 1210, display: 'flex', justifyContent: 'center',
        opacity: Math.min(1, p * 2) * (1 - g), transform: `translateY(${(1 - p) * 60}px) scale(${0.9 + 0.1 * p})`,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 20, padding: '18px 30px 18px 18px', borderRadius: 30, background: 'rgba(255,255,255,0.94)', boxShadow: '0 20px 50px rgba(0,0,0,0.3)'}}>
        <AppIcon app="appstore" size={78} style={{filter: 'none'}} />
        <div>
          <div style={{fontFamily: F.body, fontSize: 24, color: C.grey, letterSpacing: '-0.03em'}}>баланс Apple ID</div>
          <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: 58, color: C.ink, lineHeight: 1}}>$10,00</div>
        </div>
      </div>
    </div>
  );
};
const APPS3: {app: App; at: number; x: number; y: number; r: number}[] = [
  {app: 'chatgpt', at: 45.6, x: 200, y: 590, r: -8},
  {app: 'capcut', at: 46.42, x: 540, y: 470, r: 5},
  {app: 'icloud', at: 46.98, x: 880, y: 590, r: 7},
];
const Apps3: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, T.apps3)) return null;
  const g = ramp(t, T.apps3[1] - 0.3, T.apps3[1], Easing.in(Easing.cubic));
  return (
    <>
      {APPS3.map(({app, at, x, y, r}) => {
        if (t < at) return null;
        const p = pop(t, at, 0.34);
        const size = 190;
        return (
          <div key={app} style={{position: 'absolute', left: x - size / 2, top: y - size / 2 - g * 700, transform: `rotate(${r}deg) scale(${p})`, filter: `blur(${g * 10}px)`, opacity: 1 - g * 0.7}}>
            <AppIcon app={app} size={size} />
          </div>
        );
      })}
    </>
  );
};
// конец на белом: иконки в левой колонке на «ChatGPT, CapCut, iCloud»
const AppsWhite: React.FC<{t: number}> = ({t}) => {
  if (!inside(t, [45.55, 47.5])) return null;
  const g = ramp(t, 47.2, 47.5);
  return (
    <div style={{position: 'absolute', left: 74, top: 1140, display: 'flex', gap: 16, opacity: 1 - g}}>
      {APPS3.map(({app, at, r}) => {
        if (t < at) return null;
        const p = pop(t, at, 0.34);
        return <AppIcon key={app} app={app} size={110} style={{transform: `rotate(${r}deg) scale(${p})`, filter: 'drop-shadow(0 12px 20px rgba(30,27,26,0.25))'}} />;
      })}
    </div>
  );
};
const LinkWhite: React.FC<{t: number}> = ({t}) => {
  if (t < 50.9) return null;
  const p = pop(t, 50.92, 0.38);
  return (
    <div style={{position: 'absolute', left: 74, top: 1140, opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * 40}px)`}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14, padding: '16px 26px', borderRadius: 26, background: C.lilac, fontFamily: F.body, fontWeight: 500, fontSize: 36, lineHeight: 1.08, color: C.ink, letterSpacing: '-0.04em', boxShadow: '0 14px 30px rgba(30,27,26,0.14)'}}>
        <span>ссылка на CODS<br />в описании</span>
        <svg width="30" height="30" viewBox="0 0 24 24"><path d="M12 4v14M6 12l6 6 6-6" stroke={C.ink} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
    </div>
  );
};
const LinkPill: React.FC<{t: number}> = ({t}) => {
  if (t < 50.9) return null;
  const p = pop(t, 50.92, 0.38);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 420, display: 'flex', justifyContent: 'center', opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * -50}px)`}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14, padding: '16px 30px', borderRadius: 999, background: C.lilac, fontFamily: F.body, fontWeight: 500, fontSize: 38, color: C.ink, letterSpacing: '-0.04em', boxShadow: '0 16px 40px rgba(0,0,0,0.3)'}}>
        ссылка на CODS в описании
        <svg width="30" height="30" viewBox="0 0 24 24"><path d="M12 4v14M6 12l6 6 6-6" stroke={C.ink} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
    </div>
  );
};

// ---------- верхняя строка ----------
const TopBar: React.FC<{t: number; dark: boolean}> = ({t, dark}) => {
  const p = ramp(t, 7.3, 7.7, out);
  const color = dark ? C.ink : C.white;
  const st: React.CSSProperties = {fontFamily: F.body, fontSize: 24, letterSpacing: '-0.04em', color, textShadow: dark ? 'none' : '0 1px 8px rgba(0,0,0,0.45)', opacity: 0.92};
  return (
    <div style={{position: 'absolute', top: SAFE.top + 14, left: SAFE.left + 24, right: W - SAFE.right + 24, display: 'flex', justifyContent: 'space-between', opacity: p}}>
      <span style={st}>сохраняй, чтобы не потерять</span>
      <span style={st}>подписки из России</span>
    </div>
  );
};

// ---------- звук ----------
const SFX: [number, string, number][] = [
  [1.74, 'whoosh', 0.32],
  ...BURST.map(({d}) => [T.burst + d + 0.35, 'pop', 0.16] as [number, string, number]),
  [6.0, 'whoosh', 0.22],
  [7.45, 'mouse_click', 0.32],
  [7.62, 'keyboard_click', 0.22], [8.36, 'keyboard_click', 0.22], [8.82, 'keyboard_click', 0.22],
  [10.7, 'pop', 0.16],
  [12.74, 'whoosh', 0.18],
  [16.5, 'whoosh', 0.34],
  [23.62, 'mouse_click', 0.3], [28.84, 'mouse_click', 0.3], [31.4, 'mouse_click', 0.3], [35.72, 'mouse_click', 0.3],
  [40.3, 'whoosh', 0.32],
  [41.64, 'mouse_click', 0.3],
  [42.75, 'whoosh', 0.32],
  [42.98, 'mouse_click', 0.3], [45.2, 'mouse_click', 0.3], [47.54, 'mouse_click', 0.3],
  [45.6, 'pop', 0.22], [46.42, 'pop', 0.22], [46.98, 'pop', 0.22],
  [50.92, 'mouse_click', 0.3],
];

export const Reel: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифта'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const t = frame / FPS;

  // видео-слой: акцент-зум, уход вверх на белый фон и возврат сверху
  const wIn = ramp(t, T.white[0] - 0.22, T.white[0] + 0.2, Easing.in(Easing.cubic));
  const wOut = 1 - ramp(t, T.white[1] - 0.05, T.white[1] + 0.4, out);
  const wIn2 = ramp(t, T.white2[0] - 0.22, T.white2[0] + 0.2, Easing.in(Easing.cubic));
  const away = t < 28 ? wIn : t < 42 ? wOut : wIn2;
  const onWhite = away > 0.98;
  let scale = 1 + 0.07 * win(t, T.punch[0], T.punch[1], 0.14) + 0.05 * win(t, T.hack[0], T.hack[1], 0.12);
  scale *= 1 - 0.08 * away;
  const vy = (t < 28 ? -1 : -1) * away * 1900;

  // с 42,9 с другой дубль — лицо крупно: субтитры выше, на волосах слева
  // у самого лица, на уровне подбородка (просьба заказчика)
  const capLeft = t >= 42.9 ? 70 : 140;
  const capTop = t >= 42.9 ? 1250 : t >= 40.5 ? 1190 : 1170;

  return (
    <AbsoluteFill style={{background: C.paper, overflow: 'hidden'}}>
      {!onWhite && (
        <AbsoluteFill style={{transform: `translateY(${vy}px) scale(${scale})`, filter: `blur(${away * 14}px)`}}>
          <OffthreadVideo src={staticFile('source.mp4')} muted style={{width: W, height: H}} />
          <RecFrame t={t} />
          <WordStack
            t={t} a={2.15} b={5.9} top={1190}
            words={[
              {w: 'ЗАРУБЕЖНЫЕ', at: 2.2, size: 110, color: C.white, font: 'caps'},
              {w: 'сервисы', at: 2.78, size: 96, color: C.white, font: 'script'},
              {w: 'с российской карты', at: 4.98, size: 46, color: C.white},
            ]}
          />
          <WordStack
            t={t} a={7.55} b={9.45} top={1150}
            words={[
              {w: 'дизайнер', at: 7.62, size: 92, color: C.mint, dx: -60, font: 'script'},
              {w: 'SMM', at: 8.36, size: 110, color: C.lilac, dx: 90, font: 'caps'},
              {w: 'маркетолог', at: 8.82, size: 60, color: C.butter, dx: -20},
            ]}
          />
          <WordStack t={t} a={15.84} b={16.55} top={1200} words={[{w: 'лайфхак', at: 15.86, size: 130, color: C.pink, font: 'script'}]} />
          <AppRow t={t} />
          <Balance t={t} />
          <Apps3 t={t} />
          <WordStack
            t={t} a={T.save[0]} b={T.save[1]} top={420}
            words={[
              {w: 'СОХРАНЯЙ', at: 47.56, size: 110, color: C.butter, font: 'caps'},
              {w: 'чтобы не искать', at: 48.46, size: 48, color: C.white},
            ]}
          />
          <LinkPill t={t} />
          {!CAPTION_OFF.some(([a, b]) => t >= a && t < b) && t < T.white[0] - 0.1 || t > T.white[1] + 0.2 ? (
            <div style={{position: 'absolute', left: capLeft, top: capTop}}>
              <Captions t={t} />
            </div>
          ) : null}
        </AbsoluteFill>
      )}
      <IconBurst t={t} />

      {/* белый фон: айфон и шаги */}
      {[T.white, T.white2].map((rg) =>
        t >= rg[0] - 0.1 && t < rg[1] + 0.05 ? (
          <React.Fragment key={rg[0]}>
            <StepLabel t={t} />
            <Warn t={t} />
            <AppsWhite t={t} />
            <LinkWhite t={t} />
            <div style={{position: 'absolute', left: 76, top: 830, opacity: ramp(t, rg[0] + 0.05, rg[0] + 0.2) * (rg[1] < END ? 1 - ramp(t, rg[1] - 0.3, rg[1]) : 1)}}>
              <Captions t={t} color={C.ink} size={42} dark width={370} />
            </div>
            <Phone t={t} frame={frame} range={rg} />
          </React.Fragment>
        ) : null,
      )}

      <TopBar t={t} dark={inside(t, [T.white[0] - 0.05, T.white[1] + 0.15]) || t >= T.white2[0] - 0.05} />

      <Audio src={staticFile('voice.wav')} />
      <Audio src={staticFile('music/calm_pad.wav')} loop volume={(f) => 0.12 * interpolate(f, [0, 20, 1530, 1568], [0, 1, 1, 0], clamp)} />
      {SFX.map(([at, name, v], i) => (
        <Sequence key={i} from={Math.round(at * FPS)} durationInFrames={45}>
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
