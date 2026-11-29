import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  clamp01,
  explodeFromProgress,
  LAYER_STARTS,
  layerIndexFromProgress,
  STORY_LAYER_COUNT,
} from "@/components/scanner/sensory-story/choreography";
import { SENSORY_STORY_LAYERS } from "@/components/scanner/sensory-story/layers";
import { BaseplateUnderglow, FocalBeam } from "@/components/three/sensory/FocalBeam";
import {
  createStackFrame,
  damp,
  lerp,
  smoothstep,
  sweepAt,
  type StackFrame,
} from "@/components/three/sensory/frame";
import {
  createGlowTexture,
  createStackGeometries,
  disposeStackGeometries,
} from "@/components/three/sensory/geometry";
import { GlassStratum } from "@/components/three/sensory/GlassStratum";
import { StratumArtifacts, StratumLabels } from "@/components/three/sensory/StratumArtifacts";

/** Exploded gap between strata (world units) vs. the compact card's. */
const COMPACT_GAP = 0.07;
const EXPLODED_GAP = 0.9;
const IGNITION_START = (LAYER_STARTS[4] ?? 0.84) - 0.04;
const IGNITION_END = (LAYER_STARTS[4] ?? 0.84) + 0.06;

interface SensoryStackSceneProps {
  /** 0..1 scroll progress, written by GSAP ScrollTrigger — read only inside useFrame. */
  progressRef: RefObject<number>;
}

export function SensoryStackScene({ progressRef }: SensoryStackSceneProps) {
  const frameRef = useRef<StackFrame>(createStackFrame());
  const pointerRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  const geometries = useMemo(() => createStackGeometries(), []);
  const glowTexture = useMemo(() => createGlowTexture(), []);

  useEffect(
    () => () => {
      disposeStackGeometries(geometries);
      glowTexture.dispose();
    },
    [geometries, glowTexture],
  );

  // The canvas ignores pointer events (it must never block scrolling), so
  // parallax listens on the window.
  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      pointerRef.current.targetX = (event.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.targetY = -((event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  // Director: derive the whole frame from scroll progress, then aim the camera.
  useFrame((state, delta) => {
    const frame = frameRef.current;
    const dt = Math.min(delta, 1 / 20);
    const progress = clamp01(progressRef.current);
    const time = state.clock.elapsedTime;

    frame.time = time;
    frame.progress = progress;
    frame.explode = explodeFromProgress(progress);
    frame.activeIndex = layerIndexFromProgress(progress);
    frame.intro = damp(frame.intro, 1, 1.6, dt);
    frame.sweep = sweepAt(time);
    frame.beam = frame.explode * (0.3 + 0.7 * smoothstep(IGNITION_START, IGNITION_END, progress));

    const gap = lerp(COMPACT_GAP, EXPLODED_GAP, frame.explode);
    const idleFloat = Math.sin(time * 0.9) * 0.03 * (1 - frame.explode);
    for (let i = 0; i < STORY_LAYER_COUNT; i++) {
      const focus = damp(frame.focus[i] ?? 0, i === frame.activeIndex ? 1 : 0, 6, dt);
      frame.focus[i] = focus;
      const lift = focus * 0.16 * frame.explode;
      const bob = Math.sin(time * 0.8 + i * 1.4) * 0.018 * frame.explode;
      frame.layerY[i] = (2 - i) * gap + lift + bob + idleFloat;
    }

    const pointer = pointerRef.current;
    const follow = 1 - Math.exp(-dt * 2.4);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;

    // Fit the stack to the canvas: the compact card first, the full exploded
    // tower (plus the laser overshoot) later. Narrow canvases back off further.
    const camera = state.camera as THREE.PerspectiveCamera;
    const aspect = state.size.width / Math.max(state.size.height, 1);
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const extentW = lerp(4.1, 4.4, frame.explode);
    const extentH = lerp(2.9, 6.0, frame.explode);
    const distance = Math.max(extentH / 2 / tanHalfFov, extentW / 2 / (tanHalfFov * aspect));

    const elevation = lerp(0.8, 0.4, frame.explode) + pointer.y * 0.06;
    const azimuth = lerp(0.56, 0.72, frame.explode) + (progress - 0.5) * 0.2 + pointer.x * 0.12;
    const activeY = frame.layerY[frame.activeIndex] ?? 0;
    const targetY = (0.2 + activeY * 0.1) * frame.explode;
    const horizontal = Math.cos(elevation) * distance;

    camera.position.set(
      Math.sin(azimuth) * horizontal,
      targetY + Math.sin(elevation) * distance,
      Math.cos(azimuth) * horizontal,
    );
    camera.lookAt(0, targetY, 0);
  }, -1);

  return (
    <>
      <BaseplateUnderglow frameRef={frameRef} geometries={geometries} />
      {SENSORY_STORY_LAYERS.map((layer, index) => (
        <GlassStratum
          key={layer.id}
          index={index}
          accent={layer.accent}
          frameRef={frameRef}
          geometries={geometries}
        >
          <StratumArtifacts
            layerIndex={index}
            accent={layer.accent}
            frameRef={frameRef}
            geometries={geometries}
            glowTexture={glowTexture}
          />
          <StratumLabels layerIndex={index} accent={layer.accent} frameRef={frameRef} />
        </GlassStratum>
      ))}
      <FocalBeam frameRef={frameRef} geometries={geometries} />
    </>
  );
}
