import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import {C, F} from './fonts';
import {Reel} from './Reel';

// Сильный хук (v9): первые ~1.2 с — быстрая нарезка самых «вкусных» моментов из этого же видео
// (по 7 кадров, вспышка и наезд на каждой склейке) + крупный текст. Дальше — весь прежний ролик без изменений.

export const HOOK_FRAMES = 35;
const CLIPS = [8.0, 15.45, 4.4, 14.4, 16.9]; // секунды исходника: крышка маслёнки, банка в руке, бокал, банка с печеньем, форма
const PER = 7;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const out = Easing.bezier(0.16, 1, 0.3, 1);

const Teaser: React.FC = () => {
  const f = useCurrentFrame();
  const word = (txt: string, at: number) => {
    const p = interpolate(f, [at, at + 5], [0, 1], {...clamp, easing: Easing.out(Easing.back(2.2))});
    return (
      <div style={{transform: `scale(${0.6 + 0.4 * p})`, opacity: Math.min(1, p * 2)}}>{txt}</div>
    );
  };
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {CLIPS.map((s, i) => {
        const from = i * PER;
        if (f < from || f >= from + PER) return null;
        const k = (f - from) / PER;
        const flash = interpolate(f - from, [0, 2], [0.85, 0], clamp);
        return (
          <AbsoluteFill key={i}>
            <AbsoluteFill style={{transform: `scale(${1.18 - 0.14 * out(k)})`}}>
              <Sequence from={from} durationInFrames={PER} layout="none">
                <OffthreadVideo src={staticFile('source_hq.mp4')} startFrom={Math.round(s * 30)} muted style={{width: 1080, height: 1920}} />
              </Sequence>
            </AbsoluteFill>
            <AbsoluteFill style={{background: C.white, opacity: flash}} />
          </AbsoluteFill>
        );
      })}
      <div
        style={{
          position: 'absolute', top: 640, width: 1080, textAlign: 'center',
          fontFamily: F.caps, fontWeight: 600, fontSize: 150, lineHeight: 0.92, color: C.white,
          textShadow: '0 6px 30px rgba(0,0,0,0.45)',
        }}
      >
        {word('СМОТРИ,', 1)}
        {word('ЧТО Я', 8)}
        {word('РАСПАКОВАЛА', 15)}
      </div>
    </AbsoluteFill>
  );
};

export const ReelHook: React.FC = () => (
  <AbsoluteFill>
    <Sequence durationInFrames={HOOK_FRAMES}>
      <Teaser />
      <Audio src={staticFile('sfx/user_set/typing_title.wav')} volume={0.9} />
    </Sequence>
    <Sequence from={HOOK_FRAMES}>
      <Reel />
    </Sequence>
  </AbsoluteFill>
);
