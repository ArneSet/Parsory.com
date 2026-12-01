import { useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { STORY_LAYER_COUNT } from "@/components/scanner/sensory-story/choreography";
import type { StackFrame } from "@/components/three/sensory/frame";
import type { StackGeometries } from "@/components/three/sensory/geometry";
import { RENDER_ORDER, STRATUM_SLOT } from "@/components/three/sensory/stackLayout";
import {
  BAND_FRAGMENT,
  BAND_VERTEX,
  CAP_FRAGMENT,
  CAP_VERTEX,
  createBandUniforms,
  createCapUniforms,
  type BandUniforms,
  type CapUniforms,
} from "@/components/three/shaders/sensoryGlass";

interface GlassStratumProps {
  index: number;
  accent: string;
  frameRef: RefObject<StackFrame>;
  geometries: StackGeometries;
  children?: ReactNode;
}

/**
 * One translucent glass layer; children (artifacts, labels) ride along with
 * it. The rounded side band is drawn in two passes around the cap: its back
 * faces (the far walls, seen through the glass) first, its front faces (the
 * near walls) after — so the far walls never paint over the top face.
 */
export function GlassStratum({
  index,
  accent,
  frameRef,
  geometries,
  children,
}: GlassStratumProps) {
  const groupRef = useRef<THREE.Group>(null);
  const capRef = useRef<THREE.ShaderMaterial>(null);
  const bandRef = useRef<THREE.ShaderMaterial>(null);

  const capUniforms = useMemo(() => createCapUniforms(accent, index), [accent, index]);
  // Shared by both band passes, so one update drives the whole rim.
  const bandUniforms = useMemo(() => createBandUniforms(accent), [accent]);

  const isBaseplate = index === STORY_LAYER_COUNT - 1;
  const order = RENDER_ORDER.stratum(index);
  const bandScale: [number, number, number] = [1, isBaseplate ? 1.8 : 1, 1];

  useFrame(() => {
    const frame = frameRef.current;
    const focus = frame.focus[index] ?? 0;
    // While compact, the lower strata recede so the stack reads as one slab.
    const presence = index === 0 ? 1 : 0.35 + 0.65 * frame.explode;

    const group = groupRef.current;
    if (group) group.position.y = frame.layerY[index] ?? 0;

    const cap = capRef.current;
    if (cap) {
      const u = cap.uniforms as unknown as CapUniforms;
      u.uTime.value = frame.time;
      u.uActive.value = focus;
      u.uDim.value = frame.explode;
      u.uPresence.value = presence;
      u.uContent.value = index === 0 ? 1 : frame.explode;
      u.uBeam.value = frame.beam * (isBaseplate ? 1.35 : 1);
      u.uSweep.value = frame.sweep;
      u.uOpacity.value = frame.intro;
    }

    const band = bandRef.current;
    if (band) {
      const u = band.uniforms as unknown as BandUniforms;
      u.uActive.value = focus;
      u.uDim.value = frame.explode;
      u.uPresence.value = presence;
      u.uOpacity.value = frame.intro;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh
        geometry={geometries.band}
        renderOrder={order + STRATUM_SLOT.bandBack}
        scale={bandScale}
        frustumCulled={false}
      >
        <shaderMaterial
          uniforms={bandUniforms}
          vertexShader={BAND_VERTEX}
          fragmentShader={BAND_FRAGMENT}
          side={THREE.BackSide}
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometries.cap} renderOrder={order + STRATUM_SLOT.cap} frustumCulled={false}>
        <shaderMaterial
          ref={capRef}
          uniforms={capUniforms}
          vertexShader={CAP_VERTEX}
          fragmentShader={CAP_FRAGMENT}
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      <mesh
        geometry={geometries.band}
        renderOrder={order + STRATUM_SLOT.bandFront}
        scale={bandScale}
        frustumCulled={false}
      >
        <shaderMaterial
          ref={bandRef}
          uniforms={bandUniforms}
          vertexShader={BAND_VERTEX}
          fragmentShader={BAND_FRAGMENT}
          side={THREE.FrontSide}
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      {children}
    </group>
  );
}
