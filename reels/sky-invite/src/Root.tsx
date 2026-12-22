import React from "react";
import { Composition } from "remotion";
import { FRAMES, Invite } from "./Invite";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="SkyInvite"
    component={Invite}
    durationInFrames={FRAMES}
    fps={30}
    width={1080}
    height={1920}
  />
);
