import { Composition } from "remotion";
import { BeforeAfter } from "./BeforeAfter";

const base = { component: BeforeAfter, width: 1080, height: 1920, fps: 30 };

export const RemotionRoot = () => (
  <>
    <Composition
      {...base}
      id="BeforeAfter"
      durationInFrames={1386}
      defaultProps={{ before: "do.mp4", after: "posle.mp4", price: "от 1000" }}
    />
    <Composition
      {...base}
      id="BeforeAfterApps"
      durationInFrames={1555}
      defaultProps={{
        before: "apps-do.mp4",
        after: "apps-posle.mp4",
        price: "от 1500",
      }}
    />
  </>
);
