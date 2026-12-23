import {Composition} from 'remotion';
import {Reel} from './Reel';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="AppsReel" component={Reel} durationInFrames={1555} fps={30} width={1080} height={1920} />
  </>
);
