import {Composition} from 'remotion';
import {FaceliftReel, FACELIFT_SECONDS} from './v3/FaceliftReel';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="FaceliftNatural" component={FaceliftReel} durationInFrames={Math.round(FACELIFT_SECONDS * 30)} fps={30} width={1080} height={1920} />
    </>
  );
};
