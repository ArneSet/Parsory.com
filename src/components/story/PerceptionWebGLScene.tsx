"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { SensoryCanvasStatus } from "@/components/three/SensoryStackCanvas";
import { cn } from "@/lib/utils/cn";
import { actFromProgress } from "./acts";
import { IsometricStackArt } from "./IsometricStackArt";
import type { PerceptionWebGLSceneProps, StoryAct } from "./types";
import { useHydrated } from "./useMediaQuery";

/*
 * ============================================================================
 * PART 2 MOUNT POINT — the perception scene behind the editorial overlay.
 * ============================================================================
 * The story shell (SensoryScrollStory) owns the full-bleed stage, scrolling
 * and all copy. This component owns everything drawn behind the copy and
 * receives nothing but `PerceptionWebGLSceneProps` (./types.ts).
 *
 * Interim content until the dedicated WebGL pass lands: the existing R3F
 * glass stack on desktop (no new shaders written for Part 1) and the vector
 * stack on mobile or when WebGL is unavailable. Part 2 replaces the body of
 * this component; the props contract and the layout around it stay as-is.
 *
 * Composition: the shell sizes the box this component fills. Desktop: the
 * full-bleed stage, with the scene drawn into its right ~62% (the overlay
 * reads bottom-left, the act rail sits at the right edge). Mobile: the upper
 * half below the navbar only; the copy has the lower half to itself.
 */

const SensoryStackCanvas = dynamic(
  () => import("@/components/three/SensoryStackCanvas").then((mod) => mod.SensoryStackCanvas),
  { ssr: false },
);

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
  // Only after hydration: phones must never start downloading the WebGL bundle.
  const hydrated = useHydrated();
  const canvasEnabled = hydrated && !isMobile && status !== "lost";
  const act = useActFromProgress(progressRef, isVisible && !(canvasEnabled && status === "ready"));
  const showVector = !canvasEnabled || status !== "ready";

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 md:left-auto md:w-[62%]">
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center px-8 py-4 transition-opacity duration-500 md:px-16 md:py-0",
            showVector ? "opacity-100" : "opacity-0",
          )}
        >
          <IsometricStackArt activeIndex={act} gap={0.5} className="h-auto max-h-full w-full max-w-md" />
        </div>

        {canvasEnabled && (
          <SceneErrorBoundary onError={() => setStatus("lost")}>
            <SensoryStackCanvas
              progressRef={progressRef}
              active={isVisible}
              onStatusChange={setStatus}
              className={cn(
                "absolute inset-0 transition-opacity duration-500",
                status === "ready" ? "opacity-100" : "opacity-0",
              )}
            />
          </SceneErrorBoundary>
        )}
      </div>
    </div>
  );
}

export default PerceptionWebGLScene;
