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

// v2 «Дофаминовая распаковка бренда Pragma» — по правкам заказчика:
// • печатная машинка и анимация — ТОЛЬКО у заголовка;
// • название и артикул — по центру чуть ниже середины, обычный белый шрифт, без анимации;
// • звук — настоящие записи машинки (library/sfx/typewriter): случайный удар из 6, неровный ритм,
//   возврат каретки на переносе строки, звонок в конце. Музыки нет.
// • шрифты как в референсе и прошлом рилс: тонкий Inter + рукописный Great Vibes.
// Безопасная зона (library/design/reels-safe-zone.png): x 50–1035, y 225–1552; ниже y 1095 правый край 950.

const FPS = 30;
const W = 1080;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const out = Easing.bezier(0.16, 1, 0.3, 1);
const ramp = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {...clamp, easing: out});
const pop = (t: number, at: number, d = 0.4) =>
  interpolate(t, [at, at + d], [0, 1], {...clamp, easing: Easing.out(Easing.back(2))});

// детерминированный «случай», чтобы каждый рендер был одинаковым
const rnd = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// ---------- заголовок: когда печатается каждый символ ----------
const TITLE_LINES = ['дофаминовая', 'распаковка', '(бренда Pragma)'];
const TITLE_START = 0.3;
const TITLE_END = 3.72; // склейка исходника на 3.8
const RETURN_GAP = 0.3; // возврат каретки: удар каретки через 0.26 с после начала звука (обрезан с 0.3 с)

type Ch = {line: number; ch: string; at: number};
const titleChars = (() => {
  const res: Ch[] = [];
  const breaks: number[] = [];
  let t = TITLE_START;
  let n = 0;
  TITLE_LINES.forEach((l, li) => {
    if (li > 0) {
      breaks.push(t);
      t += RETURN_GAP;
    }
    [...l].forEach((ch) => {
      res.push({line: li, ch, at: t});
      n++;
      // живой ритм: 45–85 мс между ударами, после пробела — чуть дольше
      t += 0.045 + rnd(n) * 0.04 + (ch === ' ' ? 0.05 : 0);
    });
  });
  return {chars: res, breaks, done: res[res.length - 1].at};
})();

// ---------- предметы: подпись на весь кадр, без анимации ----------
type Item = {name: string; art: string; start: number; end: number};
const ITEMS: Item[] = [
  {name: 'Бокалы Pragma 27', art: '5743997020', start: 3.8, end: 5.4},
  {name: 'Маслёнка Pragma 27', art: '5803175456', start: 5.4, end: 8.87},
  {name: 'Стеклянная банка', art: '5743882667', start: 8.87, end: 11.8},
  {name: 'Форма для запекания', art: '5743816294', start: 11.8, end: 14.4},
  {name: 'Набор банок', art: '5743882667', start: 14.4, end: 99},
];

const soft = '0 2px 14px rgba(0,0,0,0.45), 0 1px 3px rgba(0,0,0,0.35)';
const softLabel = '0 2px 18px rgba(0,0,0,0.6), 0 1px 4px rgba(0,0,0,0.55)'; // светлые предметы: белому нужна тень

// ---------- звезда-вспышка ----------
const starPoints = (n = 8) => {
  const pts: string[] = [];
  for (let k = 0; k < n * 2; k++) {
    const r = k % 2 === 0 ? (k % 4 === 0 ? 50 : 36) : 12;
    const a = (Math.PI * k) / n - Math.PI / 2;
    pts.push(`${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`);
  }
  return pts.join(' ');
};
const sparkle = '50,0 58,42 100,50 58,58 50,100 42,58 0,50 42,42'; // 4-лучевая искорка

const Star: React.FC<{x: number; y: number; size: number; color: string; t: number; at: number; spin?: number; four?: boolean}> = ({
  x, y, size, color, t, at, spin = 30, four,
}) => {
  if (t < at) return null;
  const p = pop(t, at);
  const tw = 1 + 0.1 * Math.sin((t - at) * 6);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        position: 'absolute', left: x - size / 2, top: y - size / 2,
        transform: `scale(${p * tw}) rotate(${(t - at) * spin + (1 - p) * -90}deg)`,
        filter: 'drop-shadow(0 3px 8px rgba(0,0,0,0.25))',
      }}
    >
      <polygon points={four ? sparkle : starPoints()} fill={color} />
    </svg>
  );
};

// ---------- заголовок ----------
const Title: React.FC<{t: number}> = ({t}) => {
  if (t > TITLE_END + 0.3) return null;
  const o = 1 - ramp(t, TITLE_END, TITLE_END + 0.25);
  const {chars, done} = titleChars;
  const cur = chars.filter((c) => c.at <= t).pop()?.line ?? 0;
  const caretOn = t < done + 0.5 && Math.floor(t * 3) % 2 === 0;
  const tileAt = done + 0.08;
  return (
    <div style={{position: 'absolute', left: 84, top: 300, opacity: o, filter: `blur(${(1 - o) * 6}px)`}}>
      {TITLE_LINES.map((l, li) => {
        const isScript = li === 2;
        const shown = chars.filter((c) => c.line === li && c.at <= t).map((c) => c.ch).join('');
        return (
          <div
            key={li}
            style={{
              fontFamily: isScript ? F.script : F.body,
              fontWeight: isScript ? 400 : 300,
              fontSize: isScript ? 104 : 96,
              lineHeight: isScript ? '120px' : '104px',
              marginTop: isScript ? 6 : 0,
              letterSpacing: isScript ? '0' : '-0.035em',
              color: C.white,
              textShadow: soft,
              whiteSpace: 'pre',
              height: isScript ? 120 : 104,
            }}
          >
            {shown}
            {caretOn && cur === li && (
              <span style={{display: 'inline-block', width: 4, height: isScript ? 78 : 80, marginLeft: 6, verticalAlign: '-0.1em', background: C.white, boxShadow: soft}} />
            )}
          </div>
        );
      })}
      {/* значок-вспышка на красной плашке, как на референсе */}
      {t >= tileAt && (
        <div
          style={{
            position: 'absolute', left: 640, top: 250, width: 112, height: 112, borderRadius: 30, background: C.red,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transform: `scale(${pop(t, tileAt)}) rotate(${(1 - pop(t, tileAt)) * -25}deg)`,
            boxShadow: '0 8px 22px rgba(0,0,0,0.28)',
          }}
        >
          <svg width={78} height={78} viewBox="0 0 100 100" style={{transform: `rotate(${(t - tileAt) * 40}deg)`}}>
            <polygon points={starPoints()} fill={C.white} />
          </svg>
        </div>
      )}
      <Star t={t} at={0.35} x={560} y={-10} size={60} color={C.white} four spin={0} />
      <Star t={t} at={1.2} x={-30} y={390} size={44} color={C.white} four spin={0} />
      <Star t={t} at={1.9} x={600} y={175} size={58} color={C.green} spin={-35} />
    </div>
  );
};


// ---------- «дофаминовый» свет: розово-оранжевые блики поверх видео (v3, просьба заказчика) ----------
// Мягкие пятна света в режиме screen медленно плывут по кадру + лёгкий тёплый тон всего кадра.
const LightLeak: React.FC<{t: number}> = ({t}) => {
  const blob = (cx: number, cy: number, r: number, color: string, a: number) =>
    `radial-gradient(circle ${r}px at ${cx}px ${cy}px, ${color.replace('A', String(a))} 0%, ${color.replace('A', String(a * 0.45))} 45%, ${color.replace('A', '0')} 100%)`;
  const pink = 'rgba(255,70,150,A)';
  const orange = 'rgba(255,140,50,A)';
  const breathe = (k: number) => 0.85 + 0.15 * Math.sin(t * 1.3 + k);
  const bg = [
    blob(-60 + 90 * Math.sin(t * 0.35), 60 + 120 * Math.cos(t * 0.28), 820, pink, 0.78 * breathe(0)), // верх-лево, над лицом
    blob(1120 - 120 * Math.cos(t * 0.31), 820 + 260 * Math.sin(t * 0.25), 780, orange, 0.8 * breathe(2)), // правый край
    blob(820 + 80 * Math.sin(t * 0.4), 1900, 700, orange, 0.65 * breathe(4)), // низ
    blob(1000 + 60 * Math.sin(t * 0.5), 80, 460, pink, 0.55 * breathe(5)), // верх-право
  ].join(', ');
  return (
    <>
      <AbsoluteFill style={{background: 'linear-gradient(160deg, rgba(255,90,160,0.24), rgba(255,150,70,0.24))', mixBlendMode: 'soft-light'}} />
      <AbsoluteFill style={{background: bg, mixBlendMode: 'screen'}} />
    </>
  );
};

// ---------- подпись предмета: обычный белый шрифт, без анимации ----------
const Label: React.FC<{t: number; it: Item}> = ({t, it}) => {
  if (t < it.start || t >= it.end) return null;
  return (
    <div style={{position: 'absolute', top: 1120, width: W, textAlign: 'center', color: C.white, textShadow: softLabel}}>
      <div style={{fontFamily: F.body, fontWeight: 400, fontSize: 58, lineHeight: '72px', letterSpacing: '-0.02em'}}>{it.name}</div>
      <div style={{fontFamily: F.body, fontWeight: 400, fontSize: 44, lineHeight: '60px', letterSpacing: '0.01em'}}>арт. {it.art}</div>
    </div>
  );
};

// ---------- звук ----------
const KEY_N = 6;
const keySfx = titleChars.chars.map((c, i) => ({
  at: c.at,
  key: 1 + Math.floor(rnd(i + 100) * KEY_N),
  rate: 0.96 + rnd(i + 300) * 0.08, // лёгкий разброс высоты — удары не одинаковые
  v: c.ch === ' ' ? 0.35 : 0.7 + rnd(i + 200) * 0.3,
}));

export const ReelV3: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const frame = useCurrentFrame();
  const t = frame / FPS;

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <OffthreadVideo src={staticFile('source.mp4')} muted style={{width: W, height: 1920}} />
      <LightLeak t={t} />
      <Title t={t} />
      {ITEMS.map((it, i) => (
        <Label key={i} t={t} it={it} />
      ))}

      {keySfx.map((s, i) => (
        <Sequence key={i} from={Math.round(s.at * FPS)} durationInFrames={10}>
          <Audio src={staticFile(`sfx/typewriter/key_${s.key}.wav`)} volume={s.v} playbackRate={s.rate} />
        </Sequence>
      ))}
      {titleChars.breaks.map((at, i) => (
        <Sequence key={`r${i}`} from={Math.round(at * FPS)} durationInFrames={18}>
          <Audio src={staticFile('sfx/typewriter/return.wav')} startFrom={9} volume={0.8} />
        </Sequence>
      ))}
      <Sequence from={Math.round((titleChars.done + 0.08) * FPS)} durationInFrames={32}>
        <Audio src={staticFile('sfx/typewriter/ding.wav')} volume={0.6} />
      </Sequence>
      {/* мягкий клик при смене предмета (одобренный звук «выскакивающих картинок») */}
      {ITEMS.map((it, i) => (
        <Sequence key={`c${i}`} from={Math.round(it.start * FPS)} durationInFrames={8}>
          <Audio src={staticFile('sfx/mouse_click.wav')} volume={0.45} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
