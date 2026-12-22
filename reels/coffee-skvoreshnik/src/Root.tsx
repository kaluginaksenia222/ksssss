import {Composition} from 'remotion';
import {Reel} from './Reel';
import {ReelV5} from './ReelV5';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CoffeeSkvoreshnik" component={Reel} durationInFrames={1562} fps={30} width={1080} height={1920} />
    <Composition id="CoffeeV5" component={ReelV5} durationInFrames={1483} fps={30} width={1080} height={1920} />
  </>
);
