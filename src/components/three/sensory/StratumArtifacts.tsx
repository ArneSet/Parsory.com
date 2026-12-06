import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FINALE_AZIMUTH } from "@/components/three/sensory/cameraShots";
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
  createHudTexture,
  createPlaqueTexture,
  finaleFontLoads,
  paintHud,
  paintPlaque,
  resolveCanvasFonts,
} from "@/components/three/sensory/outputCardTexture";
import {
  DISCOVERY_LINKS,
  DISCOVERY_NODES,
  DISCOVERY_PILLARS,
  ENTITY_LINKS,
  ENTITY_NODES,
  LANDMARK_BLOCKS,
  LANDMARK_FLOOR_INDEX,
  OUTPUT_CARD,
  OUTPUT_PLAQUE,
  PLATE,
  pillarHeight,
  RENDER_ORDER,
  STRATUM_LABELS,
  STRATUM_SLOT,
  type DiscoveryNodeId,
  type EntityNode,
  type LandmarkBlock,
  type StackLabel,
} from "@/components/three/sensory/stackLayout";
import {
  BLOCK_FRAGMENT,
  BLOCK_VERTEX,
  createBlockUniforms,
  createFilamentUniforms,
  createWaferUniforms,
  FILAMENT_FRAGMENT,
  FILAMENT_VERTEX,
  WAFER_FRAGMENT,
  WAFER_VERTEX,
  type BlockUniforms,
  type FilamentUniforms,
  type WaferUniforms,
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

const DANGER = "#F43F5E";
const PERCEIVE_INDEX = 0;
const PARSE_INDEX = 1;
const STRUCTURE_INDEX = 2;
const EXTRACT_INDEX = 3;
const DEPLOY_INDEX = 4;

const artifactOrder = (layer: number, offset = 0) =>
  RENDER_ORDER.stratum(layer) + STRATUM_SLOT.artifact + offset;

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
      u.uIntensity.value = (frame.focus[PERCEIVE_INDEX] ?? 0) * edgeFade * frame.intro;
    }
  });

  return (
    <mesh ref={meshRef} geometry={geometry} renderOrder={artifactOrder(PERCEIVE_INDEX, 1)} frustumCulled={false}>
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
/* Shared: hairline filament with a travelling light packet                   */
/* -------------------------------------------------------------------------- */

function Filament({
  from,
  to,
  arc,
  seed,
  accent,
  layerIndex,
  frameRef,
  renderOrder,
}: ArtifactProps & {
  from: THREE.Vector3;
  to: THREE.Vector3;
  arc: number;
  seed: number;
  layerIndex: number;
  renderOrder: number;
}) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(() => createFilamentGeometry(from, to, arc), [from, to, arc]);
  const uniforms = useMemo(() => createFilamentUniforms(accent, seed), [accent, seed]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const material = materialRef.current;
    if (!material) return;
    const frame = frameRef.current;
    const u = material.uniforms as unknown as FilamentUniforms;
    u.uTime.value = frame.time;
    u.uActive.value = frame.focus[layerIndex] ?? 0;
    u.uOpacity.value = frame.intro * frame.explode;
  });

  return (
    <mesh geometry={geometry} renderOrder={renderOrder} frustumCulled={false}>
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

/* -------------------------------------------------------------------------- */
/* 02 Parse — contract pillars + crawl-path signal pulses                     */
/* -------------------------------------------------------------------------- */

function ContractPillar({
  node,
  height,
  width,
  missing,
  accent,
  frameRef,
  geometry,
}: ArtifactProps & {
  node: DiscoveryNodeId;
  height: number;
  width: number;
  missing: boolean;
  geometry: THREE.BufferGeometry;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const tone = missing ? DANGER : accent;
  const uniforms = useMemo(() => createBlockUniforms(tone), [tone]);
  const [x, z] = DISCOVERY_NODES[node];

  useFrame(() => {
    const frame = frameRef.current;
    const focus = frame.focus[PARSE_INDEX] ?? 0;
    // Pillars rise out of the plate as Parse takes focus.
    const rise = frame.explode * (0.3 + 0.7 * focus);
    const h = Math.max(height * rise, 0.002);
    const mesh = meshRef.current;
    if (mesh) mesh.scale.set(width, h, width);
    const material = materialRef.current;
    if (material) {
      const u = material.uniforms as unknown as BlockUniforms;
      u.uSize.value.set(width, h, width);
      // The missing /llms.txt contract flickers like a dead link.
      const flicker = missing ? 0.55 + 0.25 * Math.sin(frame.time * 5.2) * Math.sin(frame.time * 2.3) : 1;
      u.uActive.value = focus * flicker;
      u.uOpacity.value = frame.intro * frame.explode * (missing ? 0.75 : 1);
      u.uTime.value = frame.time + x * 2.1;
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      position={[x, 0, z]}
      renderOrder={artifactOrder(PARSE_INDEX, 1)}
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

function pillarTop(node: DiscoveryNodeId): THREE.Vector3 {
  const [x, z] = DISCOVERY_NODES[node];
  return new THREE.Vector3(x, pillarHeight(node), z);
}

const DISCOVERY_PATHS = DISCOVERY_LINKS.map(([from, to], i) => ({
  key: `${from}-${to}`,
  from: pillarTop(from),
  to: pillarTop(to),
  missing: to === "llms",
  seed: i * 0.31,
}));

function ParseNetwork({
  accent,
  frameRef,
  geometry,
}: ArtifactProps & { geometry: THREE.BufferGeometry }) {
  const pathsRef = useRef<THREE.Group>(null);

  // Crawl paths ride on the pillar tops, so they rise with the pillars.
  useFrame(() => {
    const frame = frameRef.current;
    const rise = frame.explode * (0.3 + 0.7 * (frame.focus[PARSE_INDEX] ?? 0));
    pathsRef.current?.scale.set(1, Math.max(rise, 0.001), 1);
  });

  return (
    <>
      {DISCOVERY_PILLARS.map((pillar) => (
        <ContractPillar
          key={pillar.node}
          node={pillar.node}
          height={pillar.height}
          width={pillar.width}
          missing={Boolean(pillar.missing)}
          accent={accent}
          frameRef={frameRef}
          geometry={geometry}
        />
      ))}
      <group ref={pathsRef}>
        {DISCOVERY_PATHS.map((path) => (
          <Filament
            key={path.key}
            from={path.from}
            to={path.to}
            arc={0.14}
            seed={path.seed}
            accent={path.missing ? DANGER : accent}
            layerIndex={PARSE_INDEX}
            frameRef={frameRef}
            renderOrder={artifactOrder(PARSE_INDEX, 2)}
          />
        ))}
      </group>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 03 Structure — extruded semantic landmark blocks, depth-sorted             */
/* -------------------------------------------------------------------------- */

const LANDMARK_COUNT = LANDMARK_BLOCKS.length;

function LandmarkBlockMesh({
  block,
  accent,
  frameRef,
  geometry,
  meshRef,
}: ArtifactProps & {
  block: LandmarkBlock;
  geometry: THREE.BufferGeometry;
  meshRef: (mesh: THREE.Mesh | null) => void;
}) {
  const localRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => createBlockUniforms(accent), [accent]);

  useFrame(() => {
    const frame = frameRef.current;
    const focus = frame.focus[STRUCTURE_INDEX] ?? 0;
    // Blocks extrude out of the plate as the Structure layer takes focus.
    const extrude = frame.explode * (0.22 + 0.78 * focus);
    const height = Math.max(block.height * extrude, 0.002);

    const mesh = localRef.current;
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
      ref={(mesh) => {
        localRef.current = mesh;
        meshRef(mesh);
      }}
      geometry={geometry}
      position={[block.x, 0, block.z]}
      renderOrder={artifactOrder(STRUCTURE_INDEX)}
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

/**
 * The translucent landmark blocks overlap on screen, so they are drawn back
 * to front relative to the live camera every frame (by block centre). <main>
 * is the slab the others stand on and always goes first.
 */
function LandmarkBlocks({
  accent,
  frameRef,
  geometry,
}: ArtifactProps & { geometry: THREE.BufferGeometry }) {
  const meshes = useRef<Array<THREE.Mesh | null>>([]);
  const order = useRef<number[]>(Array.from({ length: LANDMARK_COUNT }, (_, i) => i));
  const distances = useRef<number[]>(Array.from({ length: LANDMARK_COUNT }, () => 0));

  useFrame((state) => {
    const frame = frameRef.current;
    const camera = state.camera.position;
    const plateY = frame.layerY[STRUCTURE_INDEX] ?? 0;
    const focus = frame.focus[STRUCTURE_INDEX] ?? 0;
    const extrude = frame.explode * (0.22 + 0.78 * focus);
    const dist = distances.current;

    for (let i = 0; i < LANDMARK_COUNT; i++) {
      const block = LANDMARK_BLOCKS[i];
      if (!block) continue;
      const dx = block.x - camera.x;
      const dy = plateY + (block.base + block.height * 0.5) * extrude - camera.y;
      const dz = block.z - camera.z;
      dist[i] = dx * dx + dy * dy + dz * dz;
    }

    const sorted = order.current;
    sorted.sort((a, b) => {
      if (a === LANDMARK_FLOOR_INDEX) return -1;
      if (b === LANDMARK_FLOOR_INDEX) return 1;
      return (dist[b] ?? 0) - (dist[a] ?? 0);
    });
    sorted.forEach((blockIndex, rank) => {
      const mesh = meshes.current[blockIndex];
      if (mesh) mesh.renderOrder = artifactOrder(STRUCTURE_INDEX, rank);
    });
  });

  return (
    <>
      {LANDMARK_BLOCKS.map((block, index) => (
        <LandmarkBlockMesh
          key={`${block.x}:${block.z}`}
          block={block}
          accent={accent}
          frameRef={frameRef}
          geometry={geometry}
          meshRef={(mesh) => {
            meshes.current[index] = mesh;
          }}
        />
      ))}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 04 Extract — machined entity wafers bound by hairline vectors              */
/* -------------------------------------------------------------------------- */

function nodePosition(node: EntityNode): THREE.Vector3 {
  return new THREE.Vector3(node.x, node.lift, node.z);
}

const ENTITY_PATHS = ENTITY_LINKS.map(([from, to], i) => ({
  key: `${from.label}-${to.label}`,
  from: nodePosition(from),
  to: nodePosition(to),
  seed: i * 0.27,
}));

function EntityWafer({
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
  const uniforms = useMemo(() => createWaferUniforms(accent), [accent]);
  const phase = node.x * 3.1 + node.z * 1.7;
  const size = node.size * 1.35;

  useFrame(() => {
    const frame = frameRef.current;
    const focus = frame.focus[EXTRACT_INDEX] ?? 0;
    const mesh = meshRef.current;
    if (mesh) {
      mesh.rotation.y = frame.time * 0.35 + phase;
      mesh.position.y = Math.sin(frame.time * 1.1 + phase) * 0.014;
    }
    const material = materialRef.current;
    if (material) {
      const u = material.uniforms as unknown as WaferUniforms;
      u.uTime.value = frame.time;
      u.uActive.value = focus;
      u.uOpacity.value = frame.intro * frame.explode;
    }
    const glow = glowRef.current;
    if (glow) glow.opacity = frame.intro * frame.explode * (0.08 + 0.32 * focus);
  });

  return (
    <group position={[node.x, node.lift, node.z]}>
      <sprite scale={[size * 4.2, size * 4.2, 1]} renderOrder={artifactOrder(EXTRACT_INDEX, 1)}>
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
      <mesh
        ref={meshRef}
        geometry={geometry}
        scale={[size, size, size]}
        renderOrder={artifactOrder(EXTRACT_INDEX, 3)}
        frustumCulled={false}
      >
        <shaderMaterial
          ref={materialRef}
          uniforms={uniforms}
          vertexShader={WAFER_VERTEX}
          fragmentShader={WAFER_FRAGMENT}
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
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
      {ENTITY_PATHS.map((path) => (
        <Filament
          key={path.key}
          from={path.from}
          to={path.to}
          arc={0.2}
          seed={path.seed}
          accent={accent}
          layerIndex={EXTRACT_INDEX}
          frameRef={frameRef}
          renderOrder={artifactOrder(EXTRACT_INDEX, 2)}
        />
      ))}
      {ENTITY_NODES.map((node) => (
        <EntityWafer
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
/* 05 Deploy — the hosted MCP endpoint and the Generative-UI card it serves   */
/* -------------------------------------------------------------------------- */

const TOWARD_CAMERA = new THREE.Vector3(Math.sin(FINALE_AZIMUTH), 0, Math.cos(FINALE_AZIMUTH));
const OUTPUT_FORWARD = 1.4;
const PLAQUE_Y = 0.3;
const CARD_Y = PLAQUE_Y + OUTPUT_PLAQUE.height / 2 + 0.14 + OUTPUT_CARD.height / 2;
const PLAQUE_SCALE: [number, number, number] = [
  OUTPUT_PLAQUE.width / OUTPUT_CARD.width,
  OUTPUT_PLAQUE.height / OUTPUT_CARD.height,
  1,
];

type SurfaceOutputKind = "card" | "plaque";

/**
 * One finale panel on the beam axis, facing the act-05 camera: the endpoint
 * plaque just above the baseplate, the buyer card over it. The card is
 * painted with its own smoked-glass body here; the live story stage renders
 * it through the optical glass shader instead (story/productArtifacts.ts).
 */
function SurfaceOutput({
  kind,
  frameRef,
  geometry,
}: {
  kind: SurfaceOutputKind;
  frameRef: RefObject<StackFrame>;
  geometry: THREE.BufferGeometry;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.MeshBasicMaterial>(null);
  const texture = useMemo(() => (kind === "card" ? createHudTexture() : createPlaqueTexture()), [kind]);

  useEffect(() => {
    let cancelled = false;
    const fonts = resolveCanvasFonts();
    const paint = () => {
      if (cancelled) return;
      if (kind === "card") paintHud(texture, fonts, { backdrop: true });
      else paintPlaque(texture, fonts);
    };
    paint();
    Promise.all(finaleFontLoads(fonts).map((face) => document.fonts.load(face))).then(paint, () => undefined);
    return () => {
      cancelled = true;
      texture.dispose();
    };
  }, [texture, kind]);

  useFrame(() => {
    const frame = frameRef.current;
    const reveal = frame.outputs;
    const eased = 1 - Math.pow(1 - reveal, 3);
    const mesh = meshRef.current;
    if (mesh) {
      const rest = kind === "card" ? CARD_Y : PLAQUE_Y;
      const bob = kind === "card" ? Math.sin(frame.time * 0.9) * 0.02 * eased : 0;
      mesh.position.set(
        TOWARD_CAMERA.x * OUTPUT_FORWARD,
        -0.25 + (rest + 0.25) * eased + bob,
        TOWARD_CAMERA.z * OUTPUT_FORWARD,
      );
      mesh.rotation.set(-0.05, FINALE_AZIMUTH, 0);
      const grow = 0.9 + 0.1 * eased;
      const [sx, sy] = kind === "card" ? [1, 1] : PLAQUE_SCALE;
      mesh.scale.set(sx * grow, sy * grow, 1);
      mesh.visible = reveal > 0.001;
    }
    const material = materialRef.current;
    if (material) material.opacity = reveal * frame.intro;
  });

  return (
    <mesh ref={meshRef} geometry={geometry} renderOrder={RENDER_ORDER.outputs} frustumCulled={false} visible={false}>
      <meshBasicMaterial
        ref={materialRef}
        map={texture}
        transparent
        opacity={0}
        side={THREE.DoubleSide}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

function SurfaceOutputs({ frameRef, geometry }: { frameRef: RefObject<StackFrame>; geometry: THREE.BufferGeometry }) {
  return (
    <>
      <SurfaceOutput kind="plaque" frameRef={frameRef} geometry={geometry} />
      <SurfaceOutput kind="card" frameRef={frameRef} geometry={geometry} />
    </>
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
    case PERCEIVE_INDEX:
      return <PerceiveScanSheet accent={accent} frameRef={frameRef} geometry={geometries.sheet} />;
    case PARSE_INDEX:
      return <ParseNetwork accent={accent} frameRef={frameRef} geometry={geometries.block} />;
    case STRUCTURE_INDEX:
      return <LandmarkBlocks accent={accent} frameRef={frameRef} geometry={geometries.block} />;
    case EXTRACT_INDEX:
      return (
        <EntityGraph
          accent={accent}
          frameRef={frameRef}
          geometry={geometries.wafer}
          glowTexture={glowTexture}
        />
      );
    case DEPLOY_INDEX:
      return <SurfaceOutputs frameRef={frameRef} geometry={geometries.card} />;
    default:
      return null;
  }
}
