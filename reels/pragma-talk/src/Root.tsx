import {Composition} from 'remotion';
import {Reel} from './Reel';
import {ReelV2} from './ReelV2';
import {ReelV3} from './ReelV3';
import {ReelV4} from './ReelV4';

// v4 в родном разрешении исходника 720×1280 (без растягивания): тот же кадр 1080×1920, уменьшенный в 2/3
const ReelV4_720: React.FC = () => (
  <div style={{width: 1080, height: 1920, transform: 'scale(0.6666667)', transformOrigin: '0 0'}}>
    <ReelV4 />
  </div>
);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="PragmaTalk" component={Reel} durationInFrames={2528} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTalkV2" component={ReelV2} durationInFrames={2528} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTalkV3" component={ReelV3} durationInFrames={2528} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTalkV4" component={ReelV4} durationInFrames={2528} fps={30} width={1080} height={1920} />
    <Composition id="PragmaTalkV4-720" component={ReelV4_720} durationInFrames={2528} fps={30} width={720} height={1280} />
  </>
);
