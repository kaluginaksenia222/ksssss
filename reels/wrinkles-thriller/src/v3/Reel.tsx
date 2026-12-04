import React, {useEffect, useState} from 'react';
import {Audio, Video} from '@remotion/media';
import {loadFont} from '@remotion/fonts';
import {AbsoluteFill, continueRender, delayRender, Freeze, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {fontsLoaded} from '../design/fonts';
import {COLORS, EASE} from '../design/tokens';
import {Final, GlitchCut, MONTSERRAT, Path, RevealTitle, SurgeonCan, ThrillerLine, ThrillerLook, TrueStory, WrinkleMap} from './parts';
import {PAGES} from './transcript';
import {InstagramHandle} from './ui';

// «Пластика — не про морщины». 0–13,9 с — «триллер» (ч/б в исходнике): полосы, зерно, мерцание,
// гул с ударами сердца. Рывок-глитч в цвет, дальше обычный экспертный монтаж: хук, 3 анимации,
// лёгкая музыка. Субтитры — тонкий Montserrat с маленькой буквы. Время — секунды нарезки (cuts.json).

const stolzlLoaded = loadFont({family: 'Stolzl', url: staticFile('stolzl/Stolzl-Bold.ttf'), weight: '700'});
const montLoaded = Promise.all([
  loadFont({family: 'MontserratCyr', url: staticFile('fonts/montserrat-cyrillic-300-normal.woff2'), weight: '300'}),
  loadFont({family: 'MontserratLat', url: staticFile('fonts/montserrat-latin-300-normal.woff2'), weight: '300'}),
]);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const FACE = {cx: 530, cy: 680};
const COLOR_AT = 416 / 30; // первый цветной кадр
const CUTS = [14.9, 21.07, 26.73, 33.3, 39.9, 42.4, 48.67, 52.03];
const FINAL_AT = 54.6;
const VIDEO_END = 54.667;
export const REEL_SECONDS = 56.6;
const ANIM_TOP = 1080;
const CAPTION_TOP = 1010;

const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  let scale = 1;
  if (t < COLOR_AT) {
    // триллер: медленный наезд на лицо и лёгкое покачивание «с рук»
    scale = interpolate(t, [0, COLOR_AT], [1.12, 1.3], clamp) + Math.sin(t * 1.7) * 0.004;
  } else {
    const all = [COLOR_AT, ...CUTS];
    const idx = all.filter((c) => t >= c).length - 1;
    const cutAt = all[idx];
    const scaleOf = (i: number) => (i % 2 === 1 ? 1.1 : 1);
    const k = interpolate(frame, [cutAt * fps, cutAt * fps + 10], [0, 1], {...clamp, easing: EASE.inOut});
    scale = (idx === 0 ? 1 : interpolate(k, [0, 1], [scaleOf(idx - 1), scaleOf(idx)])) + interpolate(t - cutAt, [0, 8], [0, 0.03], clamp);
  }
  const sway = t < COLOR_AT ? `${Math.sin(t * 0.9) * 6}px ${Math.cos(t * 1.1) * 4}px` : '0px 0px';
  return (
    <AbsoluteFill>
      <Video src={staticFile('source.mp4')} muted style={{position: 'absolute', width: 1080, height: 1920, transformOrigin: `${(FACE.cx / 1080) * 100}% ${(FACE.cy / 1920) * 100}%`, scale: String(scale), translate: sway}} />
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
    const to = next ? Math.min(next.words[0].start - 0.05, end + 0.6) : end + 0.5;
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
  const c = Math.round(COLOR_AT * fps);
  return (
    <>
      <Audio src={staticFile('source.mp4')} />
      {/* триллер: гул и сердце, к концу громче, на рывке обрывается */}
      <Sequence durationInFrames={c + 2}>
        <Audio src={staticFile('music/thriller_drone_14.wav')} volume={(f) => 0.5 * interpolate(f, [c - 6, c + 2], [1, 0], clamp)} />
      </Sequence>
      <Sequence from={c - 3} durationInFrames={Math.round(1.2 * fps)}>
        <Audio src={staticFile('sfx/impact.wav')} volume={0.32} />
      </Sequence>
      <Sequence from={c - 8} durationInFrames={Math.round(0.6 * fps)}>
        <Audio src={staticFile('sfx/whoosh.wav')} volume={0.2} />
      </Sequence>
      {/* обычная часть: лёгкая музыка */}
      <Sequence from={c}>
        <Audio src={staticFile('music/warm_keys_90.wav')} volume={(f) => 0.22 * interpolate(f, [0, 0.6 * fps], [0, 1], clamp) * interpolate(f, [durationInFrames - c - 1.4 * fps, durationInFrames - c - 1], [1, 0], clamp)} />
      </Sequence>
    </>
  );
};

export const Reel: React.FC = () => {
  const {fps} = useVideoConfig();
  const [handle] = useState(() => delayRender('Загрузка шрифтов'));
  useEffect(() => {
    Promise.all([fontsLoaded, stolzlLoaded, montLoaded]).then(() => continueRender(handle));
  }, [handle]);
  const c = Math.round(COLOR_AT * fps);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <FootageWithHold />

      {/* ТРИЛЛЕР */}
      <Sequence durationInFrames={c}>
        <ThrillerLook until={COLOR_AT} />
        <TrueStory until={5.0} />
        <ThrillerLine at={1.9} until={6.7} top={ANIM_TOP} lines={['«НАТЯНИТЕ', 'МНЕ КОЖУ»']} />
        <ThrillerLine at={8.4} until={11.5} top={ANIM_TOP} lines={['«ЧТОБЫ НИ ОДНОЙ', 'МОРЩИНКИ»']} />
      </Sequence>
      <GlitchCut at={COLOR_AT - 0.08} />

      {/* ОБЫЧНАЯ ЧАСТЬ — анимаций немного, все по центру */}
      <RevealTitle at={14.1} until={17.6} top={ANIM_TOP} />
      <WrinkleMap at={17.8} eyesAt={20.32} mouthAt={21.34} until={26.9} top={ANIM_TOP - 10} />
      <SurgeonCan at={28.0} liftAt={30.86} fixAt={33.36} skinAt={35.04} noAt={38.36} until={39.95} top={ANIM_TOP} />
      <Path at={40.0} nextAt={41.6} tasksAt={[48.96, 50.68]} until={FINAL_AT} top={ANIM_TOP} />
      <Final at={FINAL_AT} top={ANIM_TOP + 30} line="ХИРУРГ + КОСМЕТОЛОГ" sub="вместе — лучший результат" />

      <Captions />
      <AbsoluteFill style={{top: 1440, height: 'auto', alignItems: 'center', opacity: 1}}>
        <InstagramHandle handle="dr_kudryakov" />
      </AbsoluteFill>
      <SoundTrack />
    </AbsoluteFill>
  );
};
