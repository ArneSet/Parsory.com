"use client";

import { memo, useEffect, useRef, useState, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import { cn } from "@/lib/utils/cn";
import { SensoryStackScene } from "@/components/three/sensory/SensoryStackScene";

/**
 * Live R3F render of the 5-layer Sensory Stack: Fresnel glass strata that
 * explode out of a compact website card, per-layer artifacts, and the focal
 * ember laser. All motion is driven by `progressRef` inside useFrame — the
 * React tree never re-renders while scrolling.
 *
 * Client-only: load via next/dynamic(..., { ssr: false }).
 */

export type SensoryCanvasStatus = "ready" | "lost";

export interface SensoryStackCanvasProps {
  /** 0..1 scroll progress, written by GSAP ScrollTrigger. */
  progressRef: RefObject<number>;
  /** "ready" once the GL context exists; "lost" if the GPU drops it. */
  onStatusChange?: (status: SensoryCanvasStatus) => void;
  /** External visibility (story shell); falls back to an own IntersectionObserver. */
  active?: boolean;
  className?: string;
}

export const SensoryStackCanvas = memo(function SensoryStackCanvas({
  progressRef,
  onStatusChange,
  active,
  className,
}: SensoryStackCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  // Stop the render loop while the stage is far offscreen. The generous
  // margin keeps it rendering for ~a viewport before the section arrives, so
  // shaders are compiled and frames are warm — never a blank stage on entry.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? true),
      { rootMargin: "900px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} aria-hidden="true" className={cn("pointer-events-none", className)}>
      <Canvas
        flat
        dpr={[1, 1.75]}
        frameloop={(active ?? inView) ? "always" : "never"}
        camera={{ position: [6, 5, 8], fov: 30, near: 0.1, far: 80 }}
        gl={{
          alpha: true,
          antialias: true,
          stencil: false,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          gl.domElement.addEventListener(
            "webglcontextlost",
            (event) => {
              event.preventDefault();
              onStatusChange?.("lost");
            },
            { once: true },
          );
          onStatusChange?.("ready");
        }}
        style={{ pointerEvents: "none" }}
      >
        <SensoryStackScene progressRef={progressRef} />
      </Canvas>
    </div>
  );
});

export default SensoryStackCanvas;
