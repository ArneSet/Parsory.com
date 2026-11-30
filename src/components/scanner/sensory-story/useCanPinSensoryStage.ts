import { useSyncExternalStore } from "react";

/*
 * The pinned WebGL story needs a desktop-class viewport, motion, and WebGL2
 * (three r163+ dropped WebGL1). The min-height guard keeps landscape phones —
 * which are often >= 768px wide — on the static stage; below 600px the
 * cinema frame (header + stage + scrubber) no longer fits one viewport.
 */
const PINNED_STAGE_QUERY = "(min-width: 768px) and (min-height: 600px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

let webgl2SupportCache: boolean | null = null;

function supportsWebGL2(): boolean {
  if (webgl2SupportCache !== null) return webgl2SupportCache;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2");
    webgl2SupportCache = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl2SupportCache = false;
  }
  return webgl2SupportCache;
}

function subscribe(onChange: () => void) {
  const queries = [
    window.matchMedia(PINNED_STAGE_QUERY),
    window.matchMedia(REDUCED_MOTION_QUERY),
  ];
  queries.forEach((mq) => mq.addEventListener("change", onChange));
  return () =>
    queries.forEach((mq) => mq.removeEventListener("change", onChange));
}

function getSnapshot(): boolean {
  return (
    window.matchMedia(PINNED_STAGE_QUERY).matches &&
    !window.matchMedia(REDUCED_MOTION_QUERY).matches &&
    supportsWebGL2()
  );
}

/** Server render and hydration always start on the static stage. */
function getServerSnapshot(): boolean {
  return false;
}

export function useCanPinSensoryStage(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
