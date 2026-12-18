import React, {useEffect, useState} from 'react';
import {Audio, Video} from '@remotion/media';
import {loadFont} from '@remotion/fonts';
import {AbsoluteFill, continueRender, delayRender, Freeze, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {fontsLoaded} from '../design/fonts';
import {COLORS} from '../design/tokens';
import BLUR from './blur.json';
import {PAGES} from './transcript';
import {InstagramHandle} from './ui';

// Абдоминопластика + увеличение груди: консультация и разметка (монтаж заказчицы).
// Без анимаций: размытие сосков, заголовок, субтитры, ник. Лёгкая музыка фоном.

const STOLZL = 'Stolzl, InterTightCyr, InterTightLat, sans-serif';
const MONTSERRAT = 'MontserratCyr, MontserratLat, sans-serif';
const stolzlLoaded = loadFont({family: 'Stolzl', url: staticFile('stolzl/Stolzl-Bold.ttf'), weight: '700'});
const montLoaded = Promise.all([
  loadFont({family: 'MontserratCyr', url: staticFile('fonts/montserrat-cyrillic-300-normal.woff2'), weight: '300'}),
  loadFont({family: 'MontserratLat', url: staticFile('fonts/montserrat-latin-300-normal.woff2'), weight: '300'}),
]);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const VIDEO_END = 20.1;
export const REEL_SECONDS = 21.3;
const TITLE_TOP = 1110; // по просьбе заказчицы — ниже субтитров, на уровне пояса
const CAPTION_TOP = 1010;

// Эллипс размытия на каждый кадр [x, y, радиус x, радиус y] — по отслеживанию сосков
// (scripts/track_blur.py), null — сосков в кадре не видно. Размываем только соски;
// где на груди наклейки — не размываем (правка заказчицы).
const blurAt = (frame: number) => (BLUR as (number[][] | null)[])[Math.min(frame, BLUR.length - 1)];

const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const b = blurAt(frame);
  const full: React.CSSProperties = {position: 'absolute', width: 1080, height: 1920};
  const mask = b ? b.map(([cx, cy, rx, ry]) => `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px ${cy}px, #000 0%, #000 70%, transparent 100%)`).join(', ') : '';
  return (
    <AbsoluteFill>
      <Video src={staticFile('source.mp4')} muted style={full} />
      {b ? (
        <div style={{...full, overflow: 'hidden', WebkitMaskImage: mask, maskImage: mask}}>
          <Video src={staticFile('source.mp4')} muted style={{...full, filter: 'blur(28px)'}} />
        </div>
      ) : null}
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
  if (index === -1) return null;
  return (
    <div style={{position: 'absolute', top: CAPTION_TOP, left: 100, right: 100, textAlign: 'center', fontFamily: MONTSERRAT, fontWeight: 300, fontSize: 38, color: COLORS.white, textShadow: '0 2px 10px rgba(0, 0, 0, 0.85), 0 0 3px rgba(0,0,0,0.6)'}}>
      {PAGES[index].words.map((w) => w.text).join(' ')}
    </div>
  );
};

const Title: React.FC = () => (
  <div style={{position: 'absolute', top: TITLE_TOP, left: 100, right: 100, textAlign: 'center', fontFamily: STOLZL, fontWeight: 700, fontSize: 54, lineHeight: '62px', color: COLORS.white, textShadow: '0 3px 14px rgba(0,0,0,0.65)'}}>
    АБДОМИНОПЛАСТИКА
    <br />+ УВЕЛИЧЕНИЕ ГРУДИ
  </div>
);

const SoundTrack: React.FC = () => {
  const {fps, durationInFrames} = useVideoConfig();
  return (
    <>
      <Audio src={staticFile('source.mp4')} />
      <Audio src={staticFile('music/warm_keys_90.wav')} volume={(f) => 0.2 * interpolate(f, [0, 0.6 * fps], [0, 1], clamp) * interpolate(f, [durationInFrames - 1.4 * fps, durationInFrames - 1], [1, 0], clamp)} />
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
      <Title />
      <Captions />
      <AbsoluteFill style={{top: 1440, height: 'auto', alignItems: 'center'}}>
        <InstagramHandle handle="dr_kudryakov" />
      </AbsoluteFill>
      <SoundTrack />
    </AbsoluteFill>
  );
};
