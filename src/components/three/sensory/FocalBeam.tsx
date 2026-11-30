import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { STORY_LAYER_COUNT } from "@/components/scanner/sensory-story/choreography";
import type { StackFrame } from "@/components/three/sensory/frame";
import type { StackGeometries } from "@/components/three/sensory/geometry";
import { PLATE, RENDER_ORDER, STRATUM_SLOT } from "@/components/three/sensory/stackLayout";
import {
  BEAM_FRAGMENT,
  BEAM_VERTEX,
  createBeamUniforms,
  createMotesUniforms,
  createUnderglowUniforms,
  MOTES_FRAGMENT,
  MOTES_VERTEX,
  UNDERGLOW_FRAGMENT,
  UNDERGLOW_VERTEX,
  type BeamUniforms,
  type MotesUniforms,
  type UnderglowUniforms,
} from "@/components/three/shaders/sensoryEnergy";

const BASEPLATE = STORY_LAYER_COUNT - 1;
/** How far the laser continues above the top stratum. */
const BEAM_OVERSHOOT = 0.95;

interface EnergyProps {
  frameRef: RefObject<StackFrame>;
  geometries: StackGeometries;
}

/**
 * One stretch of the laser, from stratum `from` up to the stratum above it
 * (or past the top plate for the last segment). It is drawn right after the
 * stratum below and before the stratum above, so every plate composites
 * over the light beneath it: the beam visibly pierces the glass instead of
 * floating in front of the whole stack.
 */
function BeamSegment({ from, frameRef, geometries }: EnergyProps & { from: number }) {
  const coreRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const coreMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const glowMaterialRef = useRef<THREE.ShaderMaterial>(null);

  const coreUniforms = useMemo(() => createBeamUniforms(1.5, 1), []);
  const glowUniforms = useMemo(() => createBeamUniforms(2.4, 0), []);
  const order = RENDER_ORDER.stratum(from) + STRATUM_SLOT.beam;

  useFrame(() => {
    const frame = frameRef.current;
    const baseY = frame.layerY[BASEPLATE] ?? 0;
    const topY = (frame.layerY[0] ?? 0) + BEAM_OVERSHOOT;
    const span = Math.max(topY - baseY, 0.001);
    const startY = frame.layerY[from] ?? baseY;
    const endY = from > 0 ? (frame.layerY[from - 1] ?? topY) : topY;
    const height = Math.max(endY - startY, 0.001);
    const segStart = (startY - baseY) / span;
    const segEnd = (endY - baseY) / span;
    const flicker = 0.94 + 0.06 * Math.sin(frame.time * 13) * Math.sin(frame.time * 7.3);

    for (const mesh of [coreRef.current, glowRef.current]) {
      if (!mesh) continue;
      mesh.position.y = startY;
      mesh.scale.y = height;
    }

    const core = coreMaterialRef.current;
    if (core) {
      const u = core.uniforms as unknown as BeamUniforms;
      u.uTime.value = frame.time;
      u.uIntensity.value = frame.beam * 1.5 * flicker * frame.intro;
      u.uSegStart.value = segStart;
      u.uSegEnd.value = segEnd;
    }
    const glow = glowMaterialRef.current;
    if (glow) {
      const u = glow.uniforms as unknown as BeamUniforms;
      u.uTime.value = frame.time;
      u.uIntensity.value = frame.beam * 0.5 * frame.intro;
      u.uSegStart.value = segStart;
      u.uSegEnd.value = segEnd;
    }
  });

  return (
    <>
      <mesh ref={glowRef} geometry={geometries.beamGlow} renderOrder={order} frustumCulled={false}>
        <shaderMaterial
          ref={glowMaterialRef}
          uniforms={glowUniforms}
          vertexShader={BEAM_VERTEX}
          fragmentShader={BEAM_FRAGMENT}
          side={THREE.DoubleSide}
          transparent
          premultipliedAlpha
          blending={THREE.AdditiveBlending}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={coreRef} geometry={geometries.beamCore} renderOrder={order} frustumCulled={false}>
        <shaderMaterial
          ref={coreMaterialRef}
          uniforms={coreUniforms}
          vertexShader={BEAM_VERTEX}
          fragmentShader={BEAM_FRAGMENT}
          transparent
          premultipliedAlpha
          blending={THREE.AdditiveBlending}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

/** Segment roots, baseplate first: 05 -> 04 -> 03 -> 02 -> 01 -> overshoot. */
const SEGMENT_ROOTS = Array.from({ length: STORY_LAYER_COUNT }, (_, i) => BASEPLATE - i);

/**
 * Golden-amber focal laser rising from the 05 baseplate through every
 * stratum: a white-hot core, a soft volumetric sheath, and rising motes.
 */
export function FocalBeam({ frameRef, geometries }: EnergyProps) {
  const motesRef = useRef<THREE.Points>(null);
  const motesMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const motesUniforms = useMemo(() => createMotesUniforms(), []);

  useFrame((state) => {
    const frame = frameRef.current;
    const baseY = frame.layerY[BASEPLATE] ?? 0;
    const span = Math.max((frame.layerY[0] ?? 0) + BEAM_OVERSHOOT - baseY, 0.001);

    const motes = motesRef.current;
    if (motes) motes.position.y = baseY;
    const motesMaterial = motesMaterialRef.current;
    if (motesMaterial) {
      const u = motesMaterial.uniforms as unknown as MotesUniforms;
      u.uTime.value = frame.time;
      u.uHeight.value = span;
      u.uIntensity.value = frame.beam * frame.intro;
      u.uPixelRatio.value = state.viewport.dpr;
    }
  });

  return (
    <>
      {SEGMENT_ROOTS.map((from) => (
        <BeamSegment key={from} from={from} frameRef={frameRef} geometries={geometries} />
      ))}
      <points ref={motesRef} geometry={geometries.motes} renderOrder={RENDER_ORDER.motes} frustumCulled={false}>
        <shaderMaterial
          ref={motesMaterialRef}
          uniforms={motesUniforms}
          vertexShader={MOTES_VERTEX}
          fragmentShader={MOTES_FRAGMENT}
          transparent
          premultipliedAlpha
          blending={THREE.AdditiveBlending}
          depthTest={false}
          depthWrite={false}
        />
      </points>
    </>
  );
}

/** Warm light pooling beneath the incandescent baseplate. */
export function BaseplateUnderglow({ frameRef, geometries }: EnergyProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => createUnderglowUniforms(), []);

  useFrame(() => {
    const frame = frameRef.current;
    const mesh = meshRef.current;
    if (mesh) mesh.position.y = (frame.layerY[BASEPLATE] ?? 0) - PLATE.thickness * 2;
    const material = materialRef.current;
    if (material) {
      const u = material.uniforms as unknown as UnderglowUniforms;
      u.uTime.value = frame.time;
      u.uIntensity.value =
        (0.25 + 0.75 * frame.beam) * (0.35 + 0.65 * frame.explode) * frame.intro;
    }
  });

  return (
    <mesh ref={meshRef} geometry={geometries.underglow} renderOrder={RENDER_ORDER.underglow} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={UNDERGLOW_VERTEX}
        fragmentShader={UNDERGLOW_FRAGMENT}
        transparent
        premultipliedAlpha
        blending={THREE.AdditiveBlending}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}
