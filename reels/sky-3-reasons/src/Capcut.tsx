// Материалы для проекта CapCut: каждый титр, фото и сообщение — отдельный кусок с прозрачным фоном.
// Все куски лежат подряд в одном файле, на таймлинию CapCut их раскладывает scripts/capcut/build.py
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Easing, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {Cards, Chat, FONT, Light, SFX, SOFT_CUTS, SOUNDS, Shot, Text, fonts} from './Depth';
import {CARDS, CARDS_TO, CHAT, ITEMS, SCENES} from './depth-data';

const END = 1424;
type Part = {name: string; start: number; dur: number; pack: number; behind: boolean; el: React.ReactNode};
const GAP = 2; // пустые кадры между кусками, чтобы соседний титр не мелькнул

const pack = (list: Omit<Part, 'pack'>[]): Part[] => {
  let at = 0;
  return list.map((p) => {
    const r = {...p, pack: at};
    at += p.dur + GAP;
    return r;
  });
};
const range = (from: number, to: number) => {
  const start = Math.max(0, Math.floor(from * 30));
  return {start, dur: Math.min(END, Math.ceil(to * 30)) - start};
};
export const PARTS = pack([
  ...ITEMS.map((it) => ({name: it.text, ...range(it.at, it.to), behind: !!it.behind, el: <Text it={it} />})),
  ...CARDS.map((c, i) => ({name: `фото ${i + 1}`, ...range(c.at, CARDS_TO), behind: false, el: <Cards only={i} />})),
  ...CHAT.map((m, i) => ({name: m.text, ...range(m.from - 0.1, END / 30), behind: false, el: <Chat only={i} />})),
]);
// Переходы между разделами: размытие и мягкий свет
export const JOINS = pack(
  [0, ...SOFT_CUTS].map((f) => {
    const start = Math.max(0, f - 5);
    return {
      name: `переход ${f}`, start, dur: f + 13 - start, behind: false,
      el: (
        <>
          {SCENES.map((s) => (
            <Sequence key={s.f} from={s.f} durationInFrames={s.to - s.f} layout="none">
              <Shot s={s} clean />
            </Sequence>
          ))}
          <Light f={f} power={f === 0 ? 0.5 : 0.6} />
        </>
      ),
    };
  }),
);
const total = (l: Part[]) => l[l.length - 1].pack + l[l.length - 1].dur + GAP;
export const PARTS_FRAMES = total(PARTS);
export const JOINS_FRAMES = total(JOINS);

const Packed: React.FC<{list: Part[]}> = ({list}) => {
  const [handle] = useState(() => delayRender('fonts'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    fonts.then(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) continueRender(handle);
  }, [ready, handle]);
  if (!ready) return null;
  return (
    <AbsoluteFill lang="ru">
      {list.map((p) => (
        <Sequence key={p.pack} from={p.pack} durationInFrames={p.dur} layout="none">
          <Sequence from={-p.start} layout="none">
            {p.el}
          </Sequence>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

// Силуэт героини для титров «за головой»
const Figure: React.FC<{s: (typeof SCENES)[number]}> = ({s}) => {
  const scale = interpolate(useCurrentFrame(), [0, s.to - s.f], s.push, {extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin)});
  return (
    <OffthreadVideo
      transparent
      muted
      src={staticFile(`fg_${s.fg}.webm`)}
      style={{width: 1080, height: 1920, position: 'absolute', transformOrigin: `${s.ox}px ${s.oy}px`, scale: String(scale)}}
    />
  );
};
export const CapTitles: React.FC = () => <Packed list={PARTS} />;
export const CapJoins: React.FC = () => <Packed list={JOINS} />;
export const CapFigures: React.FC = () => (
  <Packed
    list={PARTS.map((p) => ({
      ...p,
      el: p.behind
        ? SCENES.filter((s) => s.fg && s.f < p.start + p.dur && s.to > p.start).map((s) => (
            <Sequence key={s.f} from={s.f} durationInFrames={s.to - s.f} layout="none">
              <Figure s={s} />
            </Sequence>
          ))
        : null,
    }))}
  />
);
export const CapLabels: React.FC = () => (
  <div style={{position: 'absolute', top: 240, left: 70, right: 70, display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontWeight: 500, fontSize: 24, letterSpacing: '0.04em', color: '#fff'}}>
    <span>ЕКАТЕРИНБУРГ</span>
    <span>SKY INFINITY POOL</span>
  </div>
);
// Раскладка для сборщика проекта: читается как props композиции CapTitles
const flat = (l: Part[]) => l.map(({name, start, dur, pack: at, behind}) => ({name, start, dur, pack: at, behind}));
export const LAYOUT = {
  parts: flat(PARTS),
  joins: flat(JOINS),
  scenes: SCENES,
  sounds: SOUNDS.map(([k, at, dur]) => ({file: SFX[k].file, v: SFX[k].v, at, dur: dur ?? null})),
};
