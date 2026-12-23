import { Composition } from "remotion";
import { BeforeAfter } from "./BeforeAfter";

export const RemotionRoot = () => (
  <Composition
    id="BeforeAfter"
    component={BeforeAfter}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={1386}
  />
);
