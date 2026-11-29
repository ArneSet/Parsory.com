import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { smoothstep, type StackFrame } from "@/components/three/sensory/frame";
import {
  createFilamentGeometry,
  type StackGeometries,
} from "@/components/three/sensory/geometry";
import {
  createLabelTexture,
  labelWorldSize,
  paintLabelTexture,
  resolveLabelFontFamily,
} from "@/components/three/sensory/labelTexture";
import {
  ENTITY_LINKS,
  ENTITY_NODES,
  LANDMARK_BLOCKS,
  PLATE,
  RENDER_ORDER,
  STRATUM_LABELS,
  type EntityNode,
  type LandmarkBlock,
  type StackLabel,
} from "@/components/three/sensory/stackLayout";
import {
  BLOCK_FRAGMENT,
  BLOCK_VERTEX,
  createBlockUniforms,
  createFilamentUniforms,
  createGemUniforms,
  FILAMENT_FRAGMENT,
  FILAMENT_VERTEX,
  GEM_FRAGMENT,
  GEM_VERTEX,
  type BlockUniforms,
  type FilamentUniforms,
  type GemUniforms,
} from "@/components/three/shaders/sensoryArtifacts";
import {
  createSheetUniforms,
  SHEET_FRAGMENT,
  SHEET_VERTEX,
  type SheetUniforms,
} from "@/components/three/shaders/sensoryEnergy";

interface ArtifactProps {
  accent: string;
  frameRef: RefObject<StackFrame>;
}

/* -------------------------------------------------------------------------- */
/* 01 Perceive — CSR/SSR scan sheet riding the optical scanline              */
/* -------------------------------------------------------------------------- */

function PerceiveScanSheet({
  accent,
  frameRef,
  geometry,
}: ArtifactProps & { geometry: THREE.BufferGeometry }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => createSheetUniforms(accent), [accent]);

  useFrame(() => {
    const frame = frameRef.current;
    const mesh = meshRef.current;
    if (mesh) mesh.position.x = frame.sweep;
    const material = materialRef.current;
    if (material) {
      const edgeFade = 1 - smoothstep(PLATE.halfX - 0.3, PLATE.halfX + 0.25, Math.abs(frame.sweep));
      const u = material.uniforms as unknown as SheetUniforms;
      u.uIntensity.value = (frame.focus[0] ?? 0) * edgeFade * frame.intro;
    }
  });

  return (
    <mesh ref={meshRef} geometry={geometry} renderOrder={RENDER_ORDER.stratum(0) + 4} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={SHEET_VERTEX}
        fragmentShader={SHEET_FRAGMENT}
        side={THREE.DoubleSide}
        transparent
        premultipliedAlpha
        blending={THREE.AdditiveBlending}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/* Billboard labels                                                           */
/* -------------------------------------------------------------------------- */

function StratumLabel({
  label,
  layerIndex,
  accent,
  frameRef,
}: ArtifactProps & { label: StackLabel; layerIndex: number }) {
  const materialRef = useRef<THREE.SpriteMaterial>(null);
  const texture = useMemo(() => createLabelTexture(label.text), [label.text]);
  const [width, height] = labelWorldSize(label.text);
  const tone = label.accent ?? accent;

  useEffect(() => {
    let cancelled = false;
    const fontFamily = resolveLabelFontFamily();
    const paint = () => {
      if (!cancelled) paintLabelTexture(texture, label.text, tone, fontFamily);
    };
    paint();
    // Repaint once the self-hosted webfont is ready (first paint may use a fallback).
    document.fonts.load(`600 30px ${fontFamily}`).then(paint, () => undefined);
    return () => {
      cancelled = true;
      texture.dispose();
    };
  }, [texture, label.text, tone]);

  useFrame(() => {
    const material = materialRef.current;
    if (!material) return;
    const frame = frameRef.current;
    // Only the focused stratum speaks: labels are sprites drawn over every
    // layer, so faint ones from other strata would read as noise.
    const focus = smoothstep(0.2, 1, frame.focus[layerIndex] ?? 0);
    material.opacity = frame.intro * frame.explode * focus;
  });

  return (
    <sprite position={[label.x, label.y, label.z]} scale={[width, height, 1]} renderOrder={RENDER_ORDER.labels}>
      <spriteMaterial
        ref={materialRef}
        map={texture}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}

export function StratumLabels({
  layerIndex,
  accent,
  frameRef,
}: ArtifactProps & { layerIndex: number }) {
  const labels = STRATUM_LABELS[layerIndex] ?? [];
  return (
    <>
      {labels.map((label) => (
        <StratumLabel
          key={label.text}
          label={label}
          layerIndex={layerIndex}
          accent={accent}
          frameRef={frameRef}
        />
      ))}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 03 Structure — extruded semantic landmark blocks                           */
/* -------------------------------------------------------------------------- */

const STRUCTURE_INDEX = 2;

function LandmarkBlockMesh({
  block,
  accent,
  frameRef,
  geometry,
}: ArtifactProps & { block: LandmarkBlock; geometry: THREE.BufferGeometry }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => createBlockUniforms(accent), [accent]);

  useFrame(() => {
    const frame = frameRef.current;
    const focus = frame.focus[STRUCTURE_INDEX] ?? 0;
    // Blocks extrude out of the plate as the Structure layer takes focus.
    const extrude = frame.explode * (0.22 + 0.78 * focus);
    const height = Math.max(block.height * extrude, 0.002);

    const mesh = meshRef.current;
    if (mesh) {
      mesh.position.y = block.base * extrude;
      mesh.scale.set(block.width, height, block.depth);
    }
    const material = materialRef.current;
    if (material) {
      const u = material.uniforms as unknown as BlockUniforms;
      u.uSize.value.set(block.width, height, block.depth);
      u.uActive.value = focus;
      u.uOpacity.value = frame.intro * frame.explode;
      u.uTime.value = frame.time;
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      position={[block.x, 0, block.z]}
      renderOrder={RENDER_ORDER.stratum(STRUCTURE_INDEX) + 2}
      frustumCulled={false}
    >
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={BLOCK_VERTEX}
        fragmentShader={BLOCK_FRAGMENT}
        transparent
        premultipliedAlpha
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/* 04 Extract — entity gems bound by glowing filaments                        */
/* -------------------------------------------------------------------------- */

const EXTRACT_INDEX = 3;

function nodePosition(node: EntityNode): THREE.Vector3 {
  return new THREE.Vector3(node.x, node.lift, node.z);
}

function EntityFilament({
  from,
  to,
  seed,
  accent,
  frameRef,
}: ArtifactProps & { from: EntityNode; to: EntityNode; seed: number }) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(
    () => createFilamentGeometry(nodePosition(from), nodePosition(to)),
    [from, to],
  );
  const uniforms = useMemo(() => createFilamentUniforms(accent, seed), [accent, seed]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const material = materialRef.current;
    if (!material) return;
    const frame = frameRef.current;
    const u = material.uniforms as unknown as FilamentUniforms;
    u.uTime.value = frame.time;
    u.uActive.value = frame.focus[EXTRACT_INDEX] ?? 0;
    u.uOpacity.value = frame.intro * frame.explode;
  });

  return (
    <mesh geometry={geometry} renderOrder={RENDER_ORDER.stratum(EXTRACT_INDEX) + 2} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={FILAMENT_VERTEX}
        fragmentShader={FILAMENT_FRAGMENT}
        transparent
        premultipliedAlpha
        blending={THREE.AdditiveBlending}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

function EntityGem({
  node,
  accent,
  frameRef,
  geometry,
  glowTexture,
}: ArtifactProps & {
  node: EntityNode;
  geometry: THREE.BufferGeometry;
  glowTexture: THREE.Texture;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const glowRef = useRef<THREE.SpriteMaterial>(null);
  const uniforms = useMemo(() => createGemUniforms(accent), [accent]);
  const spin = node.x * 3.1;

  useFrame(() => {
    const frame = frameRef.current;
    const focus = frame.focus[EXTRACT_INDEX] ?? 0;
    const mesh = meshRef.current;
    if (mesh) {
      mesh.rotation.y = frame.time * 0.6 + spin;
      mesh.rotation.x = frame.time * 0.31 + spin;
    }
    const material = materialRef.current;
    if (material) {
      const u = material.uniforms as unknown as GemUniforms;
      u.uTime.value = frame.time;
      u.uActive.value = focus;
      u.uOpacity.value = frame.intro * frame.explode;
    }
    const glow = glowRef.current;
    if (glow) glow.opacity = frame.intro * frame.explode * (0.25 + 0.6 * focus);
  });

  return (
    <group position={[node.x, node.lift, node.z]}>
      <mesh
        ref={meshRef}
        geometry={geometry}
        scale={node.size}
        renderOrder={RENDER_ORDER.stratum(EXTRACT_INDEX) + 4}
        frustumCulled={false}
      >
        <shaderMaterial
          ref={materialRef}
          uniforms={uniforms}
          vertexShader={GEM_VERTEX}
          fragmentShader={GEM_FRAGMENT}
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      <sprite scale={[node.size * 5.5, node.size * 5.5, 1]} renderOrder={RENDER_ORDER.stratum(EXTRACT_INDEX) + 3}>
        <spriteMaterial
          ref={glowRef}
          map={glowTexture}
          color={accent}
          blending={THREE.AdditiveBlending}
          transparent
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
    </group>
  );
}

function EntityGraph({
  accent,
  frameRef,
  geometry,
  glowTexture,
}: ArtifactProps & { geometry: THREE.BufferGeometry; glowTexture: THREE.Texture }) {
  const groupRef = useRef<THREE.Group>(null);

  // The graph grows up out of its plate as the stack explodes.
  useFrame(() => {
    const group = groupRef.current;
    if (group) group.scale.set(1, Math.max(frameRef.current.explode, 0.001), 1);
  });

  return (
    <group ref={groupRef}>
      {ENTITY_LINKS.map(([from, to], i) => (
        <EntityFilament
          key={`${from.label}-${to.label}`}
          from={from}
          to={to}
          seed={i * 0.27}
          accent={accent}
          frameRef={frameRef}
        />
      ))}
      {ENTITY_NODES.map((node) => (
        <EntityGem
          key={node.label}
          node={node}
          accent={accent}
          frameRef={frameRef}
          geometry={geometry}
          glowTexture={glowTexture}
        />
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/* Per-layer artifact switch                                                  */
/* -------------------------------------------------------------------------- */

export function StratumArtifacts({
  layerIndex,
  accent,
  frameRef,
  geometries,
  glowTexture,
}: ArtifactProps & {
  layerIndex: number;
  geometries: StackGeometries;
  glowTexture: THREE.Texture;
}) {
  switch (layerIndex) {
    case 0:
      return <PerceiveScanSheet accent={accent} frameRef={frameRef} geometry={geometries.sheet} />;
    case STRUCTURE_INDEX:
      return (
        <>
          {LANDMARK_BLOCKS.map((block) => (
            <LandmarkBlockMesh
              key={`${block.x}:${block.z}`}
              block={block}
              accent={accent}
              frameRef={frameRef}
              geometry={geometries.block}
            />
          ))}
        </>
      );
    case EXTRACT_INDEX:
      return (
        <EntityGraph
          accent={accent}
          frameRef={frameRef}
          geometry={geometries.gem}
          glowTexture={glowTexture}
        />
      );
    default:
      return null;
  }
}
