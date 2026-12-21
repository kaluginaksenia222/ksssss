import React, {useEffect, useState} from 'react';
import {Audio, Video} from '@remotion/media';
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {fontsLoaded} from './design/fonts';
import {EASE, FONTS} from './design/tokens';
import {PAGES} from './transcript';

// Рилс «Пригласительный в SKY — лучший подарок на Новый год».
// Исходник уже смонтирован: склеек и вставок поверх не добавляем.
// Правила заказчика (DESIGN.md, раздел 0): текст только белый, снежинки только на заголовке хука,
// всё в безопасной зоне маски, каждые ≤3 с что-то происходит, звуки — по её списку и тихо.

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const END = 47.47;
const WHITE = '#FFFFFF';
const SOFT = 'drop-shadow(0 2px 3px rgba(0,0,0,0.6)) drop-shadow(0 0 14px rgba(0,0,0,0.45))';

// Шрифты: заголовки — Platform LC (жирный), субтитры — Platform. Пока нет файлов — временная замена.
const HEAD = `"Platform LC", ${FONTS.heading}`;
const BODY = `"Platform", ${FONTS.body}`;

// Безопасная зона по маске заказчика (720×1280 → 1080×1920).
// Справа внизу (ниже 1095 px) — кнопки Instagram, там зона уже: до 950 px.
const SAFE = {left: 52, right: 1032, top: 225, bottom: 1550, notchY: 1095, notchRight: 950};
// Колонка для текста ниже выреза
const COL = {left: 70, right: 1080 - SAFE.notchRight + 18};

// Крупность: резкий шаг 1.0 ↔ 1.14, между шагами — медленный наезд. Время = момент слова.
const ZOOMS: [number, number][] = [
  [0, 1],
  [2.9, 1.14], // лучший подарок
  [5.0, 1],
  [7.16, 1.14], // настоящий отдых
  [8.48, 1],
  [9.3, 1.14], // Екатеринбурга
  [10.17, 1],
  [14.68, 1.12], // невероятный вид
  [16.3, 1],
  [17.3, 1.14], // есть всё
  [19.7, 1],
  [26.6, 1.14], // бар
  [27.93, 1],
  [30.1, 1.14], // расслабления
  [33.4, 1],
  [35.08, 1.14], // не нужно ни о чём думать
  [36.42, 1],
  [39.96, 1.12], // входит в стоимость
  [41.1, 1],
  [42.68, 1.14], // кто всё ещё спрашивает
  [44.58, 1.22], // Новый год
  [45.4, 1],
  [46.5, 1.14], // понятный
];
// Смены сцен в исходнике: на них шаг крупности уже есть в самом видео, звук не ставим
const SRC_CUTS = [5, 10.17, 13.03, 14.7, 16.3, 19.7, 20.73, 21.7, 22.7, 23.73, 24.8, 27.93, 29.33, 33.4, 41.1];
const ZOOM_SOUNDS = ZOOMS.filter(([t]) => t > 0 && !SRC_CUTS.some((c) => Math.abs(c - t) < 0.1)).map(([t]) => t);

const FACE = {x: 540, y: 920};
const FACE_HOOK = {x: 540, y: 990}; // в первом плане (кресло) героиня сидит ниже

const HOOK = {num: 0.1, sub: 1.38, gift: 2.9, ny: 4.32, flakes: 0.35, out: 5.0};
const REASONS = [
  {at: 5.06, n: 1},
  {at: 16.52, n: 2},
  {at: 33.44, n: 3},
];

// Заголовки на груди (средняя зона маски). big — крупная полупрозрачная цифра, как в примере заказчика
type Title = {at: number; until: number; big?: string; main: string; small?: string; smallAt?: number};
const TITLES: Title[] = [
  {at: 11.36, until: 13.75, big: '2', main: 'бассейна', small: 'под открытым небом', smallAt: 12.68},
  {at: 23.16, until: 24.9, main: 'VIP-комната', small: 'для уединённого отдыха', smallAt: 23.5},
  {at: 25.1, until: 27.25, big: '55', main: 'этаж', small: 'бар с видом на город', smallAt: 26.6},
  {at: 31.84, until: 33.3, main: 'парения', small: 'индивидуальные', smallAt: 31.9},
  {at: 43.88, until: 45.35, main: 'подарок', small: 'на Новый год', smallAt: 44.58},
];
// Список «всё включено»: галочка ставится в момент слова
const CHECKS = [
  {at: 36.42, text: 'Халат'},
  {at: 36.74, text: 'Полотенце'},
  {at: 37.44, text: 'Тапочки'},
  {at: 38.3, text: 'Парковка'},
];
const CHECK = {from: 36.3, note: 39.48, until: 41.0};

const CAPTION_OFF: [number, number][] = [
  [0, HOOK.out],
  ...TITLES.map((t): [number, number] => [t.at, t.until]),
  [CHECK.from, CHECK.until],
];

// Появление текста: строка поднимается из-под линии с лёгким размытием (без «пружинки» и увеличения)
const useRise = (at: number, until = Infinity) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = at * fps;
  const p = interpolate(frame, [a, a + 9], [0, 1], {...clamp, easing: EASE.out});
  const o = Number.isFinite(until) ? interpolate(frame, [until * fps - 6, until * fps], [1, 0], clamp) : 1;
  return {p, o, visible: frame >= a && frame < until * fps};
};

const Rise: React.FC<{at: number; until?: number; style: React.CSSProperties; children: React.ReactNode}> = ({
  at,
  until,
  style,
  children,
}) => {
  const {p, o, visible} = useRise(at, until);
  if (!visible) {
    return null;
  }
  return (
    <div style={{overflow: 'hidden', paddingBottom: '0.08em'}}>
      <div
        style={{
          ...style,
          translate: `0px ${(1 - p) * 100}%`,
          opacity: o * interpolate(p, [0, 0.4], [0, 1], clamp),
          filter: `${SOFT} blur(${(1 - p) * 6}px)`,
        }}
      >
        {children}
      </div>
    </div>
  );
};

const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const i = ZOOMS.filter(([at]) => t >= at).length - 1;
  const [at, z] = ZOOMS[i];
  const prev = i > 0 ? ZOOMS[i - 1][1] : z;
  const step = interpolate(frame, [at * fps, at * fps + 3], [prev, z], {...clamp, easing: EASE.out});
  const drift = interpolate(t - at, [0, 4], [0, 0.03], clamp);
  const fly = interpolate(frame, [0, 14], [1, 0], {...clamp, easing: EASE.out});
  const o = t < 5 ? FACE_HOOK : FACE;
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <Video
        src={staticFile('source.mp4')}
        muted
        style={{
          width: 1080,
          height: 1920,
          transformOrigin: `${o.x}px ${o.y}px`,
          scale: String(step + drift + fly * 0.35),
          filter: `blur(${fly * 14}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

// Мягкая белая вспышка (переход из хука, как в примере заказчика)
const Flash: React.FC<{at: number; power: number}> = ({at, power}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const f = frame - Math.round(at * fps);
  if (f < -4 || f > 10) {
    return null;
  }
  const v = interpolate(f, [-4, 0, 10], [0, power, 0], clamp);
  return <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 40%, #FFFFFF 0%, rgba(255,255,255,0.6) 70%)', opacity: v}} />;
};

// Снежинка (рисунок, не символ шрифта)
const Flake: React.FC<{size: number; spin: number; stroke?: number}> = ({size, spin, stroke = 1.4}) => (
  <svg width={size} height={size} viewBox="-12 -12 24 24" style={{rotate: `${spin}deg`, display: 'block'}}>
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a})`} stroke={WHITE} strokeWidth={stroke} strokeLinecap="round">
        <line x1={0} y1={-10} x2={0} y2={10} />
        <line x1={0} y1={-6} x2={-3} y2={-9} />
        <line x1={0} y1={-6} x2={3} y2={-9} />
        <line x1={0} y1={6} x2={-3} y2={9} />
        <line x1={0} y1={6} x2={3} y2={9} />
        <line x1={0} y1={-2.5} x2={-2} y2={-4.5} />
        <line x1={0} y1={-2.5} x2={2} y2={-4.5} />
      </g>
    ))}
  </svg>
);

// Хук: крупная полупрозрачная «3» + «ПРИЧИНЫ», под ней строки; снежинки — только вокруг заголовка
const HookTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (t > HOOK.out + 0.1) {
    return null;
  }
  const out = interpolate(t, [HOOK.out - 0.2, HOOK.out], [1, 0], clamp);
  const flakes = [
    {x: 120, y: 330, s: 54, d: 0},
    {x: 860, y: 300, s: 70, d: 0.1},
    {x: 930, y: 520, s: 36, d: 0.2},
    {x: 80, y: 600, s: 40, d: 0.15},
    {x: 720, y: 250, s: 28, d: 0.25},
    {x: 300, y: 270, s: 24, d: 0.3},
  ];
  return (
    <AbsoluteFill style={{opacity: out}}>
      {flakes.map((f, k) => {
        const a = (HOOK.flakes + f.d) * fps;
        const p = interpolate(frame, [a, a + 12], [0, 1], {...clamp, easing: EASE.out});
        return (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: f.x - f.s / 2,
              top: f.y - f.s / 2 + Math.sin(t * 1.4 + k) * 6,
              opacity: p * 0.9,
              scale: String(interpolate(p, [0, 1], [0.4, 1])),
              filter: 'drop-shadow(0 0 8px rgba(255,255,255,0.5)) drop-shadow(0 2px 6px rgba(0,0,0,0.3))',
            }}
          >
            <Flake size={f.s} spin={t * 14 * (k % 2 ? -1 : 1) + k * 20} />
          </div>
        );
      })}
      <div style={{position: 'absolute', top: 330, left: SAFE.left, right: 1080 - SAFE.right, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <div style={{display: 'flex', alignItems: 'flex-end', gap: 14}}>
          <Rise at={HOOK.num} style={{fontFamily: HEAD, fontWeight: 900, fontSize: 200, lineHeight: 0.8, color: 'rgba(255,255,255,0.72)'}}>
            3
          </Rise>
          <div>
            <Rise at={HOOK.sub} style={{fontFamily: HEAD, fontWeight: 800, fontSize: 34, lineHeight: 1.05, color: 'rgba(255,255,255,0.8)'}}>
              почему пригласительный
            </Rise>
            <Rise at={HOOK.sub + 0.25} style={{fontFamily: HEAD, fontWeight: 800, fontSize: 34, lineHeight: 1.05, color: 'rgba(255,255,255,0.8)'}}>
              в SKY
            </Rise>
            <Rise at={HOOK.num + 0.5} style={{fontFamily: HEAD, fontWeight: 900, fontSize: 80, lineHeight: 0.95, textTransform: 'uppercase', color: WHITE}}>
              причины
            </Rise>
          </div>
        </div>
        <div style={{marginTop: 18, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
          <Rise at={HOOK.gift} style={{fontFamily: HEAD, fontWeight: 900, fontSize: 52, lineHeight: 1, textTransform: 'uppercase', color: WHITE}}>
            лучший подарок
          </Rise>
          <Rise at={HOOK.ny} style={{fontFamily: HEAD, fontWeight: 800, fontSize: 40, lineHeight: 1.1, color: 'rgba(255,255,255,0.85)'}}>
            на Новый год
          </Rise>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Метка причины «ПРИЧИНА 1 / 3» над головой: раскрывается от центра
const ReasonTag: React.FC<{at: number; n: number}> = ({at, n}) => {
  const {p, o, visible} = useRise(at, at + 2.4);
  if (!visible) {
    return null;
  }
  return (
    <div style={{position: 'absolute', top: SAFE.top + 40, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: o}}>
      <div
        style={{
          padding: '12px 26px',
          borderRadius: 999,
          border: '1.5px solid rgba(255,255,255,0.75)',
          background: 'rgba(0,0,0,0.18)',
          backdropFilter: 'blur(8px)',
          clipPath: `inset(0 ${(1 - p) * 50}% 0 ${(1 - p) * 50}% round 999px)`,
          fontFamily: HEAD,
          fontWeight: 800,
          fontSize: 30,
          letterSpacing: '0.14em',
          color: WHITE,
        }}
      >
        ПРИЧИНА {n} / 3
      </div>
    </div>
  );
};

// Заголовок на груди: крупная полупрозрачная цифра + слово, под ним мелкая строка
const ChestTitle: React.FC<Title> = ({at, until, big, main, small, smallAt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame < at * fps || frame >= until * fps) {
    return null;
  }
  return (
    <div style={{position: 'absolute', top: 1080, left: COL.left, right: COL.right, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{display: 'flex', alignItems: 'flex-end', gap: 12}}>
        {big ? (
          <Rise at={at} until={until} style={{fontFamily: HEAD, fontWeight: 900, fontSize: 150, lineHeight: 0.8, color: 'rgba(255,255,255,0.72)'}}>
            {big}
          </Rise>
        ) : null}
        <Rise at={at + (big ? 0.12 : 0)} until={until} style={{fontFamily: HEAD, fontWeight: 900, fontSize: 76, lineHeight: 0.9, textTransform: 'uppercase', color: WHITE}}>
          {main}
        </Rise>
      </div>
      {small ? (
        <Rise at={smallAt ?? at + 0.3} until={until} style={{marginTop: 10, fontFamily: HEAD, fontWeight: 800, fontSize: 34, color: 'rgba(255,255,255,0.85)'}}>
          {small}
        </Rise>
      ) : null}
    </div>
  );
};

// Список «всё включено»: кружок → галочка в момент слова
const Checklist: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (frame < CHECK.from * fps || frame >= CHECK.until * fps) {
    return null;
  }
  return (
    <div style={{position: 'absolute', top: 990, left: COL.left + 20, display: 'flex', flexDirection: 'column', gap: 14}}>
      {CHECKS.map((c, k) => {
        const a = (CHECK.from + k * 0.08) * fps;
        const rowP = interpolate(frame, [a, a + 8], [0, 1], {...clamp, easing: EASE.out});
        const tick = interpolate(frame, [c.at * fps, c.at * fps + 6], [0, 1], {...clamp, easing: EASE.out});
        const o = interpolate(frame, [CHECK.until * fps - 6, CHECK.until * fps], [1, 0], clamp);
        return (
          <div
            key={c.text}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              opacity: rowP * o,
              translate: `${(1 - rowP) * -30}px 0px`,
              filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.75)) drop-shadow(0 0 14px rgba(0,0,0,0.55))',
            }}
          >
            <svg width={44} height={44} viewBox="0 0 44 44">
              <circle cx={22} cy={22} r={19} stroke={WHITE} strokeWidth={2.5} fill={tick > 0 ? `rgba(255,255,255,${0.25 * tick})` : 'none'} />
              <path d="M12 22.5 L19 29 L32 15" stroke={WHITE} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={30} strokeDashoffset={30 * (1 - tick)} />
            </svg>
            <span style={{fontFamily: HEAD, fontWeight: 800, fontSize: 50, color: WHITE, opacity: 0.55 + 0.45 * tick}}>{c.text}</span>
          </div>
        );
      })}
      <Rise at={CHECK.note} until={CHECK.until} style={{marginTop: 6, fontFamily: HEAD, fontWeight: 800, fontSize: 34, color: 'rgba(255,255,255,0.85)'}}>
        уже в стоимости
      </Rise>
    </div>
  );
};

// Субтитры: Platform, по 1–2 слова, белые, слово просто проявляется в момент, когда его говорят
const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (CAPTION_OFF.some(([a, b]) => t >= a && t < b)) {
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
        top: 1330,
        left: COL.left,
        right: COL.right,
        display: 'flex',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: '0 14px',
      }}
    >
      {page.words.map((w) => {
        const f = frame - Math.round(w.s * fps);
        return (
          <span
            key={`${w.t}${w.s}`}
            style={{
              fontFamily: BODY,
              fontWeight: 500,
              fontSize: 48,
              color: WHITE,
              opacity: interpolate(f, [0, 3], [0, 1], clamp),
              filter: SOFT,
            }}
          >
            {w.t}
          </span>
        );
      })}
    </div>
  );
};

// Звуки — строго по списку заказчика, тихо:
// приближение/отдаление — ветер; выбор варианта — щелчок кнопки;
// появление анимации — волшебный блеск; появление текста — щелчок мышки.
const SoundEffects: React.FC = () => {
  const {fps} = useVideoConfig();
  const sfx = (name: string, at: number, volume: number, dur = 1) => (
    <Sequence key={`${name}${at}`} name={`SFX ${name}`} from={Math.max(0, Math.round(at * fps))} durationInFrames={Math.round(dur * fps)}>
      <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
    </Sequence>
  );
  const WIND = 0.07;
  const MOUSE = 0.12;
  const CLICK = 0.14;
  const REVEAL = 0.09;
  return (
    <>
      {/* хук */}
      {sfx('wind', 0, WIND, 0.6)}
      {sfx('reveal', HOOK.flakes, REVEAL, 1.6)}
      {[HOOK.num, HOOK.sub, HOOK.gift, HOOK.ny].map((t) => sfx('mouse', t, MOUSE, 0.3))}
      {sfx('wind', HOOK.out - 0.25, WIND, 0.6)}
      {/* приближения */}
      {ZOOM_SOUNDS.map((t) => sfx('wind', t - 0.2, WIND, 0.6))}
      {/* текст: метки причин и заголовки */}
      {REASONS.map((r) => sfx('mouse', r.at, MOUSE, 0.3))}
      {TITLES.map((tt) => sfx('mouse', tt.at, MOUSE, 0.3))}
      {TITLES.filter((tt) => tt.small).map((tt) => sfx('mouse', tt.smallAt ?? tt.at + 0.3, MOUSE * 0.7, 0.3))}
      {/* список: появление — блеск, каждая галочка — щелчок кнопки */}
      {sfx('reveal', CHECK.from, REVEAL, 1.6)}
      {CHECKS.map((c) => sfx('click', c.at, CLICK, 0.3))}
      {sfx('mouse', CHECK.note, MOUSE * 0.7, 0.3)}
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
      <Flash at={HOOK.out} power={0.55} />
      <HookTitle />
      {REASONS.map((r) => (
        <ReasonTag key={r.n} {...r} />
      ))}
      {TITLES.map((tt) => (
        <ChestTitle key={tt.main} {...tt} />
      ))}
      <Checklist />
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
