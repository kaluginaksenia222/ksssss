import React from 'react';
import {Audio} from '@remotion/media';
import {loadFont} from '@remotion/fonts';
import {
  AbsoluteFill,
  interpolate,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
} from 'remotion';

const FPS = 30;
export const DURATION = Math.floor(16.55 * FPS);
const s = (sec: number) => Math.round(sec * FPS);

// ---------- fonts ----------
const SANS = 'Mont';
const SERIF = 'Corm';
for (const sub of ['cyrillic', 'latin']) {
  loadFont({family: SANS, url: staticFile(`fonts/montserrat-${sub}-300-normal.woff2`), weight: '300'});
  loadFont({family: SANS, url: staticFile(`fonts/montserrat-${sub}-400-normal.woff2`), weight: '400'});
  loadFont({family: SANS, url: staticFile(`fonts/montserrat-${sub}-500-normal.woff2`), weight: '500'});
  loadFont({family: SANS, url: staticFile(`fonts/montserrat-${sub}-700-normal.woff2`), weight: '700'});
  loadFont({family: SERIF, url: staticFile(`fonts/cormorant-garamond-${sub}-500-normal.woff2`), weight: '500'});
  loadFont({family: SERIF, url: staticFile(`fonts/cormorant-garamond-${sub}-500-italic.woff2`), weight: '500', style: 'italic'});
}

// ---------- typewriter ----------
type Tone = 'light' | 'dark' | 'label';
const TONES: Record<Tone, {ink: string; shadow: string}> = {
  label: {ink: '#ffffff', shadow: '0 2px 4px rgba(0,0,0,0.55), 0 0 16px rgba(0,0,0,0.45), 0 0 34px rgba(0,0,0,0.25)'},
  light: {ink: '#ffffff', shadow: '0 2px 14px rgba(0,0,0,0.45), 0 0 3px rgba(0,0,0,0.25)'},
  dark: {ink: '#2a2321', shadow: '0 1px 10px rgba(255,255,255,0.55)'},
};

const CPS = 16; // letters per second
const DIM = 0.32; // not yet typed letters: dim, like in the reference
const LEAD = 4; // frames for the dim line to appear before typing starts

const typedFrame = (start: number, i: number) => start + LEAD + Math.round((i * FPS) / CPS);

type Line = {text: string; size: number; weight?: 300 | 400 | 500 | 700; spacing?: number};

const TypeBlock: React.FC<{
  lines: Line[];
  from: number;
  to: number;
  x: number;
  y: number;
  tone: Tone;
  align?: 'left' | 'right' | 'center';
}> = ({lines, from, to, x, y, tone, align = 'left'}) => {
  const f = useCurrentFrame();
  if (f < from || f > to) return null;
  const t = TONES[tone];
  const appear = interpolate(f, [from, from + LEAD], [0, 1], {extrapolateRight: 'clamp'});
  const leave = interpolate(f, [to - 7, to], [1, 0], {extrapolateLeft: 'clamp'});
  const lift = interpolate(f, [from, from + 8], [10, 0], {extrapolateRight: 'clamp'});
  let idx = 0;
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        ...(align === 'left' ? {left: x} : align === 'right' ? {right: 1080 - x} : {left: 0, right: 0}),
        textAlign: align,
        opacity: appear * leave,
        transform: `translateY(${lift}px)`,
        filter: `blur(${(1 - leave) * 6}px)`,
        color: t.ink,
        textShadow: t.shadow,
        fontFamily: SANS,
        lineHeight: 1.12,
        whiteSpace: 'pre',
      }}
    >
      {lines.map((ln, li) => (
        <div key={li} style={{fontSize: ln.size, fontWeight: ln.weight ?? 300, letterSpacing: ln.spacing ?? 0}}>
          {[...ln.text].map((ch, ci) => {
            const at = typedFrame(from, idx++);
            const on = interpolate(f, [at, at + 2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
            return (
              <span key={ci} style={{opacity: DIM + (1 - DIM) * on}}>
                {ch}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// typewriter clicks: one per letter, spaces are silent
const Clicks: React.FC<{lines: Line[]; from: number}> = ({lines, from}) => {
  const chars = lines.flatMap((l) => [...l.text]);
  return (
    <>
      {chars.map((ch, i) =>
        ch.trim() === '' ? null : (
          <Sequence key={i} from={typedFrame(from, i)} durationInFrames={4}>
            <Audio src={staticFile('sfx/key.wav')} volume={0.55 + ((i * 7) % 5) * 0.06} />
          </Sequence>
        ),
      )}
    </>
  );
};

// ---------- title (hook) ----------
const Title: React.FC<{from: number; to: number}> = ({from, to}) => {
  const f = useCurrentFrame();
  if (f < from || f > to) return null;
  const leave = interpolate(f, [to - 8, to], [1, 0], {extrapolateLeft: 'clamp'});
  const word = (d: number) => {
    const p = interpolate(f, [from + d, from + d + 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
    return {opacity: p * leave, filter: `blur(${(1 - p) * 10 + (1 - leave) * 6}px)`, transform: `translateY(${(1 - p) * 14}px)`};
  };
  const shadow = '0 3px 22px rgba(0,0,0,0.45)';
  return (
    <div style={{position: 'absolute', top: 250, left: 62, textAlign: 'left', textShadow: shadow}}>
      <div style={{fontFamily: SERIF, fontWeight: 500, fontSize: 118, lineHeight: 0.92, color: '#fff', ...word(9)}}>
        дофаминовый
      </div>
      <div
        style={{fontFamily: SERIF, fontStyle: 'italic', fontWeight: 500, fontSize: 118, lineHeight: 0.92, color: '#F4E9B0', ...word(15)}}
      >
        новый год
      </div>
    </div>
  );
};

// ---------- script ----------
type Item = {lines: Line[]; from: number; to: number; x: number; y: number; tone: Tone; align?: 'left' | 'right' | 'center'; silent?: boolean};

const cap = (text: string): Line => ({text, size: 40});
const name = (text: string): Line => ({text, size: 46, weight: 500});
const art = (num: string): Line => ({text: `арт. ${num}`, size: 54, weight: 700, spacing: 1});

const LABEL_Y = 880; // middle of the frame

const ITEMS: Item[] = [
  // hook: small line over the title
  {lines: [cap('посуда для настроения')], from: s(0.1), to: s(2.25), x: 70, y: 190, tone: 'light'},
  // boxes
  {lines: [cap('праздник начинается'), cap('со стола')], from: s(2.35), to: s(3.78), x: 90, y: 120, tone: 'dark'},
  // glasses
  {lines: [name('бокалы'), art('5743997020')], from: s(3.9), to: s(5.38), x: 0, y: LABEL_Y, tone: 'label', align: 'center'},
  // butter dish: table shot, then in hands
  {lines: [name('маслёнка'), art('5803175456')], from: s(5.5), to: s(8.85), x: 0, y: LABEL_Y, tone: 'label', align: 'center'},
  // glass jar
  {lines: [name('стеклянная банка'), art('5743882667')], from: s(8.95), to: s(11.78), x: 0, y: LABEL_Y, tone: 'label', align: 'center'},
  // baking dish
  {lines: [name('форма для запекания'), art('5743816294')], from: s(11.9), to: s(14.38), x: 0, y: LABEL_Y, tone: 'label', align: 'center'},
  // two jars
  {lines: [name('две банки'), art('5743772173')], from: s(14.5), to: s(16.55), x: 0, y: LABEL_Y, tone: 'label', align: 'center'},
];

export const Dopamine: React.FC = () => {
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <OffthreadVideo src={staticFile('src.mp4')} muted />
      <Title from={s(0)} to={s(2.25)} />
      {ITEMS.map((it, i) => (
        <TypeBlock key={i} {...it} />
      ))}
      {ITEMS.map((it, i) => (it.silent ? null : <Clicks key={i} from={it.from} lines={it.lines} />))}
    </AbsoluteFill>
  );
};
