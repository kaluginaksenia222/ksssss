import React from 'react';
import {Composition} from 'remotion';
import {DEPTH_FRAMES, Depth} from './Depth';
import {Reel} from './Reel';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Sky3Reasons" component={Reel} durationInFrames={1424} fps={30} width={1080} height={1920} />
    <Composition id="Sky3ReasonsDepth" component={Depth} durationInFrames={DEPTH_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
