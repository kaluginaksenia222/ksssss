import {Composition} from 'remotion';
import {Reel} from './Reel';

export const RemotionRoot: React.FC = () => (
  <Composition id="CoffeeSkvoreshnik" component={Reel} durationInFrames={1562} fps={30} width={1080} height={1920} />
);
