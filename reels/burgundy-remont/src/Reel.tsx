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

// Монтаж «Ремонт и бургунди» в стиле «Говорящая голова с приёмами».
// Все моменты — по таймкодам слов (секунды), см. scripts/transcript.json.

const FPS = 30;
const W = 1080;
const H = 1920;
const FACE = {x: 570, y: 900}; // лицо в кадре 1080×1920
// Безопасная зона рилс (шаблон library/design/reels-safe-zone.png, 720×1280 → ×1.5):
// всё наше оформление — внутри. Ниже 1095 px справа зона уже (кнопки Instagram).
const SAFE = {left: 50, right: 1035, top: 225, bottom: 1552, notchY: 1095, notchRight: 950};
const safeRight = (yBottom: number) => (yBottom > SAFE.notchY ? SAFE.notchRight : SAFE.right);

// Отрезки, для которых есть вырезка героини (public/cut) — см. scripts/cutouts.py
const T = {
  hookEnd: 3.75,
  punch1: [5.74, 7.2],
  zoomOut: [10.6, 13.82],
  punch2: [18.84, 20.12],
  circleA: [26.4, 29.24],
  paint: [29.5, 33.6],
  sticker: [33.6, 36.3], // «увидела эту картинку на Pinterest» — героиня наклейкой перед фото (исходник без вшитой картинки)
  bedroom: [41.6, 44.4],
  zoomOut2: [50.1, 54.34],
  circleB: [56.0, 99],
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const io = Easing.bezier(0.65, 0, 0.35, 1);
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number, e = io) => interpolate(t, [a, b], [0, 1], {...clamp, easing: e});
const inside = (t: number, [a, b]: number[]) => t >= a && t < b;
// появление «с отскоком»: 0 → 1 с перелётом
const pop = (t: number, at: number, d = 0.32) =>
  interpolate(t, [at, at + d], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.7))});
// «окно» видимости: проявление и угасание
const win = (t: number, a: number, b: number, fade = 0.15) =>
  Math.min(ramp(t, a, a + fade, out), 1 - ramp(t, b - fade, b));
const pad = (f: number) => String(f).padStart(4, '0');

// ---------- раскладка кадра во времени ----------
type Layout = {scale: number; tx: number; ty: number; r: number; round: number; bg: string; mode: 'full' | 'circle' | 'sticker'; cx: number; cy: number};
const layout = (t: number, frame: number): Layout => {
  // центр лица: в кругах — по детектору лица (src/face.ts), иначе — средний
  const [cx, cy] = FACE_AT[frame] ?? [FACE.x, FACE.y];
  let scale = 1, tx = 0, ty = 0, r = 1400, round = 0, bg = C.ink;
  let mode: Layout['mode'] = 'full';
  // лёгкие «удары» крупностью
  scale *= 1 + 0.07 * win(t, T.punch1[0], T.punch1[1], 0.12);
  scale *= 1 + 0.12 * win(t, T.punch2[0], T.punch2[1], 0.12);
  // «не нравится всё»: кадр медленно отдаляется и резко возвращается
  if (inside(t, T.zoomOut)) {
    const p = ramp(t, T.zoomOut[0], T.zoomOut[0] + 2.7) * (1 - ramp(t, T.zoomOut[1] - 0.18, T.zoomOut[1], out));
    scale *= 1 - 0.38 * p;
    round = 36 * p;
  }
  // «один раз и на всю жизнь»: кадр уходит вниз, сверху — заголовок на кремовом
  if (inside(t, T.zoomOut2)) {
    const p = ramp(t, T.zoomOut2[0], T.zoomOut2[0] + 0.9) * (1 - ramp(t, T.zoomOut2[1] - 0.16, T.zoomOut2[1], out));
    scale *= 1 - 0.34 * p;
    ty += 250 * p;
    round = 40 * p;
    bg = C.cream;
  }
  // круг на бургунди
  for (const [a, b, rr] of [[T.circleA[0], T.circleA[1], 300], [T.circleB[0], T.circleB[1], 330]] as const) {
    if (inside(t, [a, b])) {
      // без шторки-полукруга: круг сразу выскакивает из маленького
      r = rr;
      tx += 540 - cx;
      ty += (rr === 300 ? 860 : 900) - cy;
      scale *= 0.35 + 0.65 * pop(t, a, 0.38);
      bg = C.burgundy;
      mode = 'circle';
    }
  }
  if (inside(t, T.sticker)) {
    bg = C.burgundy;
    mode = 'sticker';
  }
  return {scale, tx, ty, r, round, bg, mode, cx, cy};
};

// ---------- субтитры: 2 строки, караоке ----------
// где субтитры прячем: слова уже показаны графикой (перечёркнутый список)
const CAPTION_OFF: [number, number][] = [[14.5, 18.84], [45.28, 49.42]];
const findPage = (t: number) =>
  PAGES.find((p, i) => t >= p.s - 0.05 && t < (PAGES[i + 1]?.s ?? p.e + 0.6) - 0.05 && t < p.e + 0.9);
const capWidth = (t: number) => {
  const page = findPage(t);
  if (!page) return 0;
  return Math.max(...page.lines.map((l) => l.map((w) => w.t).join(' ').length)) * 23 + 12;
};
// сбоку от лица; правый край — по безопасной зоне (две строки ≈ 84 px)
const SideCaptions: React.FC<{t: number; x?: number; y?: number}> = ({t, x = 770, y = 1008}) => (
  <div style={{position: 'absolute', left: Math.min(x, safeRight(y + 84) - capWidth(t)), top: y}}>
    <Captions t={t} />
  </div>
);
const Captions: React.FC<{t: number; color?: string; align?: 'left' | 'center'; size?: number}> = ({t, color = C.white, align = 'left', size = 40}) => {
  if (CAPTION_OFF.some(([a, b]) => t >= a && t < b)) return null;
  const page = findPage(t);
  if (!page) return null;
  const k = ramp(t, page.s - 0.05, page.s + 0.08, out);
  return (
    <div
      style={{
        fontFamily: F.body,
        fontWeight: 400,
        fontSize: size,
        lineHeight: 1.02,
        letterSpacing: '-0.045em',
        color,
        textAlign: align,
        textShadow: color === C.white ? '0 2px 14px rgba(0,0,0,0.45)' : 'none',
        opacity: k,
        transform: `translateY(${(1 - k) * 8}px)`,
        whiteSpace: 'nowrap',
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

// ---------- героиня без фона ----------
const Person: React.FC<{frame: number; outline?: number}> = ({frame, outline = 0}) => (
  <>
    {outline > 0 && (
      <Img
        src={staticFile(`mask/o_${pad(frame)}.png`)}
        style={{position: 'absolute', width: W, height: H, filter: 'brightness(0) invert(1) drop-shadow(0 18px 40px rgba(0,0,0,0.35))', opacity: outline}}
      />
    )}
    <Img src={staticFile(`cut/c_${pad(frame)}.webp`)} style={{position: 'absolute', width: W, height: H}} />
  </>
);

// ---------- хук: заголовок за головой ----------
const HookTitle: React.FC<{t: number}> = ({t}) => {
  const o = 1 - ramp(t, T.hookEnd - 0.25, T.hookEnd);
  const line = (txt: string, at: number) =>
    txt.split('').map((ch, i) => {
      const p = ramp(t, at + i * 0.035, at + i * 0.035 + 0.38, out);
      return (
        <span key={i} style={{display: 'inline-block', transform: `translateY(${(1 - p) * 90}px)`, opacity: p, filter: `blur(${(1 - p) * 10}px)`}}>
          {ch}
        </span>
      );
    });
  return (
    <div style={{position: 'absolute', top: 300, width: W, textAlign: 'center', opacity: o}}>
      <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: 200, lineHeight: 0.86, color: C.white, letterSpacing: '-0.01em', textShadow: '0 6px 30px rgba(0,0,0,0.25)'}}>
        <div>{line('ВЕЧНЫЙ', 0.12)}</div>
        <div>{line('РЕМОНТ', 0.42)}</div>
      </div>
    </div>
  );
};

const HookSub: React.FC<{t: number}> = ({t}) => {
  const p = ramp(t, 1.0, 1.4, out) * (1 - ramp(t, T.hookEnd - 0.25, T.hookEnd));
  return (
    <div style={{position: 'absolute', left: 84, top: 660, opacity: p, transform: `translateX(${(1 - p) * -20}px)`}}>
      <div style={{fontFamily: F.script, fontSize: 64, color: C.white, lineHeight: 1, textShadow: '0 2px 12px rgba(0,0,0,0.35)'}}>как сделать</div>
      <div style={{fontFamily: F.body, fontSize: 36, letterSpacing: '-0.04em', color: C.white, marginTop: 4, textShadow: '0 2px 12px rgba(0,0,0,0.35)'}}>один раз и навсегда</div>
    </div>
  );
};

// ---------- «не нравится»: слова перечёркиваются ----------
const DISLIKE: [string, number][] = [['стены', 14.6], ['потолки', 15.7], ['шторы', 16.64], ['тумбочки', 17.32], ['цвета', 18.34]];
const DislikeList: React.FC<{t: number}> = ({t}) => {
  if (t < 14.5 || t > 19.6) return null;
  const gone = ramp(t, 18.84, 19.3);
  return (
    <div style={{position: 'absolute', left: 74, top: 1080}}>
      {DISLIKE.map(([w, at], i) => {
        const p = ramp(t, at, at + 0.22, out);
        const s = ramp(t, at + 0.3, at + 0.55, out);
        return (
          <div
            key={w}
            style={{
              position: 'relative', height: 70, fontFamily: F.body, fontSize: 44, letterSpacing: '-0.04em', color: C.white,
              opacity: p * (1 - gone), transform: `translateX(${(1 - p) * -30 - gone * (80 + i * 30)}px)`,
              filter: `blur(${gone * 8}px)`, textShadow: '0 2px 12px rgba(0,0,0,0.5)',
            }}
          >
            <span style={{position: 'relative'}}>
              {w}
              <span style={{position: 'absolute', left: -6, top: '54%', height: 5, borderRadius: 3, background: C.paint, width: `calc(${s * 100}% + 12px)`, boxShadow: '0 1px 6px rgba(0,0,0,0.3)'}} />
            </span>
          </div>
        );
      })}
    </div>
  );
};

// ---------- коллаж на бургунди ----------
// карточка-фото
const Card: React.FC<{src: string; t: number; at: number; x: number; y: number; w: number; h: number; rot: number; out?: number}> = ({src, t, at, x, y, w, h, rot, out: outAt = 999}) => {
  const p = pop(t, at, 0.4);
  const o = ramp(t, outAt, outAt + 0.2);
  if (t < at) return null;
  return (
    <div
      style={{
        position: 'absolute', left: x, top: y, width: w, height: h,
        background: C.cream, padding: 10, borderRadius: 14, boxSizing: 'border-box',
        transform: `translateY(${(1 - p) * 120 + o * 260}px) rotate(${rot + (1 - p) * rot * 2}deg) scale(${0.85 + 0.15 * p})`,
        opacity: Math.min(1, p * 1.5) * (1 - o), filter: `blur(${(1 - Math.min(p, 1)) * 8}px)`,
        boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
      }}
    >
      <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8}} />
    </div>
  );
};

const BurgundyCollage: React.FC<{t: number}> = ({t}) => {
  if (t < 26.8 || t > 29.6) return null;
  return (
    <>
      <Card src="kitchen.jpg" t={t} at={27.0} x={78} y={262} w={290} h={386} rot={-7} out={29.24} />
      <Card src="dining.jpg" t={t} at={27.5} x={700} y={290} w={290} h={366} rot={6} out={29.24} />
      <Card src="bedroom.jpg" t={t} at={28.22} x={310} y={1192} w={460} h={330} rot={-3} out={29.24} />
    </>
  );
};

// ---------- картинка с Pinterest: за спиной в стикере, потом садится на грудь ----------
const PinCard: React.FC<{t: number}> = ({t}) => {
  if (t < 33.8 || t >= T.sticker[1]) return null;
  const p = pop(t, 33.85, 0.4);
  const g = 0;
  const drift = ramp(t, 33.85, T.sticker[1], Easing.linear); // медленный наезд на фото
  return (
    <div
      style={{
        position: 'absolute', left: 252, top: 300, width: 576, height: 720, background: C.cream, padding: 10, borderRadius: 14, boxSizing: 'border-box',
        transform: `translateY(${(1 - p) * 120}px) rotate(${-3 + (1 - p) * -6 + drift * 1.5}deg) scale(${(0.85 + 0.15 * p) * (1 + 0.04 * drift)})`,
        opacity: Math.min(1, p * 1.5) * (1 - g), filter: `blur(${(1 - Math.min(p, 1)) * 8}px)`, boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
      }}
    >
      <Img src={staticFile('bedroom.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8}} />
    </div>
  );
};

// ---------- сб / вс ----------
const Weekend: React.FC<{t: number}> = ({t}) => {
  if (t < 39.9 || t > 41.6) return null;
  const o = 1 - ramp(t, 41.35, 41.58);
  return (
    <div style={{position: 'absolute', left: 70, top: 1150, display: 'flex', gap: 14, opacity: o}}>
      {([['СБ', 40.02], ['ВС', 40.58]] as const).map(([w, at]) => {
        const p = pop(t, at);
        return (
          <div key={w} style={{width: 112, height: 124, borderRadius: 18, overflow: 'hidden', background: C.cream, boxShadow: '0 12px 30px rgba(0,0,0,0.28)', transform: `scale(${p}) rotate(${(1 - p) * -12}deg)`, opacity: Math.min(1, p * 2)}}>
            <div style={{height: 30, background: C.burgundy}} />
            <div style={{fontFamily: F.caps, fontWeight: 600, fontSize: 56, color: C.burgundy, textAlign: 'center', lineHeight: '94px'}}>{w}</div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- что уже заказала ----------
const TODO: {w: string; at: number; img?: string}[] = [
  {w: 'новые светильники', at: 45.44, img: 'thumb_lamp.jpg'},
  {w: 'фотообои', at: 46.96, img: 'thumb_mural.jpg'},
  {w: 'колеровка краски', at: 48.28},
];
const Todo: React.FC<{t: number}> = ({t}) => {
  if (t < 45.3 || t > 49.7) return null;
  const o = 1 - ramp(t, 49.3, 49.6);
  return (
    <div style={{position: 'absolute', left: 60, top: 1140, display: 'flex', flexDirection: 'column', gap: 18, opacity: o}}>
      {TODO.map(({w, at, img}) => {
        const p = pop(t, at, 0.36);
        const ck = ramp(t, at + 0.35, at + 0.6, out);
        if (t < at) return null;
        return (
          <div key={w} style={{alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 16, padding: '8px 22px 8px 8px', borderRadius: 999, background: 'rgba(242,233,221,0.96)', boxShadow: '0 12px 30px rgba(0,0,0,0.25)', transform: `translateX(${(1 - p) * -60}px) scale(${0.9 + 0.1 * p})`, opacity: Math.min(1, p * 2)}}>
            {img ? (
              <Img src={staticFile(img)} style={{width: 76, height: 76, borderRadius: 999, objectFit: 'cover'}} />
            ) : (
              <div style={{width: 76, height: 76, borderRadius: 999, background: `radial-gradient(circle at 35% 30%, #C4425A, ${C.burgundy} 60%, ${C.burgundyDeep})`}} />
            )}
            <span style={{fontFamily: F.body, fontWeight: 500, fontSize: 31, letterSpacing: '-0.03em', color: C.burgundyDeep}}>{w}</span>
            <div style={{width: 34, height: 34, borderRadius: 999, background: C.burgundy, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${ck})`}}>
              <svg width="20" height="20" viewBox="0 0 20 20">
                <path d="M4 10.5 L8.3 14.5 L16 6" fill="none" stroke={C.cream} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="20" strokeDashoffset={20 * (1 - ck)} />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- «один раз и на всю жизнь» ----------
const ForeverTitle: React.FC<{t: number}> = ({t}) => {
  if (t < 51.8 || t > 54.5) return null;
  const o = 1 - ramp(t, 54.25, 54.4);
  const l1 = ramp(t, 51.92, 52.3, out);
  const l2 = ramp(t, 53.42, 53.8, out);
  const style = (p: number): React.CSSProperties => ({transform: `translateY(${(1 - p) * 40}px)`, opacity: p, filter: `blur(${(1 - p) * 8}px)`});
  return (
    <div style={{position: 'absolute', top: 280, width: W, textAlign: 'center', opacity: o, fontFamily: F.caps, fontWeight: 600, fontSize: 104, lineHeight: 0.95, color: C.burgundy}}>
      <div style={style(l1)}>РЕМОНТ ОДИН РАЗ</div>
      <div style={style(l2)}>
        <span style={{fontFamily: F.script, fontWeight: 400, fontSize: 96, marginRight: 18}}>и</span>НА ВСЮ ЖИЗНЬ
      </div>
    </div>
  );
};

// ---------- «круговорот»: кольцо слов вокруг круга ----------
const Cycle: React.FC<{t: number}> = ({t}) => {
  if (t < 56.5) return null;
  const p = ramp(t, 56.7, 57.1, out);
  const R = 395;
  const words = 'РЕМОНТ · ТРАТЫ · ДЕНЬГИ · '.repeat(3);
  return (
    <svg width={W} height={H} style={{position: 'absolute', opacity: p}}>
      <defs>
        <path id="ring" d={`M ${540 - R} 900 a ${R} ${R} 0 1 1 ${2 * R} 0 a ${R} ${R} 0 1 1 ${-2 * R} 0`} />
      </defs>
      <g transform={`rotate(${(t - 56.7) * 26} 540 900)`}>
        <text fontFamily={F.caps} fontWeight={600} fontSize={40} fill={C.cream} letterSpacing="2">
          <textPath href="#ring" textLength={2 * Math.PI * R - 10}>{words}</textPath>
        </text>
      </g>
      <circle cx={540} cy={900} r={350} fill="none" stroke={C.cream} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="4 12" transform={`rotate(${-(t - 56.7) * 18} 540 900)`} />
    </svg>
  );
};

// ---------- верхняя строка ----------
const TopBar: React.FC<{t: number; dark: boolean}> = ({t, dark}) => {
  const p = ramp(t, 3.8, 4.2, out);
  const color = dark ? C.burgundy : C.white;
  const st: React.CSSProperties = {fontFamily: F.body, fontSize: 24, letterSpacing: '-0.04em', color, textShadow: dark ? 'none' : '0 1px 8px rgba(0,0,0,0.35)'};
  return (
    <div style={{position: 'absolute', top: SAFE.top + 14, left: SAFE.left + 24, right: W - SAFE.right + 24, display: 'flex', justifyContent: 'space-between', opacity: p}}>
      <span style={st}>а как у вас? пишите в комментариях</span>
      <span style={st}>ремонт · 2026</span>
    </div>
  );
};

// ---------- звук ----------
const SFX: [number, string, number][] = [
  [0.08, 'whoosh', 0.35], [0.4, 'impact', 0.3],
  [10.6, 'whoosh', 0.22], [13.7, 'whoosh', 0.3], [18.84, 'whoosh', 0.25],
  // голова в кружок и картинки — клик мышкой (library/sfx/mouse_click.wav)
  [26.4, 'mouse_click', 0.3], [27.0, 'mouse_click', 0.26], [27.5, 'mouse_click', 0.26], [28.22, 'mouse_click', 0.26],
  [29.2, 'whoosh', 0.3], [30.0, 'whoosh', 0.2], [33.55, 'whoosh', 0.3], [33.85, 'pop', 0.3], [36.25, 'whoosh', 0.25],
  [40.02, 'pop', 0.25], [40.58, 'pop', 0.25], [41.6, 'shimmer', 0.25],
  // перечисление покупок — клик клавиатуры (library/sfx/keyboard_click.wav)
  [45.44, 'keyboard_click', 0.3], [46.96, 'keyboard_click', 0.3], [48.28, 'keyboard_click', 0.3],
  [50.1, 'whoosh', 0.28], [51.92, 'impact', 0.18], [54.3, 'whoosh', 0.28], [56.0, 'whoosh', 0.3],
];

export const Reel: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);

  const frame = useCurrentFrame();
  const t = frame / FPS;
  const L = layout(t, frame);

  const cutHook = t < 3.85;
  const paintOn = inside(t, T.paint);
  const bedOn = inside(t, T.bedroom);
  const showPerson = cutHook || paintOn || bedOn;

  const paintP = ramp(t, 30.0, 31.95, Easing.inOut(Easing.quad)) * (1 - ramp(t, 33.45, 33.6));
  const bed = win(t, T.bedroom[0], T.bedroom[1], 0.25);

  // стикер: героиня с белой обводкой поверх картинки с Pinterest
  const stIn = ramp(t, T.sticker[0], T.sticker[0] + 0.3, out);
  const stScale = 1 - 0.22 * stIn;

  const capColorCanvas = L.mode === 'circle';
  const circleR = inside(t, T.circleB) ? 330 : 300;
  const circleY = inside(t, T.circleB) ? 900 : 860;

  return (
    <AbsoluteFill style={{background: L.bg, overflow: 'hidden'}}>
      {L.mode !== 'sticker' && (
        <AbsoluteFill
          style={{
            transform: `translate(${L.tx}px, ${L.ty}px) scale(${L.scale})`,
            clipPath: L.r < 1390 ? `circle(${L.r}px at ${L.cx}px ${L.cy}px)` : undefined,
            transformOrigin: L.mode === 'circle' ? `${L.cx}px ${L.cy}px` : '50% 50%',
            borderRadius: L.round,
            overflow: 'hidden',
          }}
        >
          <OffthreadVideo src={staticFile('source.mp4')} muted style={{width: W, height: H}} />
          {paintP > 0 && (
            <AbsoluteFill style={{background: C.paint, mixBlendMode: 'multiply', clipPath: `inset(0 ${100 - paintP * 100}% 0 0)`}} />
          )}
          {bed > 0 && (
            <Img src={staticFile('bedroom.jpg')} style={{position: 'absolute', width: W, height: H, objectFit: 'cover', opacity: bed, transform: `scale(${1.08 - 0.06 * ramp(t, T.bedroom[0], T.bedroom[1], Easing.linear)})`}} />
          )}
          {cutHook && <HookTitle t={t} />}
          {showPerson && <Person frame={frame} />}
          {cutHook && <HookSub t={t} />}
          <DislikeList t={t} />
          <Weekend t={t} />
          <Todo t={t} />
          {!capColorCanvas && L.scale < 0.999 && <SideCaptions t={t} />}
        </AbsoluteFill>
      )}

      {L.mode === 'sticker' && (
        <>
          <PinCard t={t} />
          <AbsoluteFill style={{transform: `scale(${stScale})`, transformOrigin: '50% 100%'}}>
            <Person frame={frame} outline={stIn} />
          </AbsoluteFill>
          <SideCaptions t={t} x={760} y={1040} />
        </>
      )}

      {L.mode === 'full' && L.scale >= 0.999 && <SideCaptions t={t} />}
      <BurgundyCollage t={t} />
      <ForeverTitle t={t} />
      {inside(t, T.circleB) && <Cycle t={t} />}

      {capColorCanvas && (
        <div style={{position: 'absolute', top: inside(t, T.circleB) ? circleY + circleR + 110 : circleY + circleR - 92, width: W}}>
          <Captions t={t} color={inside(t, T.circleB) ? C.cream : C.white} align="center" size={inside(t, T.circleB) ? 42 : 36} />
        </div>
      )}

      <TopBar t={t} dark={L.bg === C.cream} />

      {/* голос — из первого исходника: в «чистом» (без вшитой картинки) звук пережат и звучит как робот */}
      <Audio src={staticFile('source_v1.mp4')} />
      <Audio src={staticFile('music/calm_pad.wav')} loop volume={(f) => 0.16 * interpolate(f, [0, 20, 1740, 1760], [0, 1, 1, 0], clamp)} />
      {SFX.map(([at, name, v], i) => (
        <Sequence key={i} from={Math.round(at * FPS)} durationInFrames={40}>
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
