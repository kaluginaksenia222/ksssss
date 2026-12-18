import { Composition } from "remotion";
import { Dopamine, DURATION } from "./Dopamine";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="PragmaDopamine"
    component={Dopamine}
    durationInFrames={DURATION}
    fps={30}
    width={1080}
    height={1920}
  />
);
