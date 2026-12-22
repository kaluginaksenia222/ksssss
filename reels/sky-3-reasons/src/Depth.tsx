import React, {useEffect, useState} from 'react';
import {Audio, Video} from '@remotion/media';
import {
  AbsoluteFill,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont} from '@remotion/fonts';
import {CARDS, CARDS_TO, CHAT, ITEMS, Item, SCENES} from './depth-data';

// Стиль «Слово за головой»: крупное белое слово стоит за героиней, рядом — тонкие строки,
// обводка от руки, световая полоса, живые карточки, переписка. Весь шрифт — только белый.
// Правила и тайминги описаны в .claude/skills/depth-title-montage/SKILL.md

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const WHITE = '#FFFFFF';
const END = 1424;

export const fonts = Promise.all([
  // крупные заголовки — узкий шрифт, как в ролике sky-gift
  loadFont({family: 'SofiaCyr', url: staticFile('fonts/sofia-sans-extra-condensed-cyrillic-700-normal.woff2'), weight: '700'}),
  loadFont({family: 'SofiaLat', url: staticFile('fonts/sofia-sans-extra-condensed-latin-700-normal.woff2'), weight: '700'}),
  ...(['400', '500', '900'] as const).flatMap((weight) => [
    loadFont({family: 'MontCyr', url: staticFile(`fonts/montserrat-cyrillic-${weight}-normal.woff2`), weight}),
    loadFont({family: 'MontLat', url: staticFile(`fonts/montserrat-latin-${weight}-normal.woff2`), weight}),
  ]),
]);
export const FONT = 'MontLat, MontCyr, sans-serif';
const TITLE = 'SofiaLat, SofiaCyr, sans-serif';
const TITLE_K = 1; // общий размер крупных заголовков
const WEIGHT = {hook: 700, big: 700, beam: 700, bold: 500, thin: 500} as const;

// Слово не выходит за безопасную зону (x 55–1025); с обводкой — уже, чтобы петля легла вокруг
const fitCache: Record<string, number> = {};
const fit = (it: Item): number => {
  if (it.kind === 'thin' || it.kind === 'bold') return it.size;
  const key = it.text + it.at;
  const size = it.size * TITLE_K;
  if (!fitCache[key]) {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = `700 200px ${TITLE}`;
    const n = it.text.length;
    const w = ([...it.text].reduce((a, c) => a + ctx.measureText(c).width, 0) / 200 + 0.01 * n) * size + (it.gap ?? 0) * (n - 1);
    const max = it.align === 'left' ? 1010 - it.x : it.oval ? 730 : 830;
    fitCache[key] = size * Math.min(1, max / w);
  }
  return fitCache[key];
};

const place = (it: Item): React.CSSProperties => ({
  position: 'absolute',
  top: it.y,
  left: it.align === 'right' ? undefined : it.x,
  right: it.align === 'right' ? 1080 - it.x : undefined,
  translate: it.align ? '0 -50%' : '-50% -50%',
  whiteSpace: 'pre',
  fontFamily: it.kind === 'thin' || it.kind === 'bold' ? FONT : TITLE,
  fontWeight: WEIGHT[it.kind],
  fontSize: fit(it),
  lineHeight: 1,
  letterSpacing: it.kind !== 'thin' && it.kind !== 'bold' ? '0.01em' : '-0.02em',
  color: WHITE,
});

// Хук: моменты прокрутки цифры и появления слова
const HOOK_ROLL = [0, 0.18, 0.36];
const HOOK_WORD = 0.5;

// Обводка от руки: незамкнутая петля рисуется вокруг слова
const Oval: React.FC<{it: Item; t: number}> = ({it, t}) => {
  const p = interpolate(t, [0.3, 0.85], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const h = fit(it) * 1.45;
  return (
    <svg
      viewBox="0 0 1000 300"
      preserveAspectRatio="none"
      style={{position: 'absolute', left: 115, width: 850, height: h, top: it.y - h / 2, overflow: 'visible'}}
    >
      <path
        d="M 930 70 C 760 -5 300 -10 110 62 C -55 130 20 238 250 272 C 520 305 880 280 965 190 C 1020 120 900 40 690 22"
        fill="none"
        stroke={WHITE}
        strokeWidth={4}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
        strokeDasharray={`${p} 2`}
        opacity={p > 0 ? 1 : 0}
      />
    </svg>
  );
};

export const Text: React.FC<{it: Item}> = ({it}) => {
  const {fps} = useVideoConfig();
  const t = useCurrentFrame() / fps - it.at;
  const life = it.to - it.at;
  if (t < 0 || t >= life) return null;
  const out = interpolate(t, [life - 0.17, life], [0, 1], clamp);
  const wrap: React.CSSProperties = {opacity: 1 - out, filter: out > 0 ? `blur(${out * 14}px)` : undefined};
  const chars = [...it.text];

  if (it.kind === 'hook') {
    const [num, word] = it.text.split(' ');
    const size = fit(it);
    return (
      <div style={wrap}>
        <div style={{...place(it), display: 'flex', gap: size * 0.26}}>
          {/* цифра прокручивается 1 → 2 → 3, как на счётчике */}
          <span style={{position: 'relative', display: 'inline-block'}}>
            <span style={{opacity: 0}}>{num}</span>
            {HOOK_ROLL.map((at, k) => {
              const p = k === 0 ? 1 : interpolate(t, [at, at + 0.14], [0, 1], {...clamp, easing: OUT});
              const next = HOOK_ROLL[k + 1];
              const q = next === undefined ? 0 : interpolate(t, [next, next + 0.14], [0, 1], {...clamp, easing: OUT});
              return (
                <span
                  key={k}
                  style={{
                    position: 'absolute', inset: 0, textAlign: 'center', opacity: Math.min(p, 1 - q),
                    translate: `0 ${(1 - p) * size * 0.7 - q * size * 0.7}px`,
                    filter: p < 1 || q > 0 ? `blur(${(1 - p + q) * 12}px)` : undefined,
                  }}
                >
                  {k + 1}
                </span>
              );
            })}
          </span>
          {/* слово поднимается из-за головы, буквы — от середины к краям */}
          <span>
            {[...word].map((ch, i) => {
              const d = Math.abs(i - (word.length - 1) / 2) * 0.04;
              const p = interpolate(t - HOOK_WORD - d, [0, 0.42], [0, 1], {...clamp, easing: OUT});
              return (
                <span key={i} style={{display: 'inline-block', opacity: Math.min(1, p * 1.6), translate: `0 ${(1 - p) * size * 1.5}px`, filter: p < 1 ? `blur(${(1 - p) * 14}px)` : undefined}}>
                  {ch}
                </span>
              );
            })}
          </span>
        </div>
      </div>
    );
  }

  if (it.kind === 'beam') {
    // Слово мягко открывается слева направо, без световой плашки
    const p = interpolate(t, [0, 0.38], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
    const mask = p < 1 ? `linear-gradient(90deg, #000 ${p * 125 - 25}%, transparent ${p * 125}%)` : undefined;
    return (
      <div style={wrap}>
        <div style={place(it)}>
          <span style={{maskImage: mask, display: 'inline-block'}}>{it.text}</span>
        </div>
      </div>
    );
  }

  const step = it.kind === 'big' ? 0.028 : 0.014;
  const dur = it.kind === 'big' ? 0.3 : 0.24;
  return (
    <div style={wrap}>
      <div style={{...place(it)}}>
        {chars.map((ch, i) => {
          const p = interpolate(t - i * step, [0, dur], [0, 1], {...clamp, easing: OUT});
          return (
            <span
              key={i}
              style={{
                display: 'inline-block',
                opacity: p,
                marginRight: i < chars.length - 1 ? it.gap : undefined,
                translate: it.kind === 'big' ? `${(1 - p) * 46}px 0` : `0 ${(1 - p) * 14}px`,
                filter: p < 1 ? `blur(${(1 - p) * (it.kind === 'big' ? 18 : 7)}px)` : undefined,
              }}
            >
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          );
        })}
      </div>
      {it.oval ? <Oval it={it} t={t} /> : null}
    </div>
  );
};

// Начала разделов: переход через размытие и мягкий свет
export const SOFT_CUTS = [150, 489, 744, 1002, 1233];

export const Shot: React.FC<{s: (typeof SCENES)[number]; clean?: boolean; mask?: boolean}> = ({s, clean, mask}) => {
  const local = useCurrentFrame();
  const len = s.to - s.f;
  const scale = interpolate(local, [0, len], s.push, {...clamp, easing: Easing.inOut(Easing.sin)});
  const inBlur = SOFT_CUTS.includes(s.f) || s.f === 0 ? interpolate(local, [0, 9], [26, 0], {...clamp, easing: OUT}) : 0;
  const outBlur = SOFT_CUTS.includes(s.to) ? interpolate(local, [len - 5, len], [0, 22], clamp) : 0;
  const blur = inBlur + outBlur;
  const move: React.CSSProperties = {width: 1080, height: 1920, position: 'absolute', transformOrigin: `${s.ox}px ${s.oy}px`, scale: String(scale)};
  const here = clean ? [] : ITEMS.filter((i) => i.behind && i.at * 30 < s.to && i.to * 30 > s.f);
  return (
    <AbsoluteFill style={{filter: blur > 0.2 ? `blur(${blur}px)` : undefined, scale: blur > 0.2 ? '1.04' : undefined}}>
      {mask ? null : <Video src={staticFile(s.clip ?? 'source_orig.mp4')} trimBefore={s.clip ? 0 : s.f} muted style={move} />}
      <Sequence from={-s.f} layout="none">
        {here.map((it) => (
          <Text key={it.text + it.at} it={it} />
        ))}
      </Sequence>
      {s.fg && !clean ? <OffthreadVideo transparent src={staticFile(`fg_${s.fg}.webm`)} muted style={mask ? {...move, filter: 'brightness(0)'} : move} /> : null}
    </AbsoluteFill>
  );
};

export const Light: React.FC<{f: number; power: number}> = ({f, power}) => {
  const k = useCurrentFrame() - f;
  if (k < -4 || k > 12) return null;
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 50% 35%, #fff 0%, rgba(255,255,255,0.55) 75%)',
        opacity: interpolate(k, [-4, 0, 12], [0, power, 0], clamp),
      }}
    />
  );
};

export const Cards: React.FC<{only?: number}> = ({only}) => {
  const {fps} = useVideoConfig();
  const t = useCurrentFrame() / fps;
  return (
    <>
      {CARDS.map((c, i) => {
        if (t < c.at || t >= CARDS_TO || (only !== undefined && only !== i)) return null;
        const p = interpolate(t - c.at, [0, 0.4], [0, 1], {...clamp, easing: OUT});
        const out = interpolate(t, [CARDS_TO - 0.17, CARDS_TO], [0, 1], clamp);
        const side = c.x < 540 ? -1 : 1;
        return (
          <div
            key={c.src}
            style={{
              position: 'absolute',
              left: c.x,
              top: c.y + Math.sin(t * 1.6 + i * 1.4) * 5,
              width: 190,
              height: 280,
              borderRadius: 20,
              overflow: 'hidden',
              border: '4px solid #fff',
              opacity: p * (1 - out),
              translate: `${side * (1 - p) * 240}px 0`,
              rotate: `${c.r + side * (1 - p) * 10}deg`,
              filter: p < 1 || out > 0 ? `blur(${(1 - p) * 14 + out * 14}px)` : undefined,
            }}
          >
            <Img src={staticFile(`depth/${c.src}.jpg`)} style={{width: '100%', height: '100%', objectFit: 'cover', scale: String(1.05 + (t - c.at) * 0.04)}} />
          </div>
        );
      })}
    </>
  );
};

export const Chat: React.FC<{only?: number}> = ({only}) => {
  const {fps} = useVideoConfig();
  const t = useCurrentFrame() / fps;
  return (
    <>
      {CHAT.map((m, i) => {
        if (t < m.from - 0.1 || (only !== undefined && only !== i)) return null;
        const p = interpolate(t, [m.from - 0.1, m.from + 0.2], [0, 1], {...clamp, easing: OUT});
        const n = Math.floor(interpolate(t, [m.from, m.typed], [0, m.text.length], clamp));
        const sent = interpolate(t, [m.sent, m.sent + 0.22], [0, 1], {...clamp, easing: OUT});
        const cursor = t < m.sent && Math.floor(t * 3) % 2 === 0;
        return (
          <div
            key={m.text}
            style={{
              position: 'absolute',
              left: m.me ? 270 : 90,
              width: 670,
              top: m.y,
              height: 88,
              borderRadius: 44,
              background: 'rgba(255,255,255,0.16)',
              backdropFilter: 'blur(18px)',
              border: '2px solid rgba(255,255,255,0.7)',
              display: 'flex',
              alignItems: 'center',
              paddingLeft: 34,
              boxSizing: 'border-box',
              fontFamily: FONT,
              fontWeight: 500,
              fontSize: 38,
              letterSpacing: '-0.02em',
              color: WHITE,
              opacity: p,
              translate: `0 ${(1 - p) * 40}px`,
              filter: p < 1 ? `blur(${(1 - p) * 10}px)` : undefined,
            }}
          >
            {m.text.slice(0, n)}
            <span style={{opacity: cursor ? 1 : 0, fontWeight: 400}}>|</span>
            <svg width={56} height={56} viewBox="-28 -28 56 56" style={{position: 'absolute', right: 15}}>
              <circle r={26} fill="none" stroke={WHITE} strokeWidth={2.5} />
              <path d="M -9 -11 L 14 0 L -9 11 L -5 0 Z" fill={WHITE} opacity={1 - sent} transform={`translate(${sent * 26} 0)`} />
              <path d="M -11 1 L -3 9 L 12 -8" fill="none" stroke={WHITE} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${sent} 2`} opacity={sent > 0 ? 1 : 0} />
            </svg>
          </div>
        );
      })}
    </>
  );
};

// ─── Звук ───
// Чтобы поставить звуки заказчицы: положить файлы в public/sfx2 с этими же именами.
export const SFX = {
  air: {file: 'whoosh-short', v: 0.1},
  hit: {file: 'impact-bass-1', v: 0.065},
  click: {file: 'click-soft', v: 0.13},
  key: {file: 'key-press', v: 0.16},
  type: {file: 'typing', v: 0.25},
  send: {file: 'pop', v: 0.07},
};
const MUSIC = 0.14;
const MUSIC_FROM = 16; // кадры: пауза в начале трека
export const SOUNDS: [keyof typeof SFX, number, number?][] = [
  // хук: щелчки счётчика, воздух на подъёме слова, мягкий удар в конце
  ...HOOK_ROLL.map((t): [keyof typeof SFX, number] => ['key', t]),
  ['air', HOOK_WORD - 0.1],
  ['hit', HOOK_WORD + 0.12],
  ...SOFT_CUTS.map((f): [keyof typeof SFX, number] => ['air', f / 30 - 0.2]),
  ...[5.06, 16.5, 33.44].map((t): [keyof typeof SFX, number] => ['hit', t]),
  // крупное слово — короткий воздух, кроме тех, что совпали со сменой сцены
  ...ITEMS.filter((i) => i.kind === 'big' && !/^[123]$/.test(i.text) && !SOFT_CUTS.some((f) => Math.abs(f / 30 - i.at) < 0.5) && i.at > 0.2).map(
    (i): [keyof typeof SFX, number] => ['air', i.at - 0.08],
  ),
  ...ITEMS.filter((i) => i.kind === 'beam').map((i): [keyof typeof SFX, number] => ['click', i.at + 0.05]),
  ...CARDS.map((c): [keyof typeof SFX, number] => ['click', c.at + 0.05]),
  ...ITEMS.filter((i) => i.text.startsWith('+')).map((i): [keyof typeof SFX, number] => ['key', i.at]),
  ...CHAT.flatMap((m): [keyof typeof SFX, number, number?][] => [
    ['type', m.from, m.typed - m.from],
    ['send', m.sent],
  ]),
];
const Sound: React.FC = () => {
  const {fps} = useVideoConfig();
  return (
    <>
      {SOUNDS.map(([k, at, dur], i) => (
        <Sequence key={i} name={`SFX ${k}`} from={Math.max(0, Math.round(at * fps))} durationInFrames={Math.round((dur ?? 2) * fps)} layout="none">
          <Audio src={staticFile(`sfx2/${SFX[k].file}.wav`)} volume={SFX[k].v} />
        </Sequence>
      ))}
    </>
  );
};

// Слои для CapCut на iPad: video — всё без титров, big — крупные заголовки, small — мелкий текст.
// Титры на чёрном фоне: в CapCut слою ставится режим «Экран», чёрное исчезает без потерь для белого текста.
export type Layer = 'video' | 'clean' | 'big' | 'small'; // clean — видео ещё и без фото и переписки
export const Depth: React.FC<{layer?: Layer}> = ({layer}) => {
  const [handle] = useState(() => delayRender('fonts'));
  const [ready, setReady] = useState(false);
  const frame = useCurrentFrame();
  useEffect(() => {
    fonts.then(() => setReady(true));
  }, []);
  // Слова измеряем (fit) только когда шрифт уже загружен
  useEffect(() => {
    if (ready) continueRender(handle);
  }, [ready, handle]);
  if (!ready) return null;
  return (
    <AbsoluteFill lang="ru" style={{backgroundColor: '#000'}}>
      {SCENES.map((s) => (
        <Sequence key={s.f} from={s.f} durationInFrames={s.to - s.f} layout="none">
          {layer === 'small' ? null : <Shot s={s} clean={layer === 'video' || layer === 'clean'} mask={layer === 'big'} />}
        </Sequence>
      ))}
      {layer === 'big' || layer === 'small' ? null : (
        <>
          <Light f={0} power={0.5} />
          {SOFT_CUTS.map((f) => (
            <Light key={f} f={f} power={0.6} />
          ))}
          {layer === 'clean' ? null : <Cards />}
        </>
      )}
      {layer === 'clean' ? null : ITEMS.filter((i) => !i.behind && (!layer || layer === (i.kind === 'thin' || i.kind === 'bold' ? 'small' : 'big'))).map((it) => (
        <Text key={it.text + it.at} it={it} />
      ))}
      {layer && layer !== 'video' ? null : <Chat />}
      {layer && layer !== 'small' ? null : <div
        style={{
          position: 'absolute', top: 240, left: 70, right: 70, display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontWeight: 500, fontSize: 24, letterSpacing: '0.04em',
          color: WHITE, opacity: interpolate(frame, [10, 22], [0, 1], clamp),
        }}
      >
        <span>ЕКАТЕРИНБУРГ</span>
        <span>SKY INFINITY POOL</span>
      </div>}
      <Audio src={staticFile('source.mp4')} />
      <Sound />
      {/* Музыка заказчицы: тихо под голосом, плавно входит и уходит */}
      <Audio
        src={staticFile('bg.m4a')}
        trimBefore={MUSIC_FROM}
        volume={(f) => MUSIC * interpolate(f, [0, 8, END - 30, END - 1], [0, 1, 1, 0], clamp)}
      />
    </AbsoluteFill>
  );
};
export const DEPTH_FRAMES = END;
