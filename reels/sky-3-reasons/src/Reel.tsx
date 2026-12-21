import React, {useEffect, useState} from 'react';
import {Audio, Video} from '@remotion/media';
import {
  AbsoluteFill,
  Easing,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {SUB, TITLE, fontsLoaded} from './fonts';
import {PAGES} from './transcript';

// «3 причины, почему пригласительный в SKY — лучший подарок на Новый год».
// Весь текст — внутри безопасной зоны Instagram (guides/safe-zone-mask.png):
// x 50–1035 (ниже y 1095 — до 950), y 225–1552.
// Только текст, без плашек: заголовки капсом по центру экрана, тонкие субтитры по 2 слова на груди.
// Время — секунды по расшифровке голоса.

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const SHADOW = '0 2px 18px rgba(0,0,0,0.45), 0 1px 3px rgba(0,0,0,0.35)';
const END = 47.45;

// Заголовки сверху. num — номер причины (мелко над заголовком), small — строка под ним.
type Title = {from: number; to: number; lines: string[]; num?: string; small?: {text: string; at: number}; size?: number};
const TITLES: Title[] = [
  {from: 0.0, to: 4.95, lines: ['3 ПРИЧИНЫ'], size: 75},
  {from: 5.06, to: 9.95, num: '01', lines: ['НАСТОЯЩИЙ ОТДЫХ'], small: {text: 'не выезжая из Екатеринбурга', at: 8.48}},
  {from: 11.36, to: 16.2, lines: ['2 ПАНОРАМНЫХ БАССЕЙНА'], small: {text: 'под открытым небом', at: 12.68}},
  {from: 16.52, to: 19.65, num: '02', lines: ['ВСЁ ДЛЯ ОТДЫХА']},
  {from: 22.24, to: 24.8, lines: ['VIP-КОМНАТА'], size: 65},
  {from: 25.1, to: 29.15, lines: ['55 ЭТАЖ'], small: {text: 'бар с видом на город', at: 26.6}},
  {from: 31.84, to: 33.3, lines: ['ИНДИВИДУАЛЬНЫЕ', 'ПАРЕНИЯ']},
  {from: 33.44, to: 36.3, num: '03', lines: ['НИ О ЧЁМ НЕ ДУМАТЬ']},
  {from: 36.42, to: 41.0, lines: ['ВСЁ ВКЛЮЧЕНО'], size: 64, small: {text: 'халат · полотенца · тапочки · парковка', at: 37.44}},
  {from: 41.22, to: 45.2, lines: ['ОТПРАВЬ ЭТО ВИДЕО']},
  {from: 45.4, to: END, lines: ['НАМЁК ПОНЯТЕН']},
];

// Хук: под заголовком фраза собирается по словам вместо субтитров
const HOOK_LINE = [
  {t: 'почему пригласительный', at: 1.38},
  {t: 'в SKY — лучший подарок', at: 2.56},
  {t: 'на Новый год', at: 4.14},
];
const HOOK_END = 4.95;

// Верх блока заголовка: ниже лица и ниже надписи SKY TEAM на футболке.
// С полотенцами и в финале (там надпись ниже) — сразу под подбородком.
const TITLE_TOP = 1310;
const titleTop = (from: number) => (from >= 41.1 ? 1424 : from >= 33.4 ? 1075 : from === 25.1 ? 1350 : from === 31.84 ? 1378 : TITLE_TOP);

// Субтитры прячем, когда те же слова уже стоят заголовком
const CAPTION_OFF: [number, number][] = [
  [0, HOOK_END],
  [5.0, 5.6],
  [16.45, 17.1],
  [33.4, 34.0],
  [7.1, 9.95],
  [11.3, 13.75],
  [31.8, 33.3],
  [34.75, 36.3],
  [36.4, 41.1],
];

// Высота субтитров: под заголовком (в финале — тоже под надписью на футболке)
const CAP_TOP = (t: number) => (t >= 41.1 ? 1497 : t >= 33.4 ? 1200 : 1495);

// Крупность: плавно, без рывков — кадр медленно приближается и отдаляется
// от точки к точке (мягкий разгон и торможение). В финале (после склейки в 41.1) —
// своя крупность от нижнего края, чтобы под надписью на футболке поместился текст.
const ZOOMS = [
  {at: 0, scale: 1.0},
  {at: 2.64, scale: 1.08},
  {at: 5.06, scale: 1.0},
  {at: 7.84, scale: 1.1},
  {at: 10.17, scale: 1.0},
  {at: 16.52, scale: 1.1},
  {at: 19.7, scale: 1.0},
  {at: 25.1, scale: 1.1},
  {at: 27.93, scale: 1.0},
  {at: 33.44, scale: 1.1},
  {at: 36.42, scale: 1.0},
  {at: 41.1, scale: 1.06},
];
const FINAL = {at: 41.1, scale: 1.3};
const SMOOTH = Easing.inOut(Easing.sin);

const zoomAt = (t: number) => {
  if (t >= FINAL.at) return FINAL.scale + interpolate(t - FINAL.at, [0, 6.4], [0, 0.03], clamp);
  return interpolate(
    t,
    ZOOMS.map((z) => z.at),
    ZOOMS.map((z) => z.scale),
    {...clamp, easing: SMOOTH},
  );
};

const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  // Хук: кадр влетает из приближения с размытием
  const slam = interpolate(frame, [0, 9], [0.35, 0], {...clamp, easing: OUT});
  return (
    <AbsoluteFill>
      <Video
        src={staticFile('source.mp4')}
        muted
        style={{
          width: 1080,
          height: 1920,
          // в финале кадр растёт от нижнего края: лицо и надпись на футболке поднимаются,
          // под надписью остаётся место для текста
          transformOrigin: t >= 41.1 ? '50% 100%' : '50% 40%',
          scale: String(zoomAt(t) + slam),
          filter: `blur(${slam * 30}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

// Белая вспышка на первом кадре
const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{backgroundColor: '#fff', opacity: interpolate(frame, [0, 6], [0.6, 0], clamp)}} />;
};

const titleText = (size: number): React.CSSProperties => ({
  fontFamily: TITLE,
  fontWeight: 600,
  fontSize: size,
  lineHeight: 0.95,
  letterSpacing: -1,
  color: '#fff',
  whiteSpace: 'pre',
  textShadow: SHADOW,
});

// Заголовки причин: печатная машинка — буквы появляются по одной, за ними мигает курсор.
// Ненапечатанные буквы прозрачные, поэтому строка не «ездит» по центру.
const TYPE_STEP = 0.05; // секунд на букву
const Typed: React.FC<{lines: string[]; size: number; t: number}> = ({lines, size, t}) => {
  const total = lines.join('').length;
  const typed = Math.min(total, Math.floor(t / TYPE_STEP) + 1);
  const doneAt = total * TYPE_STEP;
  const cursorOn = t < doneAt ? true : t < doneAt + 1.2 && Math.floor((t - doneAt) / 0.3) % 2 === 1;
  let idx = 0;
  return (
    <>
      {lines.map((line) => (
        <div key={line} style={{display: 'flex', height: size * 1.02, paddingTop: size * 0.04}}>
          {line.split('').map((ch, i) => {
            const n = idx++;
            const shown = n < typed;
            const isLast = n === typed - 1;
            return (
              <span key={i} style={{...titleText(size), opacity: shown ? 1 : 0, position: 'relative'}}>
                {ch}
                {isLast && cursorOn ? (
                  <span
                    style={{
                      position: 'absolute',
                      right: -size * 0.1,
                      top: size * 0.08,
                      width: Math.max(3, size * 0.06),
                      height: size * 0.82,
                      backgroundColor: '#fff',
                      boxShadow: SHADOW,
                    }}
                  />
                ) : null}
              </span>
            );
          })}
        </div>
      ))}
    </>
  );
};

// Остальные заголовки: буквы поднимаются из-под линии со смазом, уходят вверх с растворением
const TitleBlock: React.FC<{title: Title}> = ({title}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps; // от начала заголовка
  const dur = title.to - title.from;
  const size = title.size ?? 75;
  const out = interpolate(t, [dur - 0.25, dur], [0, 1], clamp);
  let li = 0;
  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        // ниже лица, на груди
        top: titleTop(title.from),
        opacity: 1 - out,
        translate: `0 ${-out * 30}px`,
      }}
    >
      {title.num ? (
        <div
          style={{
            fontFamily: SUB,
            fontSize: 26,
            letterSpacing: 4,
            color: 'rgba(255,255,255,0.85)',
            textShadow: SHADOW,
            marginBottom: 6,
            opacity: interpolate(t, [0, 0.2], [0, 1], clamp),
          }}
        >
          {title.num} / 03
        </div>
      ) : null}
      {title.num ? (
        <Typed lines={title.lines} size={size} t={t} />
      ) : (
        title.lines.map((line) => (
          <div key={line} style={{display: 'flex', overflow: 'hidden', height: size * 1.02, paddingTop: size * 0.04}}>
            {line.split('').map((ch, i) => {
              const k = (t - li++ * 0.025) * fps;
              const p = interpolate(k, [0, 9], [0, 1], {...clamp, easing: OUT});
              return (
                <span
                  key={i}
                  style={{
                    ...titleText(size),
                    translate: `0 ${(1 - p) * size * 0.9}px`,
                    filter: `blur(${(1 - p) * 8}px)`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>
        ))
      )}
      {title.small ? <SmallLine text={title.small.text} at={title.small.at - title.from} /> : null}
    </AbsoluteFill>
  );
};

const SmallLine: React.FC<{text: string; at: number}> = ({text, at}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = interpolate(frame - at * fps, [0, 10], [0, 1], {...clamp, easing: OUT});
  return (
    <div
      style={{
        fontFamily: SUB,
        fontSize: 32,
        color: '#fff',
        textShadow: SHADOW,
        marginTop: 10,
        opacity: p,
        translate: `0 ${(1 - p) * 16}px`,
        filter: `blur(${(1 - p) * 6}px)`,
      }}
    >
      {text}
    </div>
  );
};

// Хук: фраза под «3 ПРИЧИНЫ» складывается по мере речи
const HookLine: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const out = interpolate(frame / fps, [HOOK_END - 0.25, HOOK_END], [1, 0], clamp);
  return (
    <AbsoluteFill style={{alignItems: 'center', top: TITLE_TOP + 95, opacity: out}}>
      {HOOK_LINE.map((l) => {
        const p = interpolate(frame - l.at * fps, [0, 9], [0, 1], {...clamp, easing: OUT});
        return (
          <div
            key={l.t}
            style={{
              fontFamily: SUB,
              fontSize: 38,
              lineHeight: 1.2,
              color: '#fff',
              textShadow: SHADOW,
              opacity: p,
              translate: `0 ${(1 - p) * 18}px`,
              filter: `blur(${(1 - p) * 6}px)`,
            }}
          >
            {l.t}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// Субтитры: белые, тонкие, по 2 слова, на груди; ещё не сказанное слово — полупрозрачное
const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (CAPTION_OFF.some(([a, b]) => t >= a && t < b)) return null;
  const idx = PAGES.findIndex((p, i) => t >= p.s && t < (PAGES[i + 1]?.s ?? END));
  if (idx < 0) return null;
  const page = PAGES[idx];
  const shownTill = Math.min(page.e + 0.6, PAGES[idx + 1]?.s ?? END);
  if (t > shownTill) return null;
  const p = interpolate(t - page.s, [0, 0.2], [0, 1], {...clamp, easing: OUT});
  return (
    <AbsoluteFill style={{alignItems: 'center', top: CAP_TOP(t)}}>
      <div
        style={{
          fontFamily: SUB,
          fontWeight: 400,
          fontSize: 48,
          color: '#fff',
          textShadow: SHADOW,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          maxWidth: 800,
          gap: 14,
          translate: `0 ${(1 - p) * 10}px`,
        }}
      >
        {page.w.map((w, i) => (
          <span key={i} style={{opacity: t >= w.s - 0.05 ? 1 : 0.4}}>
            {w.t}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// Мелкие метки по углам
const Corners: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [12, 24], [0, 0.85], clamp);
  const st: React.CSSProperties = {position: 'absolute', top: 240, fontFamily: SUB, fontSize: 28, color: '#fff', textShadow: SHADOW, opacity: o};
  return (
    <AbsoluteFill>
      <div style={{...st, left: 70}}>подарок на Новый год</div>
      <div style={{...st, right: 70}}>SKY INFINITY POOL</div>
    </AbsoluteFill>
  );
};

// Звуков-эффектов нет (по просьбе убраны): только голос и фоновая музыка

export const Reel: React.FC = () => {
  const {fps} = useVideoConfig();
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);
  const f = (s: number) => Math.round(s * fps);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <Footage />
      <Flash />
      <Corners />
      {TITLES.map((title) => (
        <Sequence key={title.from} from={f(title.from)} durationInFrames={f(title.to - title.from)} layout="none">
          <TitleBlock title={title} />
        </Sequence>
      ))}
      <HookLine />
      <Captions />
      <Audio src={staticFile('source.mp4')} />
      {/* Фоновая музыка (трек заказчицы): тихо под голосом, плавно входит и уходит */}
      <Audio
        src={staticFile('bg.m4a')}
        trimBefore={f(0.55)}
        volume={(fr) => 0.1 * interpolate(fr, [0, 10, f(END) - 25, f(END)], [0, 1, 1, 0], clamp)}
      />
    </AbsoluteFill>
  );
};
