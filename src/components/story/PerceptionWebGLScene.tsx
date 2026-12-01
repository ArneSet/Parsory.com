"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { SensoryCanvasFraming, SensoryCanvasStatus } from "@/components/three/SensoryStackCanvas";
import { cn } from "@/lib/utils/cn";
import { actFromProgress } from "./acts";
import { IsometricStackArt } from "./IsometricStackArt";
import type { PerceptionWebGLSceneProps, StoryAct } from "./types";
import { NARROW_QUERY, REDUCED_MOTION_QUERY, useHydrated, useMediaQuery } from "./useMediaQuery";

/*
 * ============================================================================
 * PART 2 MOUNT POINT — the perception scene behind the editorial overlay.
 * ============================================================================
 * The story shell (SensoryScrollStory) owns the full-bleed stage, scrolling
 * and all copy. This component owns everything drawn behind the copy and
 * receives nothing but `PerceptionWebGLSceneProps` (./types.ts).
 *
 * Interim content until the dedicated WebGL pass lands: the existing R3F
 * glass stack on every viewport (no new shaders written for Part 1). The
 * vector stack is an emergency fallback only: reduced motion, or no usable
 * WebGL context. Part 2 replaces the body of this component; the props
 * contract and the layout around it stay as-is.
 *
 * Composition: this component fills the whole stage (absolute inset-0).
 * Desktop: the scene draws into the right ~62% (the overlay reads
 * bottom-left, the act rail sits at the right edge). Mobile: the canvas is
 * full-bleed and the camera frames the stack into the band between the
 * navbar and the copy (MOBILE_FRAMING), so the copy never covers it.
 */

const SensoryStackCanvas = dynamic(
  () => import("@/components/three/SensoryStackCanvas").then((mod) => mod.SensoryStackCanvas),
  { ssr: false },
);

/** Mobile band for the stack: below the navbar, above the copy block (~22rem with its rail). */
const MOBILE_FRAMING: SensoryCanvasFraming = { insetTop: 64, insetBottom: 368 };

let webglSupport: boolean | undefined;

/** Whether this browser can create a WebGL context at all (probed once, then released). */
function supportsWebGL(): boolean {
  if (webglSupport !== undefined) return webglSupport;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    webglSupport = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

/** Any render-time failure inside the WebGL tree falls back to the vector stack. */
class SceneErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Follows the act behind `progressRef` (one React update per act change). */
function useActFromProgress(progressRef: PerceptionWebGLSceneProps["progressRef"], running: boolean): StoryAct {
  const [act, setAct] = useState<StoryAct>(0);
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last: StoryAct | null = null;
    const loop = () => {
      const next = actFromProgress(progressRef.current);
      if (next !== last) {
        last = next;
        setAct(next);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [progressRef, running]);
  return act;
}

type CanvasStatus = "loading" | SensoryCanvasStatus;

export function PerceptionWebGLScene({ progressRef, isVisible, isMobile }: PerceptionWebGLSceneProps) {
  const [status, setStatus] = useState<CanvasStatus>("loading");
  // Decided after hydration only: the server cannot know about motion
  // preferences or WebGL, and nothing pale should flash before the canvas.
  const hydrated = useHydrated();
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const narrow = useMediaQuery(NARROW_QUERY);
  const canvasEnabled = hydrated && !reducedMotion && status !== "lost" && supportsWebGL();
  const showVector = hydrated && !canvasEnabled;
  const act = useActFromProgress(progressRef, isVisible && showVector);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {canvasEnabled && (
        <div className="absolute inset-0 md:left-auto md:w-[62%]">
          <SceneErrorBoundary onError={() => setStatus("lost")}>
            <SensoryStackCanvas
              progressRef={progressRef}
              active={isVisible}
              onStatusChange={setStatus}
              framing={narrow ? MOBILE_FRAMING : undefined}
              maxDpr={isMobile ? 1.5 : 1.75}
              className={cn(
                "absolute inset-0 transition-opacity duration-700",
                status === "ready" ? "opacity-100" : "opacity-0",
              )}
            />
          </SceneErrorBoundary>
        </div>
      )}

      {showVector && (
        <div className="absolute inset-x-0 bottom-[23rem] top-16 flex items-center justify-center px-8 py-2 md:inset-y-0 md:left-auto md:right-0 md:w-[62%] md:px-16 md:py-0">
          <IsometricStackArt activeIndex={act} gap={0.5} className="h-auto max-h-full w-full max-w-md" />
        </div>
      )}
    </div>
  );
}

export default PerceptionWebGLScene;
