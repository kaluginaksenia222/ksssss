import React, {useEffect, useState} from 'react';
import {Audio, Video} from '@remotion/media';
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  interpolate,
  random,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {fontsLoaded} from './design/fonts';
import {EASE, FONTS} from './design/tokens';
import {PAGES} from './transcript';

// Рилс «Пригласительный в SKY — лучший подарок на Новый год».
// Исходник уже смонтирован: склеек и вставок поверх не добавляем.
// Сверху — новогодний хук, приближения, субтитры, звуки, музыка.

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const END = 47.47;

const GOLD = 'linear-gradient(180deg, #FFF4D2 0%, #F5D58A 38%, #D9A646 62%, #FCE7AE 100%)';
const GOLD_SOLID = '#F3CC74';

// Смены сцен в исходнике (по кадрам) — на них тихий свуш
const SRC_CUTS = [5, 10.17, 13.03, 14.7, 16.3, 19.7, 20.73, 21.7, 22.7, 23.73, 24.8, 27.93, 29.33, 33.4, 41.1];

// Крупность: резкий шаг 1.0 ↔ 1.14 (как «щелчок»), между шагами — медленный наезд.
// Время = момент слова. На видовых кадрах (бассейн, комнаты) крупность 1.0.
const ZOOMS: [number, number][] = [
  [0, 1],
  [2.9, 1.14], // лучший подарок
  [5.0, 1],
  [7.16, 1.14], // настоящий отдых
  [8.48, 1],
  [9.3, 1.14], // Екатеринбурга
  [10.17, 1],
  [17.3, 1.14], // есть всё
  [19.7, 1],
  [26.6, 1.14], // бар
  [27.93, 1],
  [30.86, 1.14], // можно выбрать
  [33.4, 1],
  [35.08, 1.14], // не нужно ни о чём думать
  [36.42, 1],
  [38.3, 1.14], // бесплатная парковка
  [39.96, 1],
  [42.68, 1.14], // кто всё ещё спрашивает
  [44.58, 1.22], // Новый год
  [45.4, 1],
  [46.5, 1.14], // понятный
];
// Резкие шаги внутри одного плана (не на смене сцены исходника) — под них свуш
const PUNCHES = ZOOMS.filter(([t]) => t > 0 && !SRC_CUTS.some((c) => Math.abs(c - t) < 0.1)).map(([t]) => t);

// Лицо в кадре — к нему тянутся приближения
const FACE = {x: 540, y: 920};
// В первом плане (кресло, 0–5 с) героиня сидит ниже
const FACE_HOOK = {x: 540, y: 990};

const HOOK = {title: 0.1, gift: 2.9, ny: 4.32, out: 5.0};
const FINALE = 41.1;
const REASONS = [
  {at: 5.06, n: 1},
  {at: 16.52, n: 2},
  {at: 33.44, n: 3},
];

const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const i = ZOOMS.filter(([at]) => t >= at).length - 1;
  const [at, z] = ZOOMS[i];
  const prev = i > 0 ? ZOOMS[i - 1][1] : z;
  // шаг за 3 кадра — резко, но без рывка
  const step = interpolate(frame, [at * fps, at * fps + 3], [prev, z], {...clamp, easing: EASE.out});
  const drift = interpolate(t - at, [0, 4], [0, 0.03], clamp);
  // хук: кадр влетает из приближения с размытием
  const fly = interpolate(frame, [0, 14], [1, 0], {...clamp, easing: EASE.out});
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <Video
        src={staticFile('source.mp4')}
        muted
        style={{
          width: 1080,
          height: 1920,
          transformOrigin: t < 5 ? `${FACE_HOOK.x}px ${FACE_HOOK.y}px` : `${FACE.x}px ${FACE.y}px`,
          scale: String(step + drift + fly * 0.35),
          filter: `blur(${fly * 14}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

// Тёплая золотая вспышка
const Flash: React.FC<{at: number; power: number}> = ({at, power}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const f = frame - Math.round(at * fps);
  if (f < 0 || f > 12) {
    return null;
  }
  const v = interpolate(f, [0, 2, 12], [power * 0.6, power, 0], clamp);
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 50% 40%, #FFF6DA 0%, #FFD27A 45%, rgba(255,170,60,0.6) 100%)',
        opacity: v,
        mixBlendMode: 'screen',
      }}
    />
  );
};

// Снег: мягкие хлопья, падают с покачиванием
const Snow: React.FC<{from: number; to: number; count: number}> = ({from, to, count}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const v = interpolate(t, [from, from + 0.4, to - 0.6, to], [0, 1, 1, 0], clamp);
  if (v <= 0) {
    return null;
  }
  return (
    <AbsoluteFill style={{opacity: v, pointerEvents: 'none'}}>
      {new Array(count).fill(0).map((_, i) => {
        const size = 4 + random(`s${i}`) * 10;
        const speed = 90 + size * 14; // ближние хлопья крупнее и быстрее
        const x0 = random(`x${i}`) * 1080;
        const y = ((random(`y${i}`) * 2100 + t * speed) % 2100) - 90;
        const x = x0 + Math.sin(t * (0.8 + random(`w${i}`)) + i) * 26;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.95)',
              filter: `blur(${size > 11 ? 2 : 0.6}px)`,
              boxShadow: '0 0 8px rgba(255,255,255,0.6)',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

// Гирлянда: провод провисает по верху кадра, лампочки мигают
const Garland: React.FC<{from: number; to: number}> = ({from, to}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (t < from - 0.1 || t > to + 0.6) {
    return null;
  }
  const drop = spring({frame: frame - Math.round(from * fps), fps, config: {damping: 11, stiffness: 120}});
  const up = interpolate(t, [to, to + 0.5], [0, 1], {...clamp, easing: EASE.in});
  const dy = interpolate(drop, [0, 1], [-260, 0]) - up * 300;
  const N = 11;
  const colors = ['#FFD36B', '#FF4B4B', '#7CFF9B', '#FFF3D6', '#FF8A3D'];
  const yAt = (x: number) => 60 + 140 * (1 - Math.pow((x - 540) / 600, 2)); // провисание
  const path = new Array(41)
    .fill(0)
    .map((_, k) => {
      const x = -60 + (k / 40) * 1200;
      return `${k === 0 ? 'M' : 'L'}${x.toFixed(1)},${yAt(x).toFixed(1)}`;
    })
    .join(' ');
  return (
    <AbsoluteFill style={{translate: `0px ${dy}px`}}>
      <svg width={1080} height={400} style={{position: 'absolute', top: 0, left: 0, overflow: 'visible'}}>
        <path d={path} stroke="#1F3A26" strokeWidth={5} fill="none" />
        {new Array(N).fill(0).map((_, k) => {
          const x = 40 + (k / (N - 1)) * 1000;
          const y = yAt(x) + 6;
          const c = colors[k % colors.length];
          const tw = 0.55 + 0.45 * Math.sin(t * 5 + k * 1.7); // мерцание
          return (
            <g key={k}>
              <circle cx={x} cy={y + 20} r={34} fill={c} opacity={0.28 * tw} style={{filter: 'blur(10px)'}} />
              <rect x={x - 6} y={y - 4} width={12} height={10} rx={2} fill="#2D3B2F" />
              <ellipse cx={x} cy={y + 18} rx={10} ry={15} fill={c} opacity={0.55 + 0.45 * tw} />
              <ellipse cx={x - 3} cy={y + 12} rx={3} ry={5} fill="#fff" opacity={0.7} />
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

// Хук: «3 ПРИЧИНЫ» золотом, затем «лучший подарок / на Новый год» прописью
const HookTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (t > HOOK.out + 0.4) {
    return null;
  }
  const out = interpolate(t, [HOOK.out - 0.1, HOOK.out + 0.3], [1, 0], clamp);
  const p = (at: number) => spring({frame: frame - Math.round(at * fps), fps, config: {damping: 13, stiffness: 160}});
  const p1 = p(HOOK.title);
  const p2 = p(HOOK.gift);
  const p3 = p(HOOK.ny);
  const shine = interpolate(t, [HOOK.title, HOOK.title + 1.4], [-40, 140], clamp);
  const script: React.CSSProperties = {
    fontFamily: FONTS.accent,
    fontSize: 104,
    lineHeight: 1.05,
    backgroundImage: GOLD,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
    filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.8)) drop-shadow(0 0 14px rgba(0,0,0,0.75)) drop-shadow(0 0 30px rgba(0,0,0,0.5))',
    padding: '0 20px',
  };
  return (
    <div style={{position: 'absolute', top: 430, left: 0, right: 0, textAlign: 'center', opacity: out}}>
      <div
        style={{
          fontFamily: FONTS.heading,
          fontWeight: 900,
          fontSize: 80,
          letterSpacing: '0.02em',
          lineHeight: 1,
          backgroundImage: `linear-gradient(100deg, #E8B95A 0%, #FFE9B0 ${shine - 15}%, #FFFFFF ${shine}%, #FFE9B0 ${shine + 15}%, #D49A3A 100%)`,
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
          filter: `drop-shadow(0 5px 16px rgba(0,0,0,0.55)) blur(${(1 - p1) * 10}px)`,
          scale: String(interpolate(p1, [0, 1], [1.5, 1])),
          opacity: Math.min(1, p1 * 2),
        }}
      >
        3 ПРИЧИНЫ
      </div>
      <div style={{...script, marginTop: 18, opacity: Math.min(1, p2 * 2), translate: `0px ${(1 - p2) * 40}px`}}>
        лучший подарок
      </div>
      <div style={{...script, opacity: Math.min(1, p3 * 2), translate: `0px ${(1 - p3) * 40}px`, scale: String(interpolate(p3, [0, 1], [0.8, 1]))}}>
        на Новый год
      </div>
    </div>
  );
};

// Снежинка (рисунок, не символ шрифта)
const Flake: React.FC<{size: number; spin: number}> = ({size, spin}) => (
  <svg width={size} height={size} viewBox="-12 -12 24 24" style={{rotate: `${spin}deg`}}>
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a})`} stroke={GOLD_SOLID} strokeWidth={1.6} strokeLinecap="round">
        <line x1={0} y1={-10} x2={0} y2={10} />
        <line x1={0} y1={-6} x2={-3} y2={-9} />
        <line x1={0} y1={-6} x2={3} y2={-9} />
        <line x1={0} y1={6} x2={-3} y2={9} />
        <line x1={0} y1={6} x2={3} y2={9} />
      </g>
    ))}
  </svg>
);

// Метка причины «ПРИЧИНА 1 / 3» над головой, на 2,2 с
const ReasonTag: React.FC<{at: number; n: number}> = ({at, n}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const f = frame - Math.round(at * fps);
  if (f < 0 || f > 2.4 * fps) {
    return null;
  }
  const p = spring({frame: f, fps, config: {damping: 14, stiffness: 180, mass: 0.6}});
  const out = interpolate(f, [2.0 * fps, 2.4 * fps], [1, 0], clamp);
  return (
    <div style={{position: 'absolute', top: 250, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: out}}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          padding: '14px 28px',
          borderRadius: 999,
          background: 'rgba(20, 16, 10, 0.38)',
          border: '1.5px solid rgba(243, 204, 116, 0.75)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 6px 24px rgba(0,0,0,0.25)',
          scale: String(interpolate(p, [0, 1], [0.6, 1])),
          opacity: Math.min(1, p * 1.5),
        }}
      >
        <Flake size={30} spin={f * 2} />
        <span style={{fontFamily: FONTS.heading, fontWeight: 800, fontSize: 32, letterSpacing: '0.12em', color: '#FFF4DA'}}>
          ПРИЧИНА <span style={{color: GOLD_SOLID}}>{n}</span> / 3
        </span>
      </div>
    </div>
  );
};

// Субтитры: по 1–2 слова, слово появляется в момент, когда его говорят; ключевые — золотом
const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (t < HOOK.out) {
    return null;
  }
  const page = PAGES.find((pg) => t >= pg.s - 0.03 && t < pg.e);
  if (!page) {
    return null;
  }
  return (
    <div
      style={{
        position: 'absolute',
        top: 1240,
        left: 60,
        right: 60,
        display: 'flex',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: '0 18px',
      }}
    >
      {page.words.map((w) => {
        const f = frame - Math.round(w.s * fps);
        const p = spring({frame: f, fps, config: {damping: 15, stiffness: 260, mass: 0.5}});
        return (
          <span
            key={`${w.t}${w.s}`}
            style={{
              fontFamily: FONTS.heading,
              fontWeight: 800,
              fontSize: 54,
              textTransform: 'uppercase',
              letterSpacing: '0.01em',
              opacity: f < 0 ? 0 : 1,
              scale: String(interpolate(p, [0, 1], [0.8, 1])),
              ...(w.key
                ? {backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'}
                : {color: '#FFFFFF'}),
              filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.55)) drop-shadow(0 6px 18px rgba(0,0,0,0.35))',
            }}
          >
            {w.t}
          </span>
        );
      })}
    </div>
  );
};

const SoundEffects: React.FC = () => {
  const {fps} = useVideoConfig();
  const sfx = (name: string, at: number, volume: number, dur = 1.2) => (
    <Sequence key={`${name}${at}`} name={`SFX ${name}`} from={Math.max(0, Math.round(at * fps))} durationInFrames={Math.round(dur * fps)}>
      <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
    </Sequence>
  );
  return (
    <>
      {/* хук: удар и бубенцы на влёте, «дзинь» на подарке, блеск на «Новый год» */}
      {sfx('impact', 0, 0.3)}
      {sfx('jingle', 0.05, 0.35, 1.4)}
      {sfx('bell', HOOK.gift, 0.3, 2)}
      {sfx('shimmer', HOOK.ny - 0.1, 0.3, 1.6)}
      {sfx('whoosh', HOOK.out - 0.15, 0.2, 0.6)}
      {/* причины: колокольчик */}
      {REASONS.map((r) => sfx('bell', r.at, 0.22, 2))}
      {/* резкие приближения и смены сцен — тихий свуш */}
      {PUNCHES.map((t) => sfx('whoosh', t - 0.12, 0.12, 0.6))}
      {SRC_CUTS.filter((c) => c > HOOK.out + 0.2).map((t) => sfx('whoosh', t - 0.12, 0.1, 0.6))}
      {/* финал: бубенцы на снегу, блеск на «Новый год» */}
      {sfx('jingle', FINALE, 0.25, 1.4)}
      {sfx('shimmer', 44.48, 0.28, 1.6)}
      {sfx('bell', 46.5, 0.25, 1.2)}
    </>
  );
};

export const Sky: React.FC = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <Footage />
      <Snow from={0} to={HOOK.out + 0.6} count={70} />
      <Snow from={FINALE} to={END + 1} count={55} />
      <Garland from={0.05} to={HOOK.out} />
      <Garland from={FINALE} to={END + 1} />
      <Flash at={0} power={0.85} />
      <Flash at={HOOK.ny} power={0.35} />
      <Flash at={44.58} power={0.3} />
      <HookTitle />
      {REASONS.map((r) => (
        <ReasonTag key={r.n} {...r} />
      ))}
      <Captions />

      <Audio src={staticFile('source.mp4')} />
      {/* Музыка: под голосом ~10 дБ тише, в конце плавно гаснет */}
      <Audio
        src={staticFile('music.m4a')}
        volume={(f) => interpolate(f, [0, 8, (END - 0.8) * fps, END * fps], [0, 0.17, 0.17, 0], clamp)}
      />
      <SoundEffects />
    </AbsoluteFill>
  );
};
