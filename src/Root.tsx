import React from "react";
import { Composition } from "remotion";
import { RakaShort, RAKA_FRAMES } from "./videos/raka/Raka";
export const Root: React.FC = () => (
  <>
    <Composition id="RakaShort" component={RakaShort} durationInFrames={RAKA_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
