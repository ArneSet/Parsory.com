"use client";

import { SensoryPinnedStage } from "./SensoryPinnedStage";
import { SensoryStaticStage } from "./SensoryStaticStage";
import { useCanPinSensoryStage } from "./useCanPinSensoryStage";

/** Pinned WebGL story on capable desktops; static, scroll-free stage elsewhere. */
export function SensoryStoryStage() {
  const canPin = useCanPinSensoryStage();
  return canPin ? <SensoryPinnedStage /> : <SensoryStaticStage />;
}
