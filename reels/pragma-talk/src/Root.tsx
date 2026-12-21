import {Composition} from 'remotion';
import {Reel} from './Reel';

export const RemotionRoot: React.FC = () => (
  <Composition id="PragmaTalk" component={Reel} durationInFrames={2528} fps={30} width={1080} height={1920} />
);
