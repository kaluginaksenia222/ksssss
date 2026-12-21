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
// Правила заказчика (DESIGN.md, раздел 0): только текст, чисто белый, заголовки посередине груди,
// снежинки только у заголовка хука, всё в безопасной зоне маски, каждые ≤3 с что-то происходит,
// звуки чистые и тихие — по её списку.

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const END = 47.47;
const WHITE = '#FFFFFF';
const SOFT = 'drop-shadow(0 2px 3px rgba(0,0,0,0.6)) drop-shadow(0 0 14px rgba(0,0,0,0.45))';

// Шрифты: заголовки — Platform LC (жирный), субтитры — Platform. Пока нет файлов — временная замена.
const HEAD = `"Platform LC", ${FONTS.heading}`;
const BODY = `"Platform", ${FONTS.body}`;

// Безопасная зона по маске заказчика (720×1280 → 1080×1920).
// Ниже 1095 px справа кнопки Instagram — правая граница 950 px.
const SAFE = {left: 52, right: 1032, top: 225, bottom: 1550, notchY: 1095, notchRight: 950};
const COL = {left: 70, right: 1080 - SAFE.notchRight + 18};

// Заголовки — посередине груди
const CHEST_TOP = 1110;
const CHEST_TOP_HOOK = 1180; // в первом плане героиня сидит ниже

// Крупность: резкий шаг 1.0 ↔ 1.14, между шагами — медленный наезд. Время = момент слова.
const ZOOMS: [number, number][] = [
  [0, 1],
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
// Смены сцен в исходнике: шаг крупности там уже есть в самом видео, звук не ставим
const SRC_CUTS = [5, 10.17, 13.03, 14.7, 16.3, 19.7, 20.73, 21.7, 22.7, 23.73, 24.8, 27.93, 29.33, 33.4, 41.1];
const ZOOM_SOUNDS = ZOOMS.filter(([t]) => t > 0 && !SRC_CUTS.some((c) => Math.abs(c - t) < 0.1)).map(([t]) => t);

const FACE = {x: 540, y: 920};
const FACE_HOOK = {x: 540, y: 990};

const HOOK = {num: 0.1, sub: 1.38, gift: 2.9, ny: 4.32, flakes: 0.35, zoomOut: 3.0, out: 5.0};
// Номера причин «1/», «2/», «3/» — как в примере заказчика
// «1/» и сразу крупно тезис (слова из речи)
const REASONS = [
  {at: 5.06, until: 8.45, n: 1, lines: ['НАСТОЯЩИЙ', 'ОТДЫХ']},
  {at: 16.52, until: 19.65, n: 2, lines: ['ВСЁ ДЛЯ', 'ОТДЫХА']},
  {at: 33.44, until: 36.35, n: 3, lines: ['НИ О ЧЁМ', 'НЕ ДУМАТЬ'], top: 940, strong: true}, // в коридоре ниже — белые полотенца
];

// Заголовки на груди: крупная цифра + слово, под ним мелкая строка
type Title = {at: number; until: number; big?: string; main: string; small?: string; smallAt?: number};
const TITLES: Title[] = [
  {at: 11.36, until: 13.75, big: '2', main: 'бассейна', small: 'под открытым небом', smallAt: 12.68},
  {at: 23.16, until: 24.9, main: 'VIP-комната', small: 'для уединённого отдыха', smallAt: 23.5},
  {at: 25.1, until: 27.25, big: '55', main: 'этаж', small: 'бар с видом на город', smallAt: 26.6},
  {at: 31.84, until: 33.3, main: 'парения', small: 'индивидуальные', smallAt: 31.9},
  {at: 43.88, until: 45.35, main: 'подарок', small: 'на Новый год', smallAt: 44.58},
];
// Список «всё включено»: каждый пункт появляется в момент слова
const CHECKS = [
  {at: 36.42, text: 'халат'},
  {at: 36.74, text: 'полотенце'},
  {at: 37.44, text: 'тапочки'},
  {at: 38.3, text: 'парковка'},
];
const CHECK = {from: 36.4, note: 39.48, until: 41.0};

const CAPTION_OFF: [number, number][] = [
  [0, REASONS[0].at],
  ...REASONS.map((r): [number, number] => [r.at, r.until]),
  ...TITLES.map((t): [number, number] => [t.at, t.until]),
  [CHECK.from, CHECK.until],
];

// «Проявление» (как в примере заказчика): строка сразу появляется бледной,
// затем буквы слева направо проявляются до чисто белого. Без скачков и увеличения.
const Reveal: React.FC<{at: number; until?: number; text: string; style: React.CSSProperties; dur?: number}> = ({
  at,
  until = Infinity,
  text,
  style,
  dur = 0.35,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = at * fps;
  if (frame < a || frame >= until * fps) {
    return null;
  }
  const out = Number.isFinite(until) ? interpolate(frame, [until * fps - 5, until * fps], [1, 0], clamp) : 1;
  const chars = [...text];
  const span = dur * fps;
  return (
    <div style={{...style, color: WHITE, filter: SOFT, opacity: out, whiteSpace: 'pre'}}>
      {chars.map((ch, i) => {
        const s = a + (i / Math.max(1, chars.length)) * span;
        const base = interpolate(frame, [a, a + 2], [0, 0.3], clamp);
        const o = Math.max(base, interpolate(frame, [s, s + 5], [0.3, 1], {...clamp, easing: EASE.out}));
        return (
          <span key={i} style={{opacity: o}}>
            {ch}
          </span>
        );
      })}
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
  // хук: 0–3 с плавное приближение всего кадра, затем отдаление за 0,5 с
  const hookIn = interpolate(frame, [0, HOOK.zoomOut * fps], [0, 0.22], {...clamp, easing: EASE.inOut});
  const hookOut = interpolate(frame, [HOOK.zoomOut * fps, (HOOK.zoomOut + 0.5) * fps], [0, 0.22], {...clamp, easing: EASE.out});
  const hookZoom = hookIn - hookOut;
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
          scale: String(step + drift + hookZoom),
        }}
      />
    </AbsoluteFill>
  );
};

// Мягкая белая вспышка (переход из хука)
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
const Flake: React.FC<{size: number; spin: number}> = ({size, spin}) => (
  <svg width={size} height={size} viewBox="-12 -12 24 24" style={{rotate: `${spin}deg`, display: 'block'}}>
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a})`} stroke={WHITE} strokeWidth={1.4} strokeLinecap="round">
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

const titleBig: React.CSSProperties = {fontFamily: HEAD, fontWeight: 900, lineHeight: 0.82, letterSpacing: '-0.04em'};
const titleMain: React.CSSProperties = {fontFamily: HEAD, fontWeight: 900, fontSize: 76, lineHeight: 0.95, letterSpacing: '-0.01em', textTransform: 'uppercase'};
const titleSmall: React.CSSProperties = {fontFamily: HEAD, fontWeight: 800, fontSize: 34, lineHeight: 1.1, letterSpacing: '0.02em', textTransform: 'uppercase'};

// Хук посередине груди: только «3 ПРИЧИНЫ» капсом; снежинки — только вокруг этого заголовка
const HookTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (t > HOOK.out + 0.1) {
    return null;
  }
  const out = interpolate(t, [HOOK.out - 0.2, HOOK.out], [1, 0], clamp);
  const top = CHEST_TOP_HOOK;
  const flakes = [
    {x: 105, y: top + 110, s: 44, d: 0},
    {x: 905, y: top + 30, s: 54, d: 0.1},
    {x: 900, y: top + 250, s: 28, d: 0.2},
    {x: 140, y: top + 250, s: 32, d: 0.15},
    {x: 700, y: top - 10, s: 24, d: 0.25},
    {x: 470, y: top - 30, s: 20, d: 0.3},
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
              opacity: p,
              filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.35))',
            }}
          >
            <Flake size={f.s} spin={t * 14 * (k % 2 ? -1 : 1) + k * 20} />
          </div>
        );
      })}
      <div style={{position: 'absolute', top: top + 20, left: COL.left, right: COL.right, display: 'flex', justifyContent: 'center'}}>
        <div style={{display: 'flex', flexDirection: 'column'}}>
          <div style={{alignSelf: 'flex-start', marginBottom: 6}}>
            <Reveal at={HOOK.sub} text="ПОЧЕМУ SKY" style={titleSmall} />
          </div>
          <Reveal at={HOOK.num} text="3 ПРИЧИНЫ" style={{...titleMain, fontSize: 112}} dur={0.4} />
          <div style={{alignSelf: 'flex-end', marginTop: 8}}>
            <Reveal at={HOOK.gift} text="ЛУЧШИЙ ПОДАРОК" style={titleSmall} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Номер причины «1/» и сразу под ним крупно тезис — посередине груди
const ReasonNum: React.FC<{at: number; until: number; n: number; lines: string[]; top?: number; strong?: boolean}> = ({at, until, n, lines, top, strong}) => (
  <div style={{position: 'absolute', top: top ?? CHEST_TOP - 30, filter: strong ? 'drop-shadow(0 0 18px rgba(0,0,0,0.55))' : undefined, left: COL.left, right: COL.right, display: 'flex', justifyContent: 'center'}}>
    <div style={{display: 'flex', flexDirection: 'column'}}>
      <Reveal at={at} until={until} text={`${n}/`} style={{...titleMain, fontSize: 60}} dur={0.15} />
      {lines.map((l, i) => (
        <Reveal key={l} at={at + 0.15 + i * 0.12} until={until} text={l} style={{...titleMain, fontSize: 96}} />
      ))}
    </div>
  </div>
);

const ChestTitle: React.FC<Title> = ({at, until, big, main, small, smallAt}) => (
  <div style={{position: 'absolute', top: CHEST_TOP, left: COL.left, right: COL.right, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
    <div style={{display: 'flex', alignItems: 'flex-end', gap: 12}}>
      {big ? <Reveal at={at} until={until} text={big} style={{...titleBig, fontSize: 150}} dur={0.2} /> : null}
      <Reveal at={at + (big ? 0.12 : 0)} until={until} text={main} style={titleMain} />
    </div>
    {small ? <Reveal at={smallAt ?? at + 0.3} until={until} text={small} style={{...titleSmall, marginTop: 10}} /> : null}
  </div>
);

// Список «всё включено» — только текст, слева на груди
const Checklist: React.FC = () => (
  <div style={{position: 'absolute', top: 990, left: COL.left + 20, display: 'flex', flexDirection: 'column'}}>
    {CHECKS.map((c) => (
      <Reveal key={c.text} at={c.at} until={CHECK.until} text={c.text} style={{...titleMain, fontSize: 60, lineHeight: 1}} />
    ))}
    <Reveal at={CHECK.note} until={CHECK.until} text="уже в стоимости" style={{...titleSmall, marginTop: 10}} />
  </div>
);

// Субтитры: Platform, мелкие, строчные, по 1–2 слова, с проявлением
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
  const text = page.words.map((w) => w.t).join(' ');
  const lower = text === 'SKY' ? text : text.replace(/^[А-ЯЁ](?=[а-яё])/, (c) => c.toLowerCase());
  return (
    <div style={{position: 'absolute', top: 1360, left: COL.left, right: COL.right, display: 'flex', justifyContent: 'center'}}>
      <Reveal
        key={page.s}
        at={page.s}
        text={lower}
        dur={Math.min(0.45, Math.max(0.2, page.e - page.s - 0.1))}
        style={{fontFamily: BODY, fontWeight: 500, fontSize: 42, letterSpacing: '-0.03em'}}
      />
    </div>
  );
};

// Звуки сейчас выключены (заказчик: «убери звуки»), компонент не подключён.
// Звуки — по списку заказчика, чистые (без звона) и тихие:
// приближение/отдаление — воздух; выбор варианта — кнопка; появление анимации — мягкий подъём;
// появление текста — щелчок мышки.
export const SoundEffects: React.FC = () => {
  const {fps} = useVideoConfig();
  const sfx = (name: string, at: number, volume: number, dur = 1) => (
    <Sequence key={`${name}${at}`} name={`SFX ${name}`} from={Math.max(0, Math.round(at * fps))} durationInFrames={Math.round(dur * fps)}>
      <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
    </Sequence>
  );
  const WIND = 0.08;
  const MOUSE = 0.14;
  const CLICK = 0.14;
  const REVEAL = 0.08;
  return (
    <>
      {sfx('wind2', 0, WIND, 0.6)}
      {sfx('reveal2', HOOK.flakes - 0.3, REVEAL, 1)}
      {[HOOK.num, HOOK.sub, HOOK.gift, HOOK.ny].map((t) => sfx('mouse2', t, MOUSE, 0.3))}
      {sfx('wind2', HOOK.out - 0.25, WIND, 0.6)}
      {ZOOM_SOUNDS.map((t) => sfx('wind2', t - 0.2, WIND, 0.6))}
      {REASONS.map((r) => sfx('mouse2', r.at, MOUSE, 0.3))}
      {TITLES.map((tt) => sfx('mouse2', tt.at, MOUSE, 0.3))}
      {TITLES.filter((tt) => tt.small).map((tt) => sfx('mouse2', tt.smallAt ?? tt.at + 0.3, MOUSE * 0.7, 0.3))}
      {CHECKS.map((c) => sfx('click2', c.at, CLICK, 0.3))}
      {sfx('mouse2', CHECK.note, MOUSE * 0.7, 0.3)}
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
        <ReasonNum key={r.n} {...r} />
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
    </AbsoluteFill>
  );
};
