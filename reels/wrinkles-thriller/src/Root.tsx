import {Composition} from 'remotion';
import {Reel, REEL_SECONDS} from './v3/Reel';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="WrinklesThriller" component={Reel} durationInFrames={Math.round(REEL_SECONDS * 30)} fps={30} width={1080} height={1920} />
    </>
  );
};
