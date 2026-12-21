import React from "react";
import { Composition } from "remotion";
import { FRAMES, Gift } from "./Gift";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="SkyGift"
    component={Gift}
    durationInFrames={FRAMES}
    fps={30}
    width={1080}
    height={1920}
  />
);
