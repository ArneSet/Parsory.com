import * as THREE from "three";
import { resolveCanvasFonts } from "@/components/three/sensory/outputCardTexture";
import { createPillTexture, paintPill, pillAspect, type PillSpec } from "./artifactTextures";
import { actIndexFromProgress, KIT_DROP_START, KIT_VERIFY_START, STAGE_CUES, STORY_ACT_COUNT } from "./choreography";
import { AGENT_NODE_RADIUS, agentNodePosition, kitFloatY, stageLabelDefs, STATION_Y, type StationId } from "./stageLayout";

/*
 * Parsory's audit artifacts on the glass stack, one plate each (Movement I),
 * and the world-space callouts of the whole story:
 *   01 Perceive    browser wireframe and the optical scan bar on the top plate
 *   02 Protocols   six open-protocol ports on the plate (one answers) and their callouts
 *   03 Structure   the semantic landmark relief and its landmark callouts
 *   04 Extract     the Schema.org @graph: four entities hovering over the plate
 *   05 Diagnose    the 3-pillar verdict standing on the ember baseplate
 * Movement II's set pieces (kit array, hosted surface, optical pane) live in
 * deploymentStage.ts; their callouts are laid out here with all the others.
 *
 * Callouts belong to exactly one act and only show while it is the active
 * one: the outgoing act's callouts are gone before the next appear, like the
 * editorial overlay. They are world-sized, so they scale with their subject
 * on every viewport. A screen-space pass keeps the callouts of one act
 * apart, inside the canvas, and clear of the glass plate that hangs above
 * the one they describe.
 */

const MIST = "#E6E9F5";
const INDIGO = "#6A5CFF";
const AURORA = "#A855F7";
const EMBER = "#FF8A3D";
const GOLD = "#FFC871";
const MINT = "#34D399";
const ROSE = "#F43F5E";

/** Footprint of every glass plate (the scene extrudes it): half extents, corner cut and bevel. */
export const PLATE_SHAPE = {
  halfX: 2.62,
  halfZ: 1.62,
  cut: 0.23,
  depth: 0.085,
  bevelSize: 0.03,
  bevelThickness: 0.035,
} as const;

/** Top face of a plate above its layer origin (the scene's surface group). */
export const SURFACE_Y = 0.082;

/* ----------------------------- Plate layout ------------------------------ */

/**
 * Raised page cells on the Structure plate: [x, z, width, depth, height]. A
 * header and an article card along the far edge, the navigation column on
 * the left, the main column and a rail of cards on the right. The cells
 * that carry a landmark callout stay low, so the callout has room under the
 * plate above.
 */
export const SEMANTIC_CELLS = [
  [-0.95, -0.93, 2.35, 0.35, 0.18], [1.32, -0.93, 1.52, 0.35, 0.13],
  [-1.60, 0.18, 1.02, 1.44, 0.17], [-0.18, -0.19, 1.30, 0.68, 0.18],
  [-0.18, 0.68, 1.30, 0.50, 0.38], [1.36, -0.29, 1.14, 0.43, 0.42],
  [1.36, 0.32, 1.14, 0.38, 0.30], [1.36, 0.87, 1.14, 0.28, 0.16],
] as const;

const cellAt = (index: number) => SEMANTIC_CELLS[index] ?? SEMANTIC_CELLS[0];
/** Cells that carry a landmark callout. */
const NAV_CELL = 2;
const MAIN_CELL = 3;
const ARTICLE_CELL = 1;

/**
 * Six open-protocol ports in a diagonal row across the front of the
 * Protocols plate. The diagonal follows the act's orbit, so the callouts
 * keep their spacing on screen as the camera swings round; narrow layouts
 * hold the row closer to the front edge, where their taller pills have room.
 */
const PORT_COUNT = 6;
const PORT_FROM = [-2.15, 1.3] as const;
const PORT_TO = [2.15, 0.5] as const;
const PORT_TO_NARROW = [2.15, 0.95] as const;

export function protocolPort(index: number, isMobile: boolean): readonly [x: number, z: number] {
  const to = isMobile ? PORT_TO_NARROW : PORT_TO;
  const t = index / (PORT_COUNT - 1);
  return [PORT_FROM[0] + (to[0] - PORT_FROM[0]) * t, PORT_FROM[1] + (to[1] - PORT_FROM[1]) * t];
}

/**
 * The verified entities of the example @graph, hovering over the Extract
 * plate: where each one floats (plate-local x, z), and how high. They keep
 * clear of the beam at the plate's centre.
 */
export const ENTITIES = [
  { name: "Organization", at: [-1.42, -0.52], hover: 0.5, tint: AURORA },
  { name: "WebSite", at: [-0.52, 0.78], hover: 0.36, tint: AURORA },
  { name: "Product", at: [0.66, -0.42], hover: 0.6, tint: AURORA },
  { name: "Offer", at: [1.6, 0.58], hover: 0.42, tint: MINT },
] as const;
const ENTITY_LINKS = [[0, 1], [0, 2], [2, 3]] as const;
const GEM_SIZE = 0.085;

/**
 * The verdict of the example audit: three deterministic pillar scores and
 * the readability score they add up to, with the score the compiled surface
 * reaches. All on Parsory's own 0-100 scale.
 */
export const PILLARS = [
  { name: "Perception", score: 42 },
  { name: "Structure", score: 28 },
  { name: "Operability", score: 20 },
] as const;
export const DIAGNOSIS = { score: 34, potential: 96, tier: "Agent-Blind" } as const;

/** Height of a pillar at 100 points, its footprint, and where the row stands (camera-facing frame). */
const PILLAR_HEIGHT = 1.5;
const PILLAR_WIDTH = 0.44;
const PILLAR_FRONT = 0.5;
const pillarPitch = (isMobile: boolean) => (isMobile ? 1.5 : 1.3);
const pillarX = (index: number, isMobile: boolean) => (index - (PILLARS.length - 1) / 2) * pillarPitch(isMobile);

/** Turn of the verdict instrument: it faces the camera around the beam. */
export function facingYaw(camera: THREE.Camera): number {
  return Math.atan2(camera.position.x, camera.position.z);
}

/* ------------------------------- Line art -------------------------------- */

export type Point = readonly [x: number, z: number];

export function roundRect(cx: number, cz: number, hx: number, hz: number, r: number): Point[] {
  const points: Point[] = [];
  const corners: ReadonlyArray<readonly [number, number, number]> = [
    [cx + hx - r, cz + hz - r, 0],
    [cx - hx + r, cz + hz - r, Math.PI / 2],
    [cx - hx + r, cz - hz + r, Math.PI],
    [cx + hx - r, cz - hz + r, Math.PI * 1.5],
  ];
  for (const [ox, oz, start] of corners) {
    for (let step = 0; step <= 4; step++) {
      const angle = start + (step / 4) * (Math.PI / 2);
      points.push([ox + Math.cos(angle) * r, oz + Math.sin(angle) * r]);
    }
  }
  return points;
}

export function circle(cx: number, cz: number, r: number, steps = 28): Point[] {
  return Array.from({ length: steps }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2;
    return [cx + Math.cos(angle) * r, cz + Math.sin(angle) * r] as const;
  });
}

export interface VertexBuffers {
  position: number[];
  color: number[];
  hydrate: number[];
}

const scratchColor = new THREE.Color();

export function pushVertex(buffers: VertexBuffers, x: number, y: number, z: number, hex: string, hydrate = 0) {
  scratchColor.set(hex);
  buffers.position.push(x, y, z);
  buffers.color.push(scratchColor.r, scratchColor.g, scratchColor.b);
  buffers.hydrate.push(hydrate);
}

/** A path on a horizontal plane (plate-local x, z) at height `y`. */
export function pushPath(buffers: VertexBuffers, points: readonly Point[], hex: string, closed: boolean, y = 0.004) {
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) continue;
    pushVertex(buffers, a[0], y, a[1], hex);
    pushVertex(buffers, b[0], y, b[1], hex);
  }
}

function pushSegment(
  buffers: VertexBuffers,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  hex: string,
) {
  pushVertex(buffers, a[0], a[1], a[2], hex);
  pushVertex(buffers, b[0], b[1], b[2], hex);
}

function pushTriangle(buffers: VertexBuffers, a: Point, b: Point, c: Point, hex: string, hydrate: number, y = 0.003) {
  for (const [x, z] of [a, b, c]) pushVertex(buffers, x, y, z, hex, hydrate);
}

function pushDisc(buffers: VertexBuffers, cx: number, cz: number, r: number, hex: string, hydrate: number, y = 0.003) {
  const rim = circle(cx, cz, r, 20);
  rim.forEach((point, i) => pushTriangle(buffers, [cx, cz], point, rim[(i + 1) % rim.length] ?? point, hex, hydrate, y));
}

/** A rounded bar from x0 to x1 (text line, button). */
function pushBar(buffers: VertexBuffers, x0: number, x1: number, z: number, thickness: number, hex: string, hydrate: number) {
  const h = thickness / 2;
  pushTriangle(buffers, [x0, z - h], [x1, z - h], [x1, z + h], hex, hydrate);
  pushTriangle(buffers, [x0, z - h], [x1, z + h], [x0, z + h], hex, hydrate);
  pushDisc(buffers, x0, z, h, hex, hydrate);
  pushDisc(buffers, x1, z, h, hex, hydrate);
}

export function geometryFrom(buffers: VertexBuffers, withHydrate = false): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(buffers.position, 3));
  geometry.setAttribute(withHydrate ? "aColor" : "color", new THREE.Float32BufferAttribute(buffers.color, 3));
  if (withHydrate) geometry.setAttribute("aHydrate", new THREE.Float32BufferAttribute(buffers.hydrate, 1));
  return geometry;
}

export const emptyBuffers = (): VertexBuffers => ({ position: [], color: [], hydrate: [] });

/** Additive hairlines with per-vertex colour: the scene's line-art material. */
export function hairlineMaterial(opacity = 0): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity,
  });
}

/* ------------------------- 01 Perceive: the page ------------------------- */

/*
 * The stylized page, lying flat with its top edge away from the camera (-z):
 * window chrome with three dots and an address bar, a hero with an image
 * (ridge + sun), a side column with a call to action, and copy. The same
 * drawing stands upright as the human storefront in act 07.
 */
export function createPageBuffers(): { lines: VertexBuffers; fills: VertexBuffers } {
  const lines = emptyBuffers();
  pushPath(lines, roundRect(0, 0, 2.22, 1.3, 0.12), MIST, true);
  pushPath(lines, [[-2.22, -0.96], [2.22, -0.96]], MIST, false);
  pushPath(lines, roundRect(0.32, -1.13, 1.0, 0.075, 0.075), MIST, true);
  pushPath(lines, roundRect(-0.56, -0.33, 1.42, 0.45, 0.07), INDIGO, true);
  pushPath(lines, [[-1.92, 0.06], [-1.4, -0.2], [-1.08, -0.06], [-0.56, -0.5], [-0.05, 0.02], [0.3, -0.16], [0.8, 0.06]], AURORA, false);
  pushPath(lines, circle(0.36, -0.56, 0.1), GOLD, true);
  pushPath(lines, roundRect(1.53, -0.33, 0.45, 0.45, 0.06), INDIGO, true);

  const fills = emptyBuffers();
  pushDisc(fills, -1.98, -1.13, 0.065, EMBER, 0);
  pushDisc(fills, -1.8, -1.13, 0.065, GOLD, 0);
  pushDisc(fills, -1.62, -1.13, 0.065, MINT, 0);
  pushBar(fills, 1.28, 1.78, -0.02, 0.12, INDIGO, 0);
  pushBar(fills, 1.24, 1.84, -0.62, 0.05, MIST, 1);
  pushBar(fills, 1.24, 1.68, -0.47, 0.05, MIST, 1);
  pushBar(fills, -1.96, 1.6, 0.42, 0.07, MIST, 1);
  pushBar(fills, -1.96, 1.08, 0.64, 0.07, MIST, 1);
  pushBar(fills, -1.96, 0.34, 0.86, 0.07, MIST, 1);
  return { lines, fills };
}

function createPageWireframe() {
  const { lines, fills } = createPageBuffers();
  const lineMaterial = hairlineMaterial();
  const fillMaterial = new THREE.ShaderMaterial({
    vertexShader: FILL_VERTEX,
    fragmentShader: FILL_FRAGMENT,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uSweep: { value: -3 },
      uHydrate: { value: 0 },
      uOpacity: { value: 0 },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
  });

  const surface = new THREE.Group();
  surface.add(new THREE.LineSegments(geometryFrom(lines), lineMaterial), new THREE.Mesh(geometryFrom(fills, true), fillMaterial));

  // The optical scan bar: a light curtain across the full page width, standing
  // on the plate and reading the page top to bottom (toward the camera).
  const barGeometry = new THREE.PlaneGeometry(4.6, 0.5);
  barGeometry.translate(0, 0.25, 0);
  const barMaterial = new THREE.ShaderMaterial({
    vertexShader: BAR_VERTEX,
    fragmentShader: BAR_FRAGMENT,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uColor: { value: new THREE.Color(INDIGO).lerp(new THREE.Color(MIST), 0.45) },
      uIntensity: { value: 0 },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
  });
  const scanBar = new THREE.Mesh(barGeometry, barMaterial);
  scanBar.position.y = SURFACE_Y;

  return { surface, scanBar, lineMaterial, fillMaterial, barMaterial };
}

const FILL_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aHydrate;
  varying vec3 vColor;
  varying float vHydrate, vZ;
  #include <fog_pars_vertex>
  void main() {
    vColor = aColor;
    vHydrate = aHydrate;
    vZ = position.z;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FILL_FRAGMENT = /* glsl */ `
  uniform float uSweep, uHydrate, uOpacity;
  varying vec3 vColor;
  varying float vHydrate, vZ;
  #include <fog_pars_fragment>
  void main() {
    // Below the scan bar a crawler without JavaScript keeps ~17% of the copy;
    // the part it has already read is hydrated.
    float hydrated = 1.0 - smoothstep(-0.04, 0.04, vZ - uSweep);
    float visible = mix(1.0, mix(0.17, 1.0, hydrated), vHydrate * uHydrate);
    gl_FragColor = vec4(vColor * visible, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const BAR_VERTEX = /* glsl */ `
  varying vec2 vUv;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const BAR_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  void main() {
    float rise = pow(1.0 - vUv.y, 2.6);
    float foot = exp(-vUv.y * 38.0);
    float edges = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
    gl_FragColor = vec4(uColor * (0.5 * rise + 0.9 * foot) * edges * uIntensity, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/* ---------------------- 02 Protocols: the port row ----------------------- */

/**
 * Six footprints where a protocol could answer: a dot and a ring each. One
 * is Signal Mint (the protocol the example domain already serves), five wait
 * in ember. Stands on the plate itself, not on the relief-scaled surface.
 */
function createProtocolPorts(isMobile: boolean) {
  const answering = answeringPort(isMobile);
  const dots = emptyBuffers();
  const rings = emptyBuffers();
  for (let index = 0; index < PORT_COUNT; index++) {
    const [x, z] = protocolPort(index, isMobile);
    const tint = index === answering ? MINT : EMBER;
    pushDisc(dots, x, z, 0.042, tint, 0, 0);
    pushPath(rings, circle(x, z, 0.11, 32), tint, true, 0);
  }
  const dotMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0,
  });
  const ringMaterial = hairlineMaterial();
  const group = new THREE.Group();
  group.position.y = SURFACE_Y + 0.006;
  group.add(new THREE.Mesh(geometryFrom(dots), dotMaterial), new THREE.LineSegments(geometryFrom(rings), ringMaterial));
  return { group, dotMaterial, ringMaterial };
}

/* ---------------------- 04 Extract: the entity graph --------------------- */

/**
 * Four octahedra hovering over the Extract plate, joined by the @graph's
 * edges; each stands over its own footprint on a hairline stem. Lives on the
 * plate's relief-scaled surface, so the constellation lifts off the glass as
 * the act comes into focus.
 */
function createEntityGraph() {
  const lines = emptyBuffers();
  ENTITIES.forEach(({ at: [x, z], hover, tint }) => {
    pushPath(lines, circle(x, z, 0.13, 30), tint, true, 0.004);
    pushPath(lines, circle(x, z, 0.035, 12), tint, true, 0.004);
    pushSegment(lines, [x, 0.004, z], [x, hover - GEM_SIZE * 1.1, z], tint);
  });
  for (const [from, to] of ENTITY_LINKS) {
    const a = ENTITIES[from];
    const b = ENTITIES[to];
    pushSegment(lines, [a.at[0], a.hover, a.at[1]], [b.at[0], b.hover, b.at[1]], b.tint === MINT ? MINT : AURORA);
  }
  const lineMaterial = hairlineMaterial();
  const gemMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
  const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), gemMaterial, ENTITIES.length);
  const marker = new THREE.Object3D();
  const tint = new THREE.Color();
  ENTITIES.forEach((entity, index) => gems.setColorAt(index, tint.set(entity.tint)));
  // The gems turn slowly in place; their stems and edges stay put.
  const turn = (time: number) => {
    ENTITIES.forEach(({ at: [x, z], hover }, index) => {
      marker.position.set(x, hover, z);
      marker.rotation.set(0, time * 0.45 + index * 1.3, 0);
      marker.scale.setScalar(GEM_SIZE);
      marker.updateMatrix();
      gems.setMatrixAt(index, marker.matrix);
    });
    gems.instanceMatrix.needsUpdate = true;
  };
  turn(0);
  const group = new THREE.Group();
  group.add(new THREE.LineSegments(geometryFrom(lines), lineMaterial), gems);
  return { group, gemMaterial, lineMaterial, turn };
}

/* ---------------------- 05 Diagnose: the 3-pillar verdict ----------------- */

/**
 * The verdict instrument on the baseplate: three columns, one per pillar,
 * each a ghost outline of the full 100 points with a level that fills to the
 * pillar's score, over a score rail with Parsory's tier marks. What stays
 * empty is the blind spot. The whole instrument faces the camera around the
 * beam and stands on the plate's relief-scaled surface, so it rises with the
 * act and sinks back when the stack folds.
 */
function createDiagnosis(isMobile: boolean) {
  const group = new THREE.Group();
  const half = PILLAR_WIDTH / 2;
  const ghost = emptyBuffers();
  const corners: ReadonlyArray<readonly [number, number]> = [[-half, -half], [half, -half], [half, half], [-half, half]];

  PILLARS.forEach((_, index) => {
    const x = pillarX(index, isMobile);
    corners.forEach(([cx, cz], corner) => {
      const [nx, nz] = corners[(corner + 1) % corners.length] ?? [cx, cz];
      pushSegment(ghost, [x + cx, 0.004, PILLAR_FRONT + cz], [x + cx, PILLAR_HEIGHT, PILLAR_FRONT + cz], EMBER);
      pushSegment(ghost, [x + cx, PILLAR_HEIGHT, PILLAR_FRONT + cz], [x + nx, PILLAR_HEIGHT, PILLAR_FRONT + nz], EMBER);
      pushSegment(ghost, [x + cx, 0.004, PILLAR_FRONT + cz], [x + nx, 0.004, PILLAR_FRONT + nz], EMBER);
    });
    // Quarter marks up the front-left edge.
    for (let quarter = 1; quarter < 4; quarter++) {
      const y = (PILLAR_HEIGHT * quarter) / 4;
      pushSegment(ghost, [x - half, y, PILLAR_FRONT + half], [x - half + 0.09, y, PILLAR_FRONT + half], EMBER);
    }
  });

  // Score rail on the plate, in front of the columns: 0 to 100, tier marks at 45, 65 and 85.
  const railHalf = pillarX(PILLARS.length - 1, isMobile) + half;
  const railZ = PILLAR_FRONT + half + 0.34;
  const along = (score: number) => -railHalf + (2 * railHalf * score) / 100;
  pushSegment(ghost, [-railHalf, 0.004, railZ], [railHalf, 0.004, railZ], EMBER);
  for (const mark of [0, 45, 65, 85, 100]) {
    pushSegment(ghost, [along(mark), 0.004, railZ - 0.05], [along(mark), 0.004, railZ + 0.05], EMBER);
  }
  const marks = emptyBuffers();
  pushSegment(marks, [-railHalf, 0.006, railZ], [along(DIAGNOSIS.score), 0.006, railZ], ROSE);
  pushSegment(marks, [along(DIAGNOSIS.score), 0.006, railZ - 0.1], [along(DIAGNOSIS.score), 0.006, railZ + 0.1], ROSE);
  pushSegment(marks, [along(DIAGNOSIS.potential), 0.006, railZ - 0.1], [along(DIAGNOSIS.potential), 0.006, railZ + 0.1], MINT);

  const ghostMaterial = hairlineMaterial();
  const markMaterial = hairlineMaterial();
  group.add(new THREE.LineSegments(geometryFrom(ghost), ghostMaterial), new THREE.LineSegments(geometryFrom(marks), markMaterial));

  // The measured level of each pillar: a glowing volume and the bright square that tops it.
  const box = new THREE.BoxGeometry(PILLAR_WIDTH, 1, PILLAR_WIDTH).translate(0, 0.5, 0);
  const levelMaterial = new THREE.MeshBasicMaterial({
    color: ROSE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, opacity: 0,
  });
  const cap = emptyBuffers();
  corners.forEach(([cx, cz], corner) => {
    const [nx, nz] = corners[(corner + 1) % corners.length] ?? [cx, cz];
    pushSegment(cap, [cx, 0, cz], [nx, 0, nz], MIST);
  });
  const capGeometry = geometryFrom(cap);
  const capMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(ROSE).lerp(new THREE.Color(MIST), 0.45),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0,
  });
  const levels = PILLARS.map((_, index) => {
    const volume = new THREE.Mesh(box, levelMaterial);
    const top = new THREE.LineSegments(capGeometry, capMaterial);
    volume.position.set(pillarX(index, isMobile), 0.004, PILLAR_FRONT);
    top.position.set(pillarX(index, isMobile), 0.004, PILLAR_FRONT);
    group.add(volume, top);
    return { volume, top };
  });

  /** `reveal` 0..1 runs the count-up: the columns fill left to right. */
  const setLevels = (reveal: number) => {
    levels.forEach(({ volume, top }, index) => {
      const t = THREE.MathUtils.clamp(reveal * 1.5 - index * 0.25, 0, 1);
      const level = ((PILLARS[index]?.score ?? 0) / 100) * PILLAR_HEIGHT * (1 - Math.pow(1 - t, 3));
      volume.scale.y = Math.max(level, 1e-3);
      top.position.y = 0.004 + level;
    });
  };
  setLevels(0);
  return { group, ghostMaterial, markMaterial, levelMaterial, capMaterial, setLevels };
}

/* ------------------------------- Callouts -------------------------------- */

export interface LabelDef {
  /** Act (0-7) the callout belongs to. */
  act: number;
  /** Plate the anchor sits on (0 = top), or -1 for a callout on the open stage. */
  layer: number;
  /** Station the anchor is measured from, for callouts on the open stage. */
  station?: StationId;
  spec: PillSpec;
  /** Plate-local (or station-local) anchor; y follows the plate relief when `relief` is set. */
  anchor: readonly [x: number, y: number, z: number];
  relief: boolean;
  /** Gap between anchor and callout in world units. Pins grow it as they rise. */
  lift: number;
  rise: boolean;
  /**
   * The act is read through the gap under the plate above: keep the pill
   * below that plate's screen silhouette instead of drawing it across the
   * glass.
   */
  ceiling: boolean;
  /** Hangs below its anchor instead of standing over it. */
  below?: boolean;
  /** The anchor turns with the verdict instrument, which faces the camera around the beam. */
  facing?: boolean;
  /** Rides the kit array's float. */
  floats?: boolean;
  /** Follows this agent's receiver node. */
  agent?: number;
}

const cross = { kind: "cross", color: ROSE } as const;
const check = { kind: "check" } as const;

/** World height of a callout pill. Narrow and touch layouts get larger ones. */
const labelHeightFor = (isMobile: boolean) => (isMobile ? 0.3 : 0.21);

/**
 * Callouts per layout. Narrow and touch layouts carry fewer of them: the
 * pills are larger against their subject there, and a second row would have
 * to sit across the glass above.
 */
export function labelDefs(isMobile: boolean): LabelDef[] {
  const port = (index: number, spec: PillSpec): LabelDef => {
    const [x, z] = protocolPort(index, isMobile);
    return { act: 1, layer: 1, anchor: [x, 0, z], relief: false, lift: 0.07, rise: true, ceiling: true, spec };
  };
  const onCell = (cell: number, spec: PillSpec): LabelDef => {
    const [x, z, , , height] = cellAt(cell);
    return { act: 2, layer: 2, anchor: [x, height, z], relief: true, lift: 0.07, rise: false, ceiling: true, spec };
  };
  const entity = (index: number, spec: PillSpec): LabelDef => {
    const { at, hover } = ENTITIES[index] ?? ENTITIES[0];
    return { act: 3, layer: 3, anchor: [at[0], hover + GEM_SIZE, at[1]], relief: true, lift: 0.06, rise: false, ceiling: false, spec };
  };
  const onInstrument = { act: 4, layer: 4, relief: true, rise: false, ceiling: true, facing: true } as const;
  const pillar = (index: number, withScore: boolean): LabelDef => {
    const { name, score } = PILLARS[index] ?? PILLARS[0];
    const spec: PillSpec = withScore
      ? { text: name, accent: EMBER, suffix: { kind: "text", text: String(score), color: ROSE } }
      : { text: name, accent: EMBER };
    return { ...onInstrument, anchor: [pillarX(index, isMobile), PILLAR_HEIGHT, PILLAR_FRONT], lift: 0.08, spec };
  };
  // The verdict stands over the row of pillar callouts, on the beam's side of the instrument.
  const verdict: LabelDef = {
    ...onInstrument,
    anchor: [0, PILLAR_HEIGHT, PILLAR_FRONT],
    lift: 0.08 + labelHeightFor(isMobile) + 0.14,
    spec: { text: `${DIAGNOSIS.score}/100`, accent: ROSE, suffix: { kind: "text", text: DIAGNOSIS.tier, color: ROSE } },
  };

  const robots: PillSpec = { text: "robots.txt", accent: MINT, suffix: check };
  const serverCard: PillSpec = { text: "MCP Server Card", accent: EMBER, suffix: { kind: "text", text: "404", color: ROSE } };
  const main: PillSpec = { text: "<main>", accent: AURORA };
  const article: PillSpec = { text: "<article>", accent: AURORA };
  const product: PillSpec = { text: "Product", accent: AURORA };
  const offer: PillSpec = { text: "Offer €18.00", accent: MINT, suffix: check };

  if (isMobile) {
    // The pills are too tall here to stand over the relief and still clear
    // the plate above: the two landmark callouts caption the layer from its
    // front edge instead.
    const caption = (x: number, z: number, spec: PillSpec): LabelDef => ({
      act: 2, layer: 2, anchor: [x, 0, z], relief: false, lift: 0.06, rise: false, ceiling: true, spec,
    });
    return [
      port(0, robots),
      port(4, serverCard),
      caption(-1.5, 1.25, main),
      caption(1.5, 0.8, article),
      entity(2, product),
      entity(3, offer),
      pillar(0, false),
      pillar(1, false),
      pillar(2, false),
      verdict,
      ...stageLabelDefs(true),
    ];
  }
  return [
    port(0, { text: "Content-Signal", accent: EMBER, suffix: cross }),
    port(2, robots),
    port(5, serverCard),
    onCell(NAV_CELL, { text: "<nav>", accent: AURORA }),
    onCell(MAIN_CELL, main),
    onCell(ARTICLE_CELL, article),
    entity(0, { text: "Organization", accent: AURORA }),
    entity(1, { text: "WebSite", accent: AURORA }),
    entity(2, product),
    entity(3, offer),
    pillar(0, true),
    pillar(1, true),
    pillar(2, true),
    verdict,
    ...stageLabelDefs(false),
  ];
}

/** Port that answers in the example scan (the one under the robots.txt callout). */
export function answeringPort(isMobile: boolean): number {
  return isMobile ? 0 : 2;
}

/** A label's footprint on screen, in CSS px (origin at the canvas centre, y up). */
export interface ScreenRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  pixelsPerUnit: number;
  /** Outputs: final centre y, and the correction in world units along camera up / right. */
  placedY: number;
  targetUp: number;
  targetRight: number;
}

/** One callout's placement for the current camera. Pure data: no GPU objects. */
export interface LabelLayout extends ScreenRect {
  def: LabelDef;
  /** Layout the callout was made for (agent nodes rest elsewhere on narrow screens). */
  isMobile: boolean;
  /** World size of the pill. */
  width: number;
  height: number;
  anchor: THREE.Vector3;
  center: THREE.Vector3;
  /** Screen y of the anchor: the pill never sinks below its own footprint. */
  anchorSy: number;
  /** Largest upward correction (world units) that keeps the pill under the plate above. */
  maxUp: number;
  /** False while no position is both under the plate above and clear of its neighbours. */
  clear: boolean;
}

export function createLabelLayouts(isMobile: boolean): LabelLayout[] {
  const labelHeight = labelHeightFor(isMobile);
  return labelDefs(isMobile).map((def) => ({
    def,
    isMobile,
    width: labelHeight * pillAspect(def.spec),
    height: labelHeight,
    anchor: new THREE.Vector3(),
    center: new THREE.Vector3(),
    anchorSy: 0, maxUp: Infinity, clear: true,
    sx: 0, sy: 0, sw: 0, sh: 0, placedY: 0, targetUp: 0, targetRight: 0, pixelsPerUnit: 1,
  }));
}

const GAP_PX = 6;
const EDGE_PX = 10;
const byScreenY = (a: ScreenRect, b: ScreenRect) => a.sy - b.sy;

/**
 * Bottom-up placement: a label only ever moves up, clear of the labels already
 * placed below it, and back inside the canvas edges if it would leave them.
 * Sorts `labels` in place.
 */
export function resolveOverlaps(labels: ScreenRect[], halfWidth: number) {
  labels.sort(byScreenY);
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i];
    if (!label) continue;
    let y = label.sy;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (let j = 0; j < i; j++) {
        const other = labels[j];
        if (!other) continue;
        const clearX = (label.sw + other.sw) / 2 + GAP_PX;
        const clearY = (label.sh + other.sh) / 2 + GAP_PX;
        if (Math.abs(label.sx - other.sx) < clearX && Math.abs(y - other.placedY) < clearY) {
          y = other.placedY + clearY;
          moved = true;
        }
      }
      if (!moved) break;
    }
    label.placedY = y;
    label.targetUp = (y - label.sy) / label.pixelsPerUnit;
    const overRight = label.sx + label.sw / 2 - (halfWidth - EDGE_PX);
    const overLeft = -halfWidth + EDGE_PX - (label.sx - label.sw / 2);
    label.targetRight = overRight > 0 ? -overRight / label.pixelsPerUnit : overLeft > 0 ? overLeft / label.pixelsPerUnit : 0;
  }
}

/* --------------------- Clearance under the plate above -------------------- */

export type ScreenPoint = readonly [x: number, y: number];

/** Space kept between a callout and the glass above it, in CSS px. */
export const CEILING_GAP_PX = 8;
/** Shortest stem a callout may keep before it gives up its place, in CSS px. */
const MIN_STEM_PX = 2;

/** The plate's sixteen silhouette corners, plate-local (bevel included). */
const SLAB_CORNERS: ReadonlyArray<readonly [number, number, number]> = (() => {
  const { halfX, halfZ, cut, depth, bevelSize, bevelThickness } = PLATE_SHAPE;
  const x = halfX + bevelSize;
  const z = halfZ + bevelSize;
  const y = depth / 2 + bevelThickness;
  const outline: ReadonlyArray<readonly [number, number]> = [
    [-x + cut, -z], [x - cut, -z], [x, -z + cut], [x, z - cut], [x - cut, z], [-x + cut, z], [-x, z - cut], [-x, -z + cut],
  ];
  return outline.flatMap(([px, pz]) => [[px, y, pz], [px, -y, pz]] as const);
})();

/**
 * Lower boundary of a point set's convex hull, left to right (y up): the
 * underside of a plate's silhouette on screen.
 */
export function lowerChain(points: readonly ScreenPoint[]): ScreenPoint[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const chain: ScreenPoint[] = [];
  for (const point of sorted) {
    while (chain.length >= 2) {
      const a = chain[chain.length - 2];
      const b = chain[chain.length - 1];
      if (!a || !b) break;
      // Keep only left turns: a right turn (or a straight run) means b is not on the underside.
      if ((b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]) > 0) break;
      chain.pop();
    }
    chain.push(point);
  }
  // A vertical right-hand edge is not part of the underside: keep its lower end only.
  while (chain.length >= 2 && chain[chain.length - 1]?.[0] === chain[chain.length - 2]?.[0]) chain.pop();
  return chain;
}

function chainAt(chain: readonly ScreenPoint[], x: number): number {
  for (let i = 1; i < chain.length; i++) {
    const a = chain[i - 1];
    const b = chain[i];
    if (!a || !b || x > b[0]) continue;
    const span = b[0] - a[0];
    return span < 1e-6 ? Math.min(a[1], b[1]) : a[1] + ((b[1] - a[1]) * (x - a[0])) / span;
  }
  return chain[chain.length - 1]?.[1] ?? Infinity;
}

/**
 * Lowest y the chain reaches between x0 and x1. Infinity where the span lies
 * beside the silhouette: nothing hangs over it there.
 */
export function floorOver(chain: readonly ScreenPoint[], x0: number, x1: number): number {
  const first = chain[0];
  const last = chain[chain.length - 1];
  if (!first || !last || x1 < first[0] || x0 > last[0]) return Infinity;
  const from = Math.max(x0, first[0]);
  const to = Math.min(x1, last[0]);
  let floor = Math.min(chainAt(chain, from), chainAt(chain, to));
  for (const [x, y] of chain) if (x > from && x < to) floor = Math.min(floor, y);
  return floor;
}

export interface LabelFrame {
  camera: THREE.PerspectiveCamera;
  /** World y of each glass plate (0 = top). */
  layerY: readonly number[];
  /** Vertical relief scale of each plate's surface artifacts. */
  relief: readonly number[];
  /** Scene time in seconds: callouts on the open stage follow floating artifacts. */
  time: number;
  /** Canvas size in CSS px. */
  width: number;
  height: number;
}

const projected = new THREE.Vector3();
const agentScratch: [number, number, number] = [0, 0, 0];

/** Screen outline of plate `layer`, as CSS px around the canvas centre. */
export function plateSilhouette(layer: number, frame: LabelFrame): ScreenPoint[] {
  const y = frame.layerY[layer] ?? 0;
  return SLAB_CORNERS.map(([px, py, pz]) => {
    projected.set(px, y + py, pz).project(frame.camera);
    return [(projected.x * frame.width) / 2, (projected.y * frame.height) / 2] as const;
  });
}

/** World position of a callout's anchor: on its plate, or at its station on the open stage. */
function placeAnchor(label: LabelLayout, frame: LabelFrame): void {
  const { def } = label;
  const [x, y, z] = def.anchor;
  if (def.station) {
    const origin = STATION_Y[def.station];
    if (def.agent !== undefined) {
      const [nx, ny, nz] = agentNodePosition(def.agent, frame.time, label.isMobile, agentScratch);
      label.anchor.set(nx, origin + ny + AGENT_NODE_RADIUS, nz);
    } else {
      label.anchor.set(x, origin + y + (def.floats ? kitFloatY(frame.time) : 0), z);
    }
    return;
  }
  const plateY = (frame.layerY[def.layer] ?? 0) + SURFACE_Y;
  const height = y * (def.relief ? (frame.relief[def.layer] ?? 1) : 1);
  if (def.facing) {
    const yaw = facingYaw(frame.camera);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    label.anchor.set(x * cos + z * sin, plateY + height, z * cos - x * sin);
  } else {
    label.anchor.set(x, plateY + height, z);
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Places one act's callouts for the current camera: projects them, separates
 * them from each other and the canvas edges, then holds every `ceiling`
 * callout under the plate above. Expects `camera.matrixWorldInverse` to be
 * current. Sorts `group` in place.
 */
export function layoutActLabels(group: LabelLayout[], frame: LabelFrame, reveal: number): void {
  if (!group.length) return;
  const { camera, width, height } = frame;
  const focal = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const eased = smooth(reveal);

  for (const label of group) {
    const { def } = label;
    placeAnchor(label, frame);
    const lift = def.rise ? def.lift * easeOut(reveal) : def.lift * (0.75 + 0.25 * eased);
    label.center.copy(label.anchor);
    label.center.y += (def.below ? -1 : 1) * (lift + label.height / 2);

    projected.copy(label.center).applyMatrix4(camera.matrixWorldInverse);
    label.pixelsPerUnit = focal / Math.max(-projected.z, 0.05);
    projected.copy(label.center).project(camera);
    label.sx = (projected.x * width) / 2;
    label.sy = (projected.y * height) / 2;
    label.sw = label.width * label.pixelsPerUnit;
    label.sh = label.height * label.pixelsPerUnit;
    projected.copy(label.anchor).project(camera);
    label.anchorSy = (projected.y * height) / 2;
  }
  resolveOverlaps(group, width / 2);

  let chain: ScreenPoint[] = [];
  let chainLayer = -1;
  for (let i = 0; i < group.length; i++) {
    const label = group[i];
    if (!label) continue;
    label.maxUp = Infinity;
    label.clear = true;
    if (!label.def.ceiling || label.def.layer < 1) continue;
    const above = label.def.layer - 1;
    if (above !== chainLayer) {
      chain = lowerChain(plateSilhouette(above, frame));
      chainLayer = above;
    }
    const cx = label.sx + label.targetRight * label.pixelsPerUnit;
    const reach = label.sw / 2 + CEILING_GAP_PX;
    const highest = floorOver(chain, cx - reach, cx + reach) - CEILING_GAP_PX - label.sh / 2;
    label.maxUp = (highest - label.sy) / label.pixelsPerUnit;
    if (label.placedY > highest) {
      label.placedY = highest;
      label.targetUp = label.maxUp;
    }
    // Pressed down into its own footprint, or into a neighbour it was lifted
    // over: no clear place this frame, so the callout steps back entirely.
    label.clear = label.placedY - label.sh / 2 >= label.anchorSy + MIN_STEM_PX;
    for (let j = 0; j < i && label.clear; j++) {
      const other = group[j];
      if (!other || !other.clear) continue;
      const otherX = other.sx + other.targetRight * other.pixelsPerUnit;
      if (Math.abs(cx - otherX) < (label.sw + other.sw) / 2 && Math.abs(label.placedY - other.placedY) < (label.sh + other.sh) / 2) {
        label.clear = false;
      }
    }
  }
}

/* ---------------------------- Act visibility ---------------------------- */

const EXIT_SECONDS = 0.16;
const ENTER_SECONDS = 0.45;
/** Seconds the verdict takes to count up. */
const VERDICT_SECONDS = 1.1;

/**
 * Strictly sequential: the active act fades in only once every other act is
 * gone, so at most one act's callouts are ever visible. Pass -1 while no
 * act's callouts should show.
 */
export function stepVisibility(visibility: number[], act: number, delta: number) {
  let othersClear = true;
  for (let i = 0; i < visibility.length; i++) {
    if (i === act) continue;
    const next = Math.max(0, (visibility[i] ?? 0) - delta / EXIT_SECONDS);
    visibility[i] = next;
    if (next > 0) othersClear = false;
  }
  if (othersClear && act >= 0 && act < visibility.length) {
    visibility[act] = Math.min(1, (visibility[act] ?? 0) + delta / ENTER_SECONDS);
  }
}

/**
 * Act whose callouts may show at `progress`, or -1 between set pieces. On
 * the plates that is simply the act in focus (until the stack starts to fold
 * for the break); on the open stage the callouts wait for their set piece:
 * the kit once it has materialised, the agents once the surface is live.
 */
export function calloutActFromProgress(progress: number): number {
  const act = actIndexFromProgress(progress);
  if (act === 4) return progress < 0.6 ? act : -1;
  if (act === 5) return progress >= KIT_VERIFY_START && progress < KIT_DROP_START ? act : -1;
  if (act === 6) return progress >= STAGE_CUES.ignite[0] ? act : -1;
  return act;
}

/** Seconds an act's callouts wait for the performance they annotate (pillars rising, files printing, filaments landing). */
const CALLOUT_DELAY: Readonly<Record<number, number>> = { 4: 0.3, 5: 0.2, 6: 1.0 };

/* ------------------------------ The module ------------------------------ */

export interface ArtifactFrame {
  progress: number;
  time: number;
  delta: number;
  /** World y of each glass plate (0 = top). */
  layerY: readonly number[];
  /** Focus energy per plate, 0..1. */
  energy: readonly number[];
  /** Vertical relief scale of each plate's surface artifacts. */
  relief: readonly number[];
  /** 0..1 while the stack folds back into its slab. */
  collapse: number;
  camera: THREE.PerspectiveCamera;
  /** Canvas size in CSS px. */
  width: number;
  height: number;
}

interface LabelView {
  layout: LabelLayout;
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  /** Smoothed corrections actually applied (they ease toward the targets). */
  up: number;
  right: number;
  /** 0..1: eases out while the callout has no clear place. */
  presence: number;
  /** Fixed index in its act's stem buffer (the layout list itself gets re-sorted). */
  slot: number;
}

export function createProductArtifacts(isMobile: boolean) {
  const overlay = new THREE.Group();
  const page = createPageWireframe();
  const ports = createProtocolPorts(isMobile);
  const entities = createEntityGraph();
  const diagnosis = createDiagnosis(isMobile);
  const textures: THREE.CanvasTexture[] = [];

  /* Callouts: one sprite each, stems per act in one dynamic line buffer. */
  const layouts = createLabelLayouts(isMobile);
  const views: LabelView[] = layouts.map((layout) => {
    const texture = createPillTexture(layout.def.spec, isMobile);
    textures.push(texture);
    const material = new THREE.SpriteMaterial({
      map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, opacity: 0,
    });
    const sprite = new THREE.Sprite(material);
    sprite.renderOrder = 32;
    sprite.visible = false;
    overlay.add(sprite);
    return { layout, sprite, material, texture, up: 0, right: 0, presence: 1, slot: 0 };
  });
  const layoutGroups = Array.from({ length: STORY_ACT_COUNT }, (_, act) => layouts.filter((layout) => layout.def.act === act));
  const viewGroups = Array.from({ length: STORY_ACT_COUNT }, (_, act) => views.filter((view) => view.layout.def.act === act));
  for (const group of viewGroups) group.forEach((view, slot) => (view.slot = slot));
  const stems = viewGroups.map((group) => {
    if (!group.length) return null;
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(group.length * 6), 3);
    positions.setUsage(THREE.DynamicDrawUsage);
    const colors: number[] = [];
    for (const view of group) {
      scratchColor.set(view.layout.def.spec.accent);
      colors.push(scratchColor.r, scratchColor.g, scratchColor.b, scratchColor.r, scratchColor.g, scratchColor.b);
    }
    geometry.setAttribute("position", positions);
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const material = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, fog: false, opacity: 0,
    });
    const lines = new THREE.LineSegments(geometry, material);
    lines.renderOrder = 30;
    lines.frustumCulled = false;
    lines.visible = false;
    overlay.add(lines);
    return { lines, positions, material };
  });

  /* Paint now, then again once the webfont is ready (re-uploading immediately so scroll frames never stall). */
  let disposed = false;
  let prewarmedRenderer: THREE.WebGLRenderer | null = null;
  const paint = () => {
    if (disposed) return;
    const fonts = resolveCanvasFonts();
    views.forEach((view) => {
      paintPill(view.texture, view.layout.def.spec, fonts.mono);
      if (prewarmedRenderer) prewarmedRenderer.initTexture(view.texture);
    });
  };
  paint();
  const monoSpec = `600 30px ${resolveCanvasFonts().mono}`;
  if (typeof document !== "undefined" && !document.fonts?.check(monoSpec)) {
    void document.fonts.load(monoSpec).then(paint, () => undefined);
  }

  const visibility = Array.from({ length: STORY_ACT_COUNT }, () => 0);
  const wasVisible = Array.from({ length: STORY_ACT_COUNT }, () => false);
  const cue = { act: 0, hold: 0, verdict: 0 };
  const camUp = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const stemEnd = new THREE.Vector3();

  function updateLabels(act: number, frame: ArtifactFrame) {
    const layoutGroup = layoutGroups[act] ?? [];
    const group = viewGroups[act] ?? [];
    const stem = stems[act];
    const reveal = visibility[act] ?? 0;
    const shown = reveal > 0.001;
    for (const view of group) view.sprite.visible = shown;
    if (stem) stem.lines.visible = shown;
    if (!shown || !group.length) {
      wasVisible[act] = false;
      return;
    }
    layoutActLabels(layoutGroup, frame, reveal);

    const eased = smooth(reveal);
    const settled = wasVisible[act];
    const follow = settled ? 1 - Math.exp(-frame.delta * 10) : 1;
    const fade = settled ? 1 - Math.exp(-frame.delta * 16) : 1;
    wasVisible[act] = true;
    for (const view of group) {
      const label = view.layout;
      view.up += (label.targetUp - view.up) * follow;
      // The easing may trail a fast camera: the ceiling itself is never eased.
      view.up = Math.min(view.up, label.maxUp);
      view.right += (label.targetRight - view.right) * follow;
      view.presence += ((label.clear ? 1 : 0) - view.presence) * fade;
      view.sprite.position.copy(label.center).addScaledVector(camUp, view.up).addScaledVector(camRight, view.right);
      view.sprite.scale.set(label.width, label.height, 1);
      view.material.opacity = eased * view.presence;
      if (stem) {
        // The stem meets the pill's near edge. A callout that stepped back takes its stem with it.
        const edge = label.def.below ? label.height / 2 : -label.height / 2;
        stemEnd.copy(view.sprite.position).addScaledVector(camUp, edge).lerp(label.anchor, 1 - view.presence);
        stem.positions.setXYZ(view.slot * 2, label.anchor.x, label.anchor.y, label.anchor.z);
        stem.positions.setXYZ(view.slot * 2 + 1, stemEnd.x, stemEnd.y, stemEnd.z);
      }
    }
    if (stem) {
      stem.positions.needsUpdate = true;
      stem.material.opacity = 0.75 * eased;
    }
  }

  function update(frame: ArtifactFrame) {
    const { progress, time, delta, energy, camera } = frame;

    // Callouts wait for the performance they annotate, then take the stage one act at a time.
    const act = calloutActFromProgress(progress);
    if (act !== cue.act) {
      cue.act = act;
      cue.hold = CALLOUT_DELAY[act] ?? 0;
    }
    cue.hold = Math.max(0, cue.hold - delta);
    stepVisibility(visibility, cue.hold > 0 ? -1 : act, delta);

    // 01 Perceive: page wireframe + scan bar, lit with the plate's focus.
    const perceive = energy[0] ?? 0;
    const sweep = -1.45 + ((time * 0.24) % 1) * 2.9;
    page.lineMaterial.opacity = 0.16 + 0.72 * perceive;
    page.fillMaterial.uniforms.uOpacity!.value = 0.12 + 0.6 * perceive;
    page.fillMaterial.uniforms.uSweep!.value = sweep;
    page.fillMaterial.uniforms.uHydrate!.value = perceive;
    page.barMaterial.uniforms.uIntensity!.value = perceive * perceive * (1 - THREE.MathUtils.smoothstep(Math.abs(sweep), 1.15, 1.45));
    page.scanBar.position.z = sweep;
    page.scanBar.visible = perceive > 0.02;

    // 02 Protocols: the port row is etched into the plate and lights with its focus.
    const protocols = energy[1] ?? 0;
    ports.dotMaterial.opacity = 0.2 + 0.8 * protocols;
    ports.ringMaterial.opacity = 0.14 + 0.72 * protocols;

    // 04 Extract: the entity graph lifts off the plate and turns.
    const extract = energy[3] ?? 0;
    entities.gemMaterial.opacity = 0.2 + 0.8 * extract;
    entities.lineMaterial.opacity = 0.1 + 0.62 * extract;
    if (extract > 0.02) entities.turn(time);

    // 05 Diagnose: the instrument faces the camera; its levels count up once per visit.
    const diagnose = (energy[4] ?? 0) * (1 - frame.collapse);
    cue.verdict = act === 4 ? Math.min(1, cue.verdict + delta / VERDICT_SECONDS) : Math.max(0, cue.verdict - delta / 0.3);
    diagnosis.group.rotation.y = facingYaw(camera);
    diagnosis.setLevels(cue.verdict);
    diagnosis.ghostMaterial.opacity = 0.05 + 0.5 * diagnose;
    diagnosis.markMaterial.opacity = 0.9 * diagnose * cue.verdict;
    diagnosis.levelMaterial.opacity = 0.2 * diagnose;
    diagnosis.capMaterial.opacity = 0.95 * diagnose;

    camera.updateMatrixWorld();
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    for (let index = 1; index < STORY_ACT_COUNT; index++) updateLabels(index, frame);
  }

  function bindRenderer(renderer: THREE.WebGLRenderer) {
    prewarmedRenderer = renderer;
  }

  function dispose() {
    disposed = true;
    prewarmedRenderer = null;
    for (const texture of textures) texture.dispose();
    for (const view of views) view.material.dispose();
  }

  return {
    /** Flat page for the Perceive plate's surface group. */
    pageSurface: page.surface,
    /** Scan bar for the Perceive plate group (not the relief-scaled surface). */
    scanBar: page.scanBar,
    /** Port row for the Protocols plate group. */
    protocolPorts: ports.group,
    /** Entity graph for the Extract plate's relief-scaled surface group. */
    entityGraph: entities.group,
    /** Verdict instrument for the baseplate's relief-scaled surface group. */
    diagnosis: diagnosis.group,
    /** World-space callouts and stems of every act, for the sculpture root. */
    overlay,
    /** Every canvas texture, for the renderer to upload ahead of its first use. */
    textures,
    bindRenderer,
    update,
    dispose,
  };
}
