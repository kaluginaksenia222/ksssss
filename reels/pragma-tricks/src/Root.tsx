import {Composition} from 'remotion';
import {Reel} from './Reel';
import {ReelHook, HOOK_FRAMES} from './Hook';
import {ReelV1} from './Reel_v1';
import {ReelV2} from './Reel_v2';
import {ReelV3} from './Reel_v3';
import {ReelV5} from './Reel_v5';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="PragmaTricksHook" component={ReelHook} durationInFrames={572 + HOOK_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTricks" component={Reel} durationInFrames={572} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTricksV1" component={ReelV1} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTricksV2" component={ReelV2} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTricksV3" component={ReelV3} durationInFrames={497} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTricksV5" component={ReelV5} durationInFrames={497} fps={30} width={1080} height={1920} />
  </>
);
