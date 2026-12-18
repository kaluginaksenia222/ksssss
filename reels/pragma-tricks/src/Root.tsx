import {Composition} from 'remotion';
import {Reel} from './Reel';
import {ReelV1} from './Reel_v1';
import {ReelV2} from './Reel_v2';
import {ReelV3} from './Reel_v3';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="PragmaTricks" component={Reel} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTricksV1" component={ReelV1} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTricksV2" component={ReelV2} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTricksV3" component={ReelV3} durationInFrames={497} fps={30} width={1080} height={1920} />
  </>
);
