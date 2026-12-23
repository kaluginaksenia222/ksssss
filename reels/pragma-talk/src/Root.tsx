import {Composition} from 'remotion';
import {Reel} from './Reel';
import {ReelV2} from './ReelV2';
import {ReelV3} from './ReelV3';
import {ReelV4} from './ReelV4';
import {ReelV5} from './ReelV5';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="PragmaTalk" component={Reel} durationInFrames={2528} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTalkV2" component={ReelV2} durationInFrames={2528} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTalkV3" component={ReelV3} durationInFrames={2528} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTalkV4" component={ReelV4} durationInFrames={2528} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTalkV5" component={ReelV5} durationInFrames={2528} fps={30} width={1080} height={1920} />
  </>
);
