"use client";

import { Component, memo, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { RoadmapPhase } from "@/components/roadmap/phases";
import type { RoutePose } from "@/components/roadmap/route";
import type { RoadmapTimeline } from "@/components/roadmap/timeline";
import { REDUCED_MOTION_QUERY, useHydrated, useMediaQuery } from "@/components/story/useMediaQuery";
import { createExpeditionWorld, type ExpeditionWorld } from "@/components/three/roadmap/world";
import { cn } from "@/lib/utils/cn";

/**
 * The roadmap expedition's stage: one full-bleed canvas in which the camera
 * flies down a road across an obsidian plain, from the milestone that ships
 * today out to the open horizon, through one procedural exhibit per
 * milestone (components/three/roadmap). Everything in it is a function of
 * the scroll progress it is handed: it advances, holds and rewinds with the
 * wheel, and only loops (flows, breathing) ever run on a clock.
 *
 * The shell tells it which part of the frame the copy leaves free; the lens
 * is shifted so the road's vanishing point, and every exhibit on it, sits in
 * the middle of that region at any viewport size.
 *
 * Progressive enhancement: with reduced motion, without WebGL, or after a
 * lost context it renders `fallback` instead. Load it via
 * next/dynamic(..., { ssr: false }).
 */

/** The part of the stage the copy leaves free, in CSS px from the stage's top-left corner. */
export interface StageFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RoadmapHorizonCanvasProps {
  phases: readonly RoadmapPhase[];
  timeline: RoadmapTimeline;
  /** Scrubbed scroll progress through the runway, 0..1. Mutated every frame: read in useFrame, never in render. */
  progressRef: MutableRefObject<number>;
  /** Optional zero-layout scroll sampler for touch devices: reads live window.scrollY on the WebGL vsync. */
  sampleProgressRef?: MutableRefObject<(() => number) | null>;
  /** Where an exhibit may stand. Mutated by the shell whenever the layout changes. */
  frameRef: MutableRefObject<StageFrame | null>;
  /** True while the stage is on screen; rendering pauses when false. */
  isVisible: boolean;
  /** Touch or narrow device: lighter scene, no pointer parallax. */
  lite: boolean;
  /** Stacked layout: the exhibit stands above the copy instead of beside it. */
  stacked: boolean;
  /** Still art for reduced motion and for browsers without WebGL. */
  fallback?: ReactNode;
  /** Notifies the shell whether fallback art should render, avoiding fresh JSX props on every scroll beat. */
  onFallbackChange?: (active: boolean) => void;
  className?: string;
}

const VOID = "#06060A";
const GL_OPTIONS_DESKTOP = { antialias: true, depth: false, stencil: false, powerPreference: "high-performance", alpha: false } as const;
const GL_OPTIONS_LITE = { antialias: false, depth: false, stencil: false, powerPreference: "high-performance", alpha: false } as const;
/** The stage never takes the pointer: clicks reach the rail, wheel and touch reach the page. */
const CANVAS_STYLE = { pointerEvents: "none" } as const;
/** Vertical field of view beside the copy, and above it. */
const FOV = { wide: 40, stacked: 50 } as const;
/** How much of the free region's smaller half-dimension an exhibit may fill. */
const FILL = 0.92;
/** How far the pointer moves the eye sideways and up, per unit of distance to the exhibit ahead. */
const PARALLAX = { x: 0.055, y: 0.03, reach: 14 } as const;

type CanvasStatus = "loading" | "ready" | "lost";

interface RigProps extends Pick<RoadmapHorizonCanvasProps, "phases" | "timeline" | "progressRef" | "sampleProgressRef" | "frameRef" | "isVisible" | "lite" | "stacked"> {
  onStatus: (status: CanvasStatus) => void;
}

function ExpeditionRig({ phases, timeline, progressRef, sampleProgressRef, frameRef, isVisible, lite, stacked, onStatus }: RigProps) {
  const mount = useRef<THREE.Group>(null);
  const world = useRef<ExpeditionWorld | null>(null);
  const gl = useThree((state) => state.gl);
  const getState = useThree((state) => state.get);
  const rigRef = useRef({
    pose: { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, reach: 0 } as RoutePose,
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    lookAt: new THREE.Vector3(),
    pointer: new THREE.Vector2(),
    // The free region the lens is currently shifted to (eased toward the shell's measurement).
    free: { x: 0, y: 0, width: 0, height: 0 },
    time: 0,
    progress: 0,
    firstFrame: true,
  });

  useLayoutEffect(() => {
    const parent = mount.current;
    if (!parent) return;
    const model = createExpeditionWorld({ phases, timeline, lite, stacked });
    parent.add(model.root);
    const { scene, camera } = getState();
    model.prewarm(gl, scene, camera);
    world.current = model;
    rigRef.current.firstFrame = true;
    const lost = (event: Event) => {
      event.preventDefault();
      onStatus("lost");
    };
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", lost);
    if (gl.getContext().isContextLost()) onStatus("lost");
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      parent.remove(model.root);
      model.dispose();
      world.current = null;
    };
  }, [gl, getState, phases, timeline, lite, stacked, onStatus]);

  // The stage passes pointer events through, so the pointer is tracked on the window.
  useEffect(() => {
    if (lite || !isVisible) return;
    const pointer = rigRef.current.pointer;
    const track = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer.set(
        THREE.MathUtils.clamp((2 * event.clientX) / window.innerWidth - 1, -1, 1),
        THREE.MathUtils.clamp(1 - (2 * event.clientY) / window.innerHeight, -1, 1),
      );
    };
    const reset = () => {
      pointer.set(0, 0);
    };
    window.addEventListener("pointermove", track, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", track);
      document.documentElement.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [lite, isVisible]);

  useFrame(({ camera, size }, delta) => {
    const model = world.current;
    const { width, height } = size;
    if (!model || !isVisible || width < 1 || height < 1) return;
    const rig = rigRef.current;
    const view = camera as THREE.PerspectiveCamera;
    const dt = Math.min(delta, 0.1);
    rig.time += dt;

    // Where an exhibit may stand: the shell's measurement, or a sensible guess until it arrives.
    const measured = frameRef.current;
    const settle = rig.firstFrame ? 1 : 1 - Math.exp(-dt * 4);
    const free = rig.free;
    free.x += ((measured ? measured.x : width * (stacked ? 0.04 : 0.48)) - free.x) * settle;
    free.y += ((measured ? measured.y : height * 0.08) - free.y) * settle;
    free.width += ((measured ? measured.width : width * (stacked ? 0.92 : 0.46)) - free.width) * settle;
    free.height += ((measured ? measured.height : height * (stacked ? 0.4 : 0.86)) - free.height) * settle;
    const centreX = free.x + free.width / 2;
    const centreY = free.y + free.height / 2;

    // Shift the lens so the optical axis runs through the middle of that region.
    const fov = stacked ? FOV.stacked : FOV.wide;
    if (view.fov !== fov) view.fov = fov;
    view.setViewOffset(width, height, width / 2 - centreX, height / 2 - centreY, width, height);
    const focal = height / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const fit = focal / Math.max((Math.min(free.width, free.height) / 2) * FILL, 48);

    const rawProgress = sampleProgressRef?.current ? sampleProgressRef.current() : progressRef.current;
    const progress = THREE.MathUtils.clamp(rawProgress, 0, 1);
    rig.progress = progress;
    const pose = model.route.sample(progress, fit, stacked ? 0.5 : 1, rig.pose);
    // The pointer (or, on touch, a slow idle sway) lets the eye peek around the exhibit ahead; never off its axis as it passes through.
    const peek = Math.min(pose.reach, PARALLAX.reach);
    const swayX = lite ? Math.sin(rig.time * 0.28) * 0.14 : rig.pointer.x;
    const swayY = lite ? Math.sin(rig.time * 0.37) * 0.1 : rig.pointer.y;
    rig.position.set(pose.px + swayX * PARALLAX.x * peek, pose.py + swayY * PARALLAX.y * peek, pose.pz);
    rig.target.set(pose.tx, pose.ty, pose.tz);

    const damping = rig.firstFrame ? 1 : 1 - Math.exp(-dt * (lite ? 12 : 7));
    view.position.lerp(rig.position, damping);
    rig.lookAt.lerp(rig.target, damping);
    view.lookAt(rig.lookAt);
    // The world projects the horizon through this camera: its matrices must be this frame's.
    view.updateMatrixWorld();

    model.update({ progress, time: rig.time, delta: dt, camera: view, width, height, pixelRatio: gl.getPixelRatio(), fit, free });
    if (rig.firstFrame) {
      rig.firstFrame = false;
      onStatus("ready");
    }
  });

  return <group ref={mount} />;
}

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

/** Any render-time failure inside the WebGL tree falls back to the still art. */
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

export const RoadmapHorizonCanvas = memo(function RoadmapHorizonCanvas({
  phases, timeline, progressRef, sampleProgressRef, frameRef, isVisible, lite, stacked, fallback, onFallbackChange, className,
}: RoadmapHorizonCanvasProps) {
  const [status, setStatus] = useState<CanvasStatus>("loading");
  // Decided after hydration only: the server cannot know about motion preferences or WebGL.
  const hydrated = useHydrated();
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const canvasEnabled = hydrated && !reducedMotion && status !== "lost" && supportsWebGL();
  const showFallback = hydrated && !canvasEnabled;

  useEffect(() => {
    onFallbackChange?.(showFallback);
  }, [onFallbackChange, showFallback]);

  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
      {canvasEnabled && (
        <div className={cn("absolute inset-0 transform-gpu transition-opacity duration-700", status === "ready" ? "opacity-100" : "opacity-0")}>
          <SceneErrorBoundary onError={() => setStatus("lost")}>
            <Canvas
              key={lite ? "lite" : "full"}
              dpr={lite ? 1 : [1, 1.75]}
              gl={lite ? GL_OPTIONS_LITE : GL_OPTIONS_DESKTOP}
              frameloop={isVisible ? "always" : "demand"}
              camera={{ fov: stacked ? FOV.stacked : FOV.wide, near: 0.1, far: 700 }}
              style={CANVAS_STYLE}
            >
              <color attach="background" args={[VOID]} />
              <ExpeditionRig
                phases={phases}
                timeline={timeline}
                progressRef={progressRef}
                sampleProgressRef={sampleProgressRef}
                frameRef={frameRef}
                isVisible={isVisible}
                lite={lite}
                stacked={stacked}
                onStatus={setStatus}
              />
            </Canvas>
          </SceneErrorBoundary>
        </div>
      )}
      {showFallback && fallback}
    </div>
  );
});

export default RoadmapHorizonCanvas;
