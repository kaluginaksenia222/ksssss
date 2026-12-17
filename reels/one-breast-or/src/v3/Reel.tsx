import React, {useEffect, useState} from 'react';
import {Audio, Video} from '@remotion/media';
import {loadFont} from '@remotion/fonts';
import {AbsoluteFill, continueRender, delayRender, Freeze, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {fontsLoaded} from '../design/fonts';
import {COLORS, EASE} from '../design/tokens';
import {Final, HookQuestion, MONTSERRAT, Plan, Symmetry} from './breast';
import {PAGES} from './transcript';
import {InstagramHandle} from './ui';

// «Подтяжка одной груди + абдоминопластика» — врач в операционной.
// Хук: наезд с лица + вопрос «подтяжка одной груди?» → «да, можно». Дальше 2 анимации и финал,
// все по центру в одной зоне. Субтитры — тонкий Montserrat с маленькой буквы.
// Звук только на хуке, лёгкая музыка фоном. Время — секунды нарезки (cuts.json).

const stolzlLoaded = loadFont({family: 'Stolzl', url: staticFile('stolzl/Stolzl-Bold.ttf'), weight: '700'});
const montLoaded = Promise.all([
  loadFont({family: 'MontserratCyr', url: staticFile('fonts/montserrat-cyrillic-300-normal.woff2'), weight: '300'}),
  loadFont({family: 'MontserratLat', url: staticFile('fonts/montserrat-latin-300-normal.woff2'), weight: '300'}),
]);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const FACE = {cx: 540, cy: 790};
// [время, масштаб, плавно?]. 26.8–32.2 — крупный план живота (своя склейка камеры), там без зума.
const ZOOMS: [number, number, boolean][] = [
  [0, 1, true],
  [7.26, 1.1, true],
  [14.22, 1, true],
  [20.64, 1.1, true],
  [26.8, 1, false],
  [32.2, 1.08, false],
  [36.04, 1, true],
  [39.56, 1.1, true],
];
const FINAL_AT = 42.25;
const VIDEO_END = 42.2;
export const REEL_SECONDS = 44.7;
const ANIM_TOP = 1080;
const CAPTION_TOP = 1010;
const HOOK = 0.5; // наезд с крупного лица

const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const idx = ZOOMS.filter(([at]) => t >= at).length - 1;
  const [at, sc, smooth] = ZOOMS[idx];
  const prev = idx > 0 ? ZOOMS[idx - 1][1] : 1;
  const k = smooth ? interpolate(frame, [at * fps, at * fps + 10], [0, 1], {...clamp, easing: EASE.inOut}) : 1;
  let scale = prev + (sc - prev) * k + interpolate(t - at, [0, 8], [0, 0.03], clamp);
  scale *= interpolate(frame, [0, HOOK * fps], [1.45, 1], {...clamp, easing: EASE.out});
  const closeup = t >= 26.8 && t < 32.2;
  const origin = closeup ? '50% 50%' : `${(FACE.cx / 1080) * 100}% ${(FACE.cy / 1920) * 100}%`;
  return (
    <AbsoluteFill>
      <Video src={staticFile('source.mp4')} muted style={{position: 'absolute', width: 1080, height: 1920, transformOrigin: origin, scale: String(scale)}} />
    </AbsoluteFill>
  );
};

const FootageWithHold: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const last = Math.round(VIDEO_END * fps) - 2;
  return (
    <Freeze frame={last} active={frame >= last}>
      <Footage />
    </Freeze>
  );
};

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const index = PAGES.findIndex((page, i) => {
    const next = PAGES[i + 1];
    const end = page.words[page.words.length - 1].end;
    const from = page.words[0].start - 0.05;
    const to = next ? Math.min(next.words[0].start - 0.05, end + 0.6) : end + 0.3;
    return t >= from && t < to;
  });
  if (index === -1) {
    return null;
  }
  return (
    <div style={{position: 'absolute', top: CAPTION_TOP, left: 100, right: 100, textAlign: 'center', fontFamily: MONTSERRAT, fontWeight: 300, fontSize: 38, color: COLORS.white, textShadow: '0 2px 10px rgba(0, 0, 0, 0.85), 0 0 3px rgba(0,0,0,0.6)'}}>
      {PAGES[index].words.map((word, wi) => {
        const st = Math.round(word.start * fps);
        const v = interpolate(frame, [st, st + 5], [0, 1], {...clamp, easing: EASE.out});
        return (
          <span key={`${index}-${wi}`} style={{display: 'inline-block', margin: '0 0.14em', opacity: v, translate: `0px ${(1 - v) * 8}px`}}>
            {word.text}
          </span>
        );
      })}
    </div>
  );
};

const SoundTrack: React.FC = () => {
  const {fps, durationInFrames} = useVideoConfig();
  return (
    <>
      <Audio src={staticFile('source.mp4')} />
      {/* звук только на хуке */}
      <Sequence durationInFrames={Math.round(0.6 * fps)}>
        <Audio src={staticFile('sfx/whoosh.wav')} volume={0.2} />
      </Sequence>
      <Sequence from={Math.round(0.3 * fps)} durationInFrames={Math.round(1.2 * fps)}>
        <Audio src={staticFile('sfx/impact.wav')} volume={0.22} />
      </Sequence>
      <Audio src={staticFile('music/warm_keys_90.wav')} loop volume={(f) => 0.22 * interpolate(f, [0, 0.6 * fps], [0, 1], clamp) * interpolate(f, [durationInFrames - 1.6 * fps, durationInFrames - 1], [1, 0], clamp)} />
    </>
  );
};

export const Reel: React.FC = () => {
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    Promise.all([fontsLoaded, stolzlLoaded, montLoaded]).then(() => continueRender(handle));
  }, [handle]);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <FootageWithHold />

      <HookQuestion at={0.15} yesAt={4.36} until={7.0} top={ANIM_TOP} />
      <Symmetry at={8.6} dropAt={11.82} until={14.15} at2={18.5} liftAt={18.9} symAt={21.32} until2={25.7} top={ANIM_TOP} />
      <Plan
        at={25.85}
        until={FINAL_AT - 0.05}
        top={ANIM_TOP}
        items={[
          {text: 'подтяжка одной груди', at: 25.9},
          {text: 'абдоминопластика', at: 26.5},
          {text: 'ушить диастаз', at: 30.32},
          {text: 'перенести пупок', at: 31.46},
          {text: 'рубцы над пупком', at: 36.94},
        ]}
      />
      <Final at={FINAL_AT} top={ANIM_TOP + 20} line={'ГРУДЬ + ЖИВОТ'} sub="за одну операцию" />

      <Captions />
      <AbsoluteFill style={{top: 1440, height: 'auto', alignItems: 'center'}}>
        <InstagramHandle handle="dr_kudryakov" />
      </AbsoluteFill>
      <SoundTrack />
    </AbsoluteFill>
  );
};
