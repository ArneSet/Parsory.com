import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  clamp01,
  explodeFromProgress,
  focusPositionFromProgress,
  LAYER_STARTS,
  layerIndexFromProgress,
  STORY_LAYER_COUNT,
} from "@/components/story/choreography";
import { SENSORY_STORY_LAYERS } from "@/components/story/layers";
import { ESTABLISHING_SHOT, sampleShot, type CameraShot } from "@/components/three/sensory/cameraShots";
import { BaseplateUnderglow, FocalBeam } from "@/components/three/sensory/FocalBeam";
import {
  createSpring,
  createStackFrame,
  damp,
  lerp,
  smoothstep,
  stepSpring,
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

/** Exploded gap between strata (world units) vs. the compact slab's. */
const COMPACT_GAP = 0.07;
const EXPLODED_GAP = 0.9;
const FINALE_START = LAYER_STARTS[STORY_LAYER_COUNT - 1] ?? 0.82;
const IGNITION_START = FINALE_START - 0.04;
const IGNITION_END = FINALE_START + 0.06;
const OUTPUTS_START = FINALE_START + 0.02;
const OUTPUTS_END = FINALE_START + 0.13;

/** Extra smoothing on top of GSAP's scrub (exponential, per second). */
const PROGRESS_DAMPING = 7.5;
/** Time for the camera springs to settle onto a new framing (seconds). */
const CAMERA_SMOOTH_TIME = 0.42;

interface SensoryStackSceneProps {
  /** 0..1 scroll progress, written by GSAP ScrollTrigger — read only inside useFrame. */
  progressRef: RefObject<number>;
}

function createCameraRig() {
  return {
    ready: false,
    progress: 0,
    azimuth: createSpring(ESTABLISHING_SHOT.azimuth),
    elevation: createSpring(ESTABLISHING_SHOT.elevation),
    distance: createSpring(0),
    targetY: createSpring(0),
    fov: createSpring(ESTABLISHING_SHOT.fov),
    pointerX: 0,
    pointerY: 0,
    pointerTargetX: 0,
    pointerTargetY: 0,
    shot: { ...ESTABLISHING_SHOT } as CameraShot,
  };
}

export function SensoryStackScene({ progressRef }: SensoryStackSceneProps) {
  const frameRef = useRef<StackFrame>(createStackFrame());
  const rigRef = useRef(createCameraRig());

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
      rigRef.current.pointerTargetX = (event.clientX / window.innerWidth) * 2 - 1;
      rigRef.current.pointerTargetY = -((event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  /*
   * Director. Everything derives from one smoothed playhead:
   *   raw GSAP progress -> damped progress -> explode / chapter / focus position
   *   focus position (continuous 0..4) -> blended camera shot -> springs.
   * No discrete index ever feeds the camera, so there is nothing to snap.
   */
  useFrame((state, delta) => {
    const frame = frameRef.current;
    const rig = rigRef.current;
    const dt = Math.min(delta, 1 / 20);
    const raw = clamp01(progressRef.current);
    rig.progress = rig.ready ? damp(rig.progress, raw, PROGRESS_DAMPING, dt) : raw;
    const progress = rig.progress;
    const time = state.clock.elapsedTime;

    frame.time = time;
    frame.progress = progress;
    frame.explode = explodeFromProgress(progress);
    frame.activeIndex = layerIndexFromProgress(progress);
    frame.focusPosition = focusPositionFromProgress(progress);
    frame.intro = damp(frame.intro, 1, 4, dt);
    frame.sweep = sweepAt(time);
    frame.beam = frame.explode * (0.3 + 0.7 * smoothstep(IGNITION_START, IGNITION_END, progress));
    frame.outputs = smoothstep(OUTPUTS_START, OUTPUTS_END, progress);

    const gap = lerp(COMPACT_GAP, EXPLODED_GAP, frame.explode);
    const idleFloat = Math.sin(time * 0.9) * 0.03 * (1 - frame.explode);
    for (let i = 0; i < STORY_LAYER_COUNT; i++) {
      const focus = damp(frame.focus[i] ?? 0, i === frame.activeIndex ? 1 : 0, 6, dt);
      frame.focus[i] = focus;
      const lift = focus * 0.16 * frame.explode;
      const bob = Math.sin(time * 0.8 + i * 1.4) * 0.014 * frame.explode;
      frame.layerY[i] = (2 - i) * gap + lift + bob + idleFloat;
    }

    const follow = 1 - Math.exp(-dt * 2.4);
    rig.pointerX += (rig.pointerTargetX - rig.pointerX) * follow;
    rig.pointerY += (rig.pointerTargetY - rig.pointerY) * follow;

    // Continuous framing along the focus position (no discrete layer index).
    const shot = sampleShot(frame.focusPosition, frame.explode, rig.shot);
    const camera = state.camera as THREE.PerspectiveCamera;

    // First frame: start the springs on target (no swoop in from defaults).
    if (!rig.ready) rig.fov.value = shot.fov;
    const fov = stepSpring(rig.fov, shot.fov, CAMERA_SMOOTH_TIME, dt);
    if (Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Fit the stack to the canvas: the compact slab first, the full exploded
    // tower (plus the laser overshoot) later. Narrow canvases back off further.
    // camera.aspect, not the canvas size: a view offset (BandFraming) narrows
    // the frame the stack is fitted into.
    const aspect = Number.isFinite(camera.aspect) && camera.aspect > 0 ? camera.aspect : 1;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const extentW = lerp(4.1, 4.5, frame.explode);
    const extentH = lerp(2.9, 6.0, frame.explode);
    const fit = Math.max(extentH / 2 / tanHalfFov, extentW / 2 / (tanHalfFov * aspect));

    // Look target: interpolated between the rest heights of the two strata
    // the focus position sits between — continuous, never a jump.
    const position = Math.min(Math.max(frame.focusPosition, 0), STORY_LAYER_COUNT - 1);
    const lower = Math.floor(position);
    const upper = Math.min(lower + 1, STORY_LAYER_COUNT - 1);
    const focusY = lerp((2 - lower) * gap, (2 - upper) * gap, position - lower);
    const targetYGoal = 0.2 * frame.explode + focusY * shot.focusWeight;

    if (!rig.ready) {
      rig.azimuth.value = shot.azimuth;
      rig.elevation.value = shot.elevation;
      rig.distance.value = fit * shot.distance;
      rig.targetY.value = targetYGoal;
      rig.ready = true;
    }

    const distance = stepSpring(rig.distance, fit * shot.distance, CAMERA_SMOOTH_TIME, dt);
    const targetY = stepSpring(rig.targetY, targetYGoal, CAMERA_SMOOTH_TIME, dt);
    const azimuth =
      stepSpring(rig.azimuth, shot.azimuth, CAMERA_SMOOTH_TIME, dt) +
      rig.pointerX * 0.1 +
      Math.sin(time * 0.16) * 0.012;
    const elevation = stepSpring(rig.elevation, shot.elevation, CAMERA_SMOOTH_TIME, dt) + rig.pointerY * 0.05;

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
