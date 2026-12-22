import React from 'react';
import {Composition} from 'remotion';
import {DEPTH_FRAMES, Depth} from './Depth';
import {Reel} from './Reel';
import {CapFigures, CapJoins, CapLabels, CapTitles, JOINS_FRAMES, LAYOUT, PARTS_FRAMES} from './Capcut';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Sky3Reasons" component={Reel} durationInFrames={1424} fps={30} width={1080} height={1920} />
    <Composition id="Sky3ReasonsDepth" component={Depth} durationInFrames={DEPTH_FRAMES} fps={30} width={1080} height={1920} />
    {(['video', 'clean', 'big', 'small'] as const).map((layer) => (
      <Composition key={layer} id={`Layer-${layer}`} component={Depth} durationInFrames={DEPTH_FRAMES} fps={30} width={1080} height={1920} defaultProps={{layer}} />
    ))}
    {/* материалы проекта CapCut */}
    <Composition id="CapTitles" component={CapTitles} durationInFrames={PARTS_FRAMES} fps={30} width={1080} height={1920} defaultProps={LAYOUT} />
    <Composition id="CapFigures" component={CapFigures} durationInFrames={PARTS_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CapJoins" component={CapJoins} durationInFrames={JOINS_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="CapLabels" component={CapLabels} durationInFrames={1} fps={30} width={1080} height={1920} />
  </>
);
