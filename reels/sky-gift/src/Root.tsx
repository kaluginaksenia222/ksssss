import {Composition} from 'remotion';
import {Sky} from './Sky';

// Исходник 47,47 с × 30 fps
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="SkyGift" component={Sky} durationInFrames={1424} fps={30} width={1080} height={1920} />
      <Composition id="SkyGiftStart" component={Sky} durationInFrames={480} fps={30} width={1080} height={1920} />
      <Composition id="HookA" component={Sky} defaultProps={{hook: 'A' as const}} durationInFrames={160} fps={30} width={1080} height={1920} />
      <Composition id="HookB" component={Sky} defaultProps={{hook: 'B' as const}} durationInFrames={160} fps={30} width={1080} height={1920} />
    </>
  );
};
