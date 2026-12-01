"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "three";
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

/** Band of the canvas, in CSS px from its top and bottom edges, the stack is fitted into. */
export interface SensoryCanvasFraming {
  insetTop: number;
  insetBottom: number;
}

export interface SensoryStackCanvasProps {
  /** 0..1 scroll progress, written by GSAP ScrollTrigger. */
  progressRef: RefObject<number>;
  /** "ready" once the GL context exists; "lost" if the GPU drops it. */
  onStatusChange?: (status: SensoryCanvasStatus) => void;
  /** External visibility (story shell); falls back to an own IntersectionObserver. */
  active?: boolean;
  /** Fit the stack into a band of the canvas instead of the whole canvas. */
  framing?: SensoryCanvasFraming;
  /** Upper bound for the device pixel ratio (default 1.75). */
  maxDpr?: number;
  className?: string;
}

/**
 * Camera view offset that makes the field of view span only the framing
 * band: the scene's own fit then targets the band, while the canvas keeps
 * drawing edge to edge (a full-bleed mobile stage with copy below it).
 */
function BandFraming({ insetTop, insetBottom }: SensoryCanvasFraming) {
  const camera = useThree((state) => state.camera);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || width < 1 || height < 1) return;
    const band = Math.max(height - insetTop - insetBottom, height * 0.25);
    // Full frame = the band; rendered window = the whole canvas, starting insetTop above it.
    camera.setViewOffset(width, band, 0, -insetTop, width, height);
    return () => {
      camera.clearViewOffset();
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
  }, [camera, width, height, insetTop, insetBottom]);

  return null;
}

export const SensoryStackCanvas = memo(function SensoryStackCanvas({
  progressRef,
  onStatusChange,
  active,
  framing,
  maxDpr = 1.75,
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
        dpr={[1, maxDpr]}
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
        {framing && <BandFraming insetTop={framing.insetTop} insetBottom={framing.insetBottom} />}
        <SensoryStackScene progressRef={progressRef} />
      </Canvas>
    </div>
  );
});

export default SensoryStackCanvas;
