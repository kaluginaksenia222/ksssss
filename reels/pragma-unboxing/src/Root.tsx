import {Composition} from 'remotion';
import {Reel} from './Reel';
import {ReelV1} from './Reel_v1';
import {ReelV2} from './Reel_v2';
import {ReelV3} from './Reel_v3';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="PragmaUnboxing" component={Reel} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaUnboxingV1" component={ReelV1} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaUnboxingV2" component={ReelV2} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaUnboxingV3" component={ReelV3} durationInFrames={497} fps={30} width={1080} height={1920} />
  </>
);
