import * as THREE from "three";
import {
  createHudTexture,
  createPlaqueTexture,
  finaleFontLoads,
  HUD_ASPECT,
  paintHud,
  paintPlaque,
  PLAQUE_ASPECT,
  resolveCanvasFonts,
} from "@/components/three/sensory/outputCardTexture";
import {
  createOpticalGlassUniforms,
  createProjectionUniforms,
  OPTICAL_GLASS_FRAGMENT,
  OPTICAL_GLASS_PAD,
  OPTICAL_GLASS_VERTEX,
  PROJECTION_FRAGMENT,
  PROJECTION_VERTEX,
} from "@/components/three/shaders/opticalGlass";
import { actFromProgress } from "./acts";
import { createPillTexture, paintPill, pillAspect, type PillSpec } from "./artifactTextures";

/*
 * Parsory product artifacts on the glass stack, one act each:
 *   01 Perceive    browser wireframe and the optical scan bar on the top plate
 *   02 Protocols   six open-protocol ports on the plate (one answers) and their callouts
 *   03 Structure   four verified entities standing on the semantic landmark relief
 *   04 Compile     the ten-file Headless Kit rack with its SHA-256 sweep
 *   05 Deploy      the live MCP surface plaque, its projection light and the optical HUD
 *
 * Labels and the finale belong to exactly one act and only show while it is
 * the active one: the outgoing act's artifacts are gone before the next
 * appear, like the editorial overlay. Floating artifacts are world-sized, so
 * they scale with the stack on every viewport. A screen-space pass keeps the
 * callouts of one act apart, inside the canvas, and clear of the glass plate
 * that hangs above the one they describe.
 */

const MIST = "#E6E9F5";
const INDIGO = "#6A5CFF";
const AURORA = "#A855F7";
const KIT = "#D96B96";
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
 * header row, a left column, the main column and a right rail. The cells
 * that carry an entity or a landmark callout stay low, so the callout has
 * room under the plate above.
 */
export const SEMANTIC_CELLS = [
  [-0.95, -0.93, 2.35, 0.35, 0.18], [1.32, -0.93, 1.52, 0.35, 0.13],
  [-1.60, 0.18, 1.02, 1.44, 0.17], [-0.18, -0.19, 1.30, 0.68, 0.18],
  [-0.18, 0.68, 1.30, 0.50, 0.38], [1.36, -0.29, 1.14, 0.43, 0.42],
  [1.36, 0.32, 1.14, 0.38, 0.30], [1.36, 0.87, 1.14, 0.28, 0.16],
] as const;

const cellAt = (index: number) => SEMANTIC_CELLS[index] ?? SEMANTIC_CELLS[0];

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

/** The verified entities of the example @graph and the landmark cell each stands on. */
const ENTITIES = [
  { name: "Organization", cell: 0, tint: AURORA },
  { name: "WebSite", cell: 5, tint: AURORA },
  { name: "Product", cell: 2, tint: AURORA },
  { name: "Offer", cell: 1, tint: MINT },
] as const;
const ENTITY_LINKS = [[0, 1], [0, 2], [2, 3]] as const;
const GEM_HOVER = 0.05;
const GEM_SIZE = 0.05;

function entityPoint(index: number): readonly [x: number, y: number, z: number] {
  const [x, z, , , height] = cellAt(ENTITIES[index]?.cell ?? 0);
  return [x, height + GEM_HOVER + GEM_SIZE, z];
}

/** The ten files of the Headless Kit, as a fanned rack across the Compile plate. */
const KIT_TAB_COUNT = 10;
const KIT_TAB_SPACING = 0.46;
const KIT_TAB_WIDTH = 0.38;
const KIT_TAB_HEIGHT = 0.56;
const KIT_RACK_Z = 0.5;
const KIT_TURN = Math.PI / 4;

function kitTabX(index: number): number {
  return (index - (KIT_TAB_COUNT - 1) / 2) * KIT_TAB_SPACING;
}

/* ------------------------- 01 Perceive: the page ------------------------- */

type Point = readonly [x: number, z: number];

function roundRect(cx: number, cz: number, hx: number, hz: number, r: number): Point[] {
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

function circle(cx: number, cz: number, r: number, steps = 28): Point[] {
  return Array.from({ length: steps }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2;
    return [cx + Math.cos(angle) * r, cz + Math.sin(angle) * r] as const;
  });
}

interface VertexBuffers {
  position: number[];
  color: number[];
  hydrate: number[];
}

const scratchColor = new THREE.Color();

function pushVertex(buffers: VertexBuffers, x: number, y: number, z: number, hex: string, hydrate: number) {
  scratchColor.set(hex);
  buffers.position.push(x, y, z);
  buffers.color.push(scratchColor.r, scratchColor.g, scratchColor.b);
  buffers.hydrate.push(hydrate);
}

function pushPath(buffers: VertexBuffers, points: readonly Point[], hex: string, closed: boolean, y = 0.004) {
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) continue;
    pushVertex(buffers, a[0], y, a[1], hex, 0);
    pushVertex(buffers, b[0], y, b[1], hex, 0);
  }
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

function geometryFrom(buffers: VertexBuffers, withHydrate: boolean): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(buffers.position, 3));
  geometry.setAttribute(withHydrate ? "aColor" : "color", new THREE.Float32BufferAttribute(buffers.color, 3));
  if (withHydrate) geometry.setAttribute("aHydrate", new THREE.Float32BufferAttribute(buffers.hydrate, 1));
  return geometry;
}

const emptyBuffers = (): VertexBuffers => ({ position: [], color: [], hydrate: [] });

/** Additive hairlines with per-vertex colour: the stack's line-art material. */
function hairlineMaterial(opacity = 0): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity,
  });
}

/*
 * The stylized page lies on the top plate with its top edge away from the
 * camera (-z): window chrome with three dots and an address bar, a hero with
 * an image (ridge + sun), a side column with a call to action, and copy.
 */
function createPageWireframe() {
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
  surface.add(new THREE.LineSegments(geometryFrom(lines, false), lineMaterial), new THREE.Mesh(geometryFrom(fills, true), fillMaterial));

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
  group.add(new THREE.Mesh(geometryFrom(dots, false), dotMaterial), new THREE.LineSegments(geometryFrom(rings, false), ringMaterial));
  return { group, dotMaterial, ringMaterial };
}

/* --------------------- 03 Structure: the entity graph -------------------- */

/** Four gems hovering over their landmark cells, joined by the @graph's edges. */
function createEntityGraph() {
  const links = emptyBuffers();
  for (const [from, to] of ENTITY_LINKS) {
    const a = entityPoint(from);
    const b = entityPoint(to);
    pushVertex(links, a[0], a[1], a[2], AURORA, 0);
    pushVertex(links, b[0], b[1], b[2], AURORA, 0);
  }
  const linkMaterial = hairlineMaterial();
  const gemMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
  const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), gemMaterial, ENTITIES.length);
  const marker = new THREE.Object3D();
  const tint = new THREE.Color();
  ENTITIES.forEach((entity, index) => {
    const [x, y, z] = entityPoint(index);
    marker.position.set(x, y, z);
    marker.scale.setScalar(GEM_SIZE);
    marker.updateMatrix();
    gems.setMatrixAt(index, marker.matrix);
    gems.setColorAt(index, tint.set(entity.tint));
  });
  const group = new THREE.Group();
  group.add(new THREE.LineSegments(geometryFrom(links, false), linkMaterial), gems);
  return { group, gemMaterial, linkMaterial };
}

/* ----------------------- 04 Compile: the kit rack ------------------------ */

function glslColor(hex: string): string {
  const { r, g, b } = scratchColor.set(hex);
  return `vec3(${r.toFixed(6)}, ${g.toFixed(6)}, ${b.toFixed(6)})`;
}

const KIT_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aTab, aMark;
  uniform float uTime, uVerify;
  varying vec3 vColor;
  #include <fog_pars_vertex>
  const vec3 verifiedTint = ${glslColor(MINT)};
  void main() {
    // The checksum pass walks the rack once; each file's mark turns Signal
    // Mint as its digest matches. A slow highlight keeps reading the row.
    float verified = clamp(uVerify * float(${KIT_TAB_COUNT + 1}) - aTab, 0.0, 1.0);
    float reading = exp(-pow(aTab - (fract(uTime * 0.19) * 15.0 - 2.5), 2.0) * 1.1);
    vColor = mix(aColor, verifiedTint, aMark * verified) * (0.5 + 0.34 * verified + 0.46 * reading * verified);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const KIT_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  #include <fog_pars_fragment>
  void main() {
    gl_FragColor = vec4(vColor, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

interface KitBuffers {
  position: number[];
  color: number[];
  tab: number[];
  mark: number[];
}

/**
 * Ten upright file tabs, each turned toward the Compile camera so the row
 * reads as a fanned deck: an outline with a folded corner, three lines of
 * content and a checksum mark.
 */
function createKitRack() {
  const lines: KitBuffers = { position: [], color: [], tab: [], mark: [] };
  const fills: KitBuffers = { position: [], color: [], tab: [], mark: [] };
  const cos = Math.cos(KIT_TURN);
  const sin = Math.sin(KIT_TURN);
  const w = KIT_TAB_WIDTH / 2;
  const h = KIT_TAB_HEIGHT;
  const ear = 0.085;

  for (let tab = 0; tab < KIT_TAB_COUNT; tab++) {
    const origin = kitTabX(tab);
    const push = (buffers: KitBuffers, u: number, v: number, hex: string, mark: number) => {
      scratchColor.set(hex);
      buffers.position.push(origin + u * cos, v, KIT_RACK_Z - u * sin);
      buffers.color.push(scratchColor.r, scratchColor.g, scratchColor.b);
      buffers.tab.push(tab);
      buffers.mark.push(mark);
    };
    const segment = (u0: number, v0: number, u1: number, v1: number, hex: string) => {
      push(lines, u0, v0, hex, 0);
      push(lines, u1, v1, hex, 0);
    };
    const quad = (u0: number, v0: number, u1: number, v1: number, hex: string, mark: number) => {
      push(fills, u0, v0, hex, mark);
      push(fills, u1, v0, hex, mark);
      push(fills, u1, v1, hex, mark);
      push(fills, u0, v0, hex, mark);
      push(fills, u1, v1, hex, mark);
      push(fills, u0, v1, hex, mark);
    };

    segment(-w, 0, w, 0, KIT);
    segment(w, 0, w, h - ear, KIT);
    segment(w, h - ear, w - ear, h, KIT);
    segment(w - ear, h, -w, h, KIT);
    segment(-w, h, -w, 0, KIT);
    segment(w - ear, h, w - ear, h - ear, KIT);
    segment(w - ear, h - ear, w, h - ear, KIT);

    const left = -w + 0.05;
    quad(left, h * 0.56, left + KIT_TAB_WIDTH * 0.62, h * 0.56 + 0.022, MIST, 0);
    quad(left, h * 0.41, left + KIT_TAB_WIDTH * 0.48, h * 0.41 + 0.022, MIST, 0);
    quad(left, h * 0.26, left + KIT_TAB_WIDTH * 0.34, h * 0.26 + 0.022, MIST, 0);
    quad(left, h * 0.76, left + 0.06, h * 0.76 + 0.06, EMBER, 1);
  }

  // A measured rail in front of the rack, ticked once per file.
  const railZ = KIT_RACK_Z + 0.44;
  const rail = (x: number, z: number, tab: number) => {
    scratchColor.set(KIT);
    lines.position.push(x, 0.004, z);
    lines.color.push(scratchColor.r, scratchColor.g, scratchColor.b);
    lines.tab.push(tab);
    lines.mark.push(0);
  };
  for (let tab = 0; tab < KIT_TAB_COUNT; tab++) {
    const x = kitTabX(tab);
    rail(x - KIT_TAB_SPACING / 2, railZ, tab);
    rail(x + KIT_TAB_SPACING / 2, railZ, tab);
    rail(x, railZ, tab);
    rail(x, railZ + 0.07, tab);
  }

  const toGeometry = (buffers: KitBuffers) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(buffers.position, 3));
    geometry.setAttribute("aColor", new THREE.Float32BufferAttribute(buffers.color, 3));
    geometry.setAttribute("aTab", new THREE.Float32BufferAttribute(buffers.tab, 1));
    geometry.setAttribute("aMark", new THREE.Float32BufferAttribute(buffers.mark, 1));
    return geometry;
  };
  // Shared by the outlines and the fills, so one update drives the whole rack.
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uTime: { value: 0 },
    uVerify: { value: 0 },
    uOpacity: { value: 0 },
  };
  const material = () =>
    new THREE.ShaderMaterial({
      vertexShader: KIT_VERTEX, fragmentShader: KIT_FRAGMENT, uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true,
    });
  const group = new THREE.Group();
  group.add(new THREE.LineSegments(toGeometry(lines), material()), new THREE.Mesh(toGeometry(fills), material()));
  return { group, uniforms };
}

/* ------------------------------- Labels -------------------------------- */

export interface LabelDef {
  /** Act (0-4) the label belongs to. */
  act: number;
  /** Plate the anchor sits on (0 = top). */
  layer: number;
  spec: PillSpec;
  /** Plate-local anchor; y follows the plate relief when `relief` is set. */
  anchor: readonly [x: number, y: number, z: number];
  relief: boolean;
  /** Gap between anchor and label in world units. Pins grow it as they rise. */
  lift: number;
  rise: boolean;
  /**
   * The act is read through the gap under the plate above: keep the pill
   * below that plate's screen silhouette instead of drawing it across the
   * glass.
   */
  ceiling: boolean;
}

const cross = { kind: "cross", color: ROSE } as const;
const check = { kind: "check" } as const;

/**
 * Callouts per layout. Narrow and touch layouts carry fewer of them: the
 * pills are larger against the plate there, and a second row would have to
 * sit across the glass above.
 */
export function labelDefs(isMobile: boolean): LabelDef[] {
  const port = (index: number, spec: PillSpec): LabelDef => {
    const [x, z] = protocolPort(index, isMobile);
    return { act: 1, layer: 1, anchor: [x, 0, z], relief: false, lift: 0.07, rise: true, ceiling: true, spec };
  };
  const onCell = (cell: number, above: number, lift: number, spec: PillSpec): LabelDef => {
    const [x, z, , , height] = cellAt(cell);
    return { act: 2, layer: 2, anchor: [x, height + above, z], relief: true, lift, rise: false, ceiling: true, spec };
  };
  const onTab = (tab: number, lift: number, spec: PillSpec): LabelDef => ({
    act: 3, layer: 3, anchor: [kitTabX(tab), KIT_TAB_HEIGHT, KIT_RACK_Z], relief: true, lift, rise: false, ceiling: false, spec,
  });
  const gemTop = GEM_HOVER + GEM_SIZE * 2;

  const robots: PillSpec = { text: "robots.txt", accent: MINT, suffix: check };
  const serverCard: PillSpec = { text: "MCP Server Card", accent: EMBER, suffix: { kind: "text", text: "404", color: ROSE } };
  const product: PillSpec = { text: "Product", accent: AURORA };
  const offer: PillSpec = { text: "Offer €18.00", accent: MINT, suffix: check };
  const manifest: PillSpec = { text: "MANIFEST.sha256", accent: MINT, suffix: check };

  if (isMobile) {
    // The pills are too tall here to stand over the relief and still clear
    // the plate above: the two entity callouts caption the layer from its
    // front edge instead.
    const caption = (x: number, z: number, spec: PillSpec): LabelDef => ({
      act: 2, layer: 2, anchor: [x, 0, z], relief: false, lift: 0.06, rise: false, ceiling: true, spec,
    });
    return [
      port(0, robots),
      port(4, serverCard),
      caption(-1.5, 1.25, product),
      caption(1.5, 0.8, offer),
      onTab(0, 0.1, { text: "llms.txt", accent: KIT }),
      onTab(9, 0.1, manifest),
    ];
  }
  return [
    port(0, { text: "Content-Signal", accent: EMBER, suffix: cross }),
    port(2, robots),
    port(5, serverCard),
    onCell(ENTITIES[2].cell, gemTop, 0.04, product),
    onCell(3, 0, 0.07, { text: "<main>", accent: AURORA }),
    onCell(ENTITIES[3].cell, gemTop, 0.04, offer),
    onTab(0, 0.1, { text: "llms.txt", accent: KIT }),
    onTab(3, 0.4, { text: "mcp-server-starter.ts", accent: KIT }),
    onTab(6, 0.1, { text: "markdown-middleware.ts", accent: KIT }),
    onTab(9, 0.4, manifest),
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
  const labelHeight = isMobile ? 0.3 : 0.21;
  return labelDefs(isMobile).map((def) => ({
    def,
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
  spacing: number;
  /** Vertical relief scale of each plate's surface artifacts. */
  relief: readonly number[];
  /** Canvas size in CSS px. */
  width: number;
  height: number;
}

const projected = new THREE.Vector3();

/** Screen outline of plate `layer`, as CSS px around the canvas centre. */
export function plateSilhouette(layer: number, frame: LabelFrame): ScreenPoint[] {
  const y = (2 - layer) * frame.spacing;
  return SLAB_CORNERS.map(([px, py, pz]) => {
    projected.set(px, y + py, pz).project(frame.camera);
    return [(projected.x * frame.width) / 2, (projected.y * frame.height) / 2] as const;
  });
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
  const { camera, spacing, relief, width, height } = frame;
  const focal = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const eased = smooth(reveal);

  for (const label of group) {
    const { def } = label;
    const plateY = (2 - def.layer) * spacing + SURFACE_Y;
    const scale = def.relief ? (relief[def.layer] ?? 1) : 1;
    label.anchor.set(def.anchor[0], plateY + def.anchor[1] * scale, def.anchor[2]);
    const lift = def.rise ? def.lift * easeOut(reveal) : def.lift * (0.75 + 0.25 * eased);
    label.center.copy(label.anchor);
    label.center.y += lift + label.height / 2;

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

const ACT_COUNT = 5;
const EXIT_SECONDS = 0.16;
const ENTER_SECONDS = 0.45;
/** The finale plays a longer, three-beat reveal: glass, projection, focus. */
const FINALE_SECONDS = 1.15;
/** World gap between the endpoint plaque and the optical pane above it. */
const PROJECTION_GAP = 0.4;

/**
 * Strictly sequential: the active act fades in only once every other act is
 * gone, so at most one act's artifacts are ever visible.
 */
export function stepVisibility(visibility: number[], act: number, delta: number) {
  let othersClear = true;
  for (let i = 0; i < ACT_COUNT; i++) {
    if (i === act) continue;
    const next = Math.max(0, (visibility[i] ?? 0) - delta / EXIT_SECONDS);
    visibility[i] = next;
    if (next > 0) othersClear = false;
  }
  if (othersClear) visibility[act] = Math.min(1, (visibility[act] ?? 0) + delta / ENTER_SECONDS);
}

/* ------------------------------ The module ------------------------------ */

export interface ArtifactFrame {
  progress: number;
  time: number;
  delta: number;
  spacing: number;
  /** Focus energy per plate, 0..1. */
  energy: readonly number[];
  /** Vertical relief scale of each plate's surface artifacts. */
  relief: readonly number[];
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
  const hudWidth = isMobile ? 5.6 : 3.9;
  const overlay = new THREE.Group();
  const page = createPageWireframe();
  const ports = createProtocolPorts(isMobile);
  const entities = createEntityGraph();
  const kit = createKitRack();
  const textures: THREE.CanvasTexture[] = [];

  /* Labels: one sprite each, stems per act in one dynamic line buffer. */
  const layouts = createLabelLayouts(isMobile);
  const views: LabelView[] = layouts.map((layout) => {
    const texture = createPillTexture(layout.def.spec);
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
  const layoutGroups = Array.from({ length: ACT_COUNT }, (_, act) => layouts.filter((layout) => layout.def.act === act));
  const viewGroups = Array.from({ length: ACT_COUNT }, (_, act) => views.filter((view) => view.layout.def.act === act));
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

  /*
   * Act 05: the endpoint plaque on the live surface, the projection light
   * rising from it, and the optical HUD that light resolves into. All three
   * face the camera on the beam axis.
   */
  const hudTexture = createHudTexture();
  const plaqueTexture = createPlaqueTexture();
  textures.push(hudTexture, plaqueTexture);
  const unitQuad = new THREE.PlaneGeometry(1, 1);
  const glassUniforms = createOpticalGlassUniforms(hudTexture, HUD_ASPECT);
  const hud = new THREE.Mesh(
    unitQuad,
    new THREE.ShaderMaterial({
      vertexShader: OPTICAL_GLASS_VERTEX, fragmentShader: OPTICAL_GLASS_FRAGMENT, uniforms: glassUniforms,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    }),
  );
  hud.renderOrder = 31;
  const plaqueMaterial = new THREE.MeshBasicMaterial({
    map: plaqueTexture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
    side: THREE.DoubleSide, opacity: 0,
  });
  const plaque = new THREE.Mesh(unitQuad, plaqueMaterial);
  plaque.renderOrder = 30;
  const beamPositions = new THREE.BufferAttribute(new Float32Array(12), 3);
  beamPositions.setUsage(THREE.DynamicDrawUsage);
  const beamGeometry = new THREE.BufferGeometry();
  beamGeometry.setAttribute("position", beamPositions);
  beamGeometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  beamGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  const projectionUniforms = createProjectionUniforms();
  const projection = new THREE.Mesh(
    beamGeometry,
    new THREE.ShaderMaterial({
      vertexShader: PROJECTION_VERTEX, fragmentShader: PROJECTION_FRAGMENT, uniforms: projectionUniforms,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }),
  );
  projection.renderOrder = 29;
  for (const mesh of [hud, plaque, projection]) {
    mesh.frustumCulled = false;
    mesh.visible = false;
    overlay.add(mesh);
  }

  /* Paint now, then again once the webfonts are ready. */
  let disposed = false;
  const paint = () => {
    if (disposed) return;
    const fonts = resolveCanvasFonts();
    views.forEach((view) => paintPill(view.texture, view.layout.def.spec, fonts.mono));
    const { liveDot } = paintHud(hudTexture, fonts);
    glassUniforms.uLiveDot.value.set(liveDot[0], liveDot[1]);
    paintPlaque(plaqueTexture, fonts);
  };
  paint();
  const fonts = resolveCanvasFonts();
  void Promise.all([`600 30px ${fonts.mono}`, ...finaleFontLoads(fonts)].map((face) => document.fonts.load(face))).then(paint, () => undefined);

  const visibility = [0, 0, 0, 0, 0];
  const wasVisible = [false, false, false, false, false];
  const finale = { reveal: 0, verify: 0 };
  const camUp = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const flatRight = new THREE.Vector3();
  const scratch = new THREE.Vector3();
  const stemTop = new THREE.Vector3();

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
        // A callout that stepped back takes its stem with it.
        stemTop.copy(view.sprite.position).addScaledVector(camUp, -label.height / 2).lerp(label.anchor, 1 - view.presence);
        stem.positions.setXYZ(view.slot * 2, label.anchor.x, label.anchor.y, label.anchor.z);
        stem.positions.setXYZ(view.slot * 2 + 1, stemTop.x, stemTop.y, stemTop.z);
      }
    }
    if (stem) {
      stem.positions.needsUpdate = true;
      stem.material.opacity = 0.75 * eased;
    }
  }

  function updateFinale(frame: ArtifactFrame, focal: number) {
    const { camera, spacing, time, delta, width } = frame;
    const live = (visibility[4] ?? 0) > 0;
    finale.reveal = live ? Math.min(1, finale.reveal + delta / FINALE_SECONDS) : Math.max(0, finale.reveal - delta / EXIT_SECONDS);
    const shown = finale.reveal > 0.001;
    hud.visible = plaque.visible = projection.visible = shown;
    if (!shown) return;
    const arrive = smooth(Math.min(1, finale.reveal / 0.34));
    const rise = easeOut(Math.min(1, finale.reveal / 0.6));

    flatRight.set(camRight.x, 0, camRight.z);
    if (flatRight.lengthSq() < 1e-6) flatRight.set(1, 0, 0);
    flatRight.normalize();

    // Never wider than the canvas: the pane shrinks on narrow viewports.
    const baseY = -2 * spacing + SURFACE_Y;
    scratch.set(0, baseY, 0).applyMatrix4(camera.matrixWorldInverse);
    const pixelsPerUnit = focal / Math.max(-scratch.z, 0.05);
    const w = hudWidth * Math.min(1, (width - 28) / (hudWidth * pixelsPerUnit));
    const h = w / HUD_ASPECT;
    const plaqueHeight = w / PLAQUE_ASPECT;

    const plaqueY = baseY + 0.2 + plaqueHeight / 2 - (1 - rise) * 0.14;
    plaque.position.set(0, plaqueY, 0);
    plaque.quaternion.copy(camera.quaternion);
    plaque.scale.set(w, plaqueHeight, 1);
    plaqueMaterial.opacity = arrive;

    // The pane floats clear of the plaque: the gap between them is where the projection shows.
    const bob = Math.sin(time * 0.7) * 0.016 * rise;
    hud.position.set(0, plaqueY + plaqueHeight / 2 + PROJECTION_GAP + h / 2 - (1 - rise) * 0.26 + bob, 0);
    hud.quaternion.copy(camera.quaternion);
    // A few degrees off the view axis: enough for the rim to show its depth.
    hud.rotateY(-0.085);
    hud.rotateX(-0.04);
    hud.scale.set(h * (HUD_ASPECT + 2 * OPTICAL_GLASS_PAD), h * (1 + 2 * OPTICAL_GLASS_PAD), 1);
    glassUniforms.uTime.value = time;
    glassUniforms.uReveal.value = finale.reveal;
    glassUniforms.uOpacity.value = 1;

    // The projection fans from the endpoint plaque up to the pane's lower edge.
    hud.updateMatrixWorld(true);
    const edgeX = (0.5 * HUD_ASPECT * 0.76) / (HUD_ASPECT + 2 * OPTICAL_GLASS_PAD);
    const edgeY = -0.5 / (1 + 2 * OPTICAL_GLASS_PAD);
    const emitter = w * 0.15;
    stemTop.copy(camUp).multiplyScalar(plaqueHeight / 2);
    stemTop.y += plaqueY;
    beamPositions.setXYZ(0, stemTop.x - flatRight.x * emitter, stemTop.y, stemTop.z - flatRight.z * emitter);
    beamPositions.setXYZ(1, stemTop.x + flatRight.x * emitter, stemTop.y, stemTop.z + flatRight.z * emitter);
    scratch.set(edgeX, edgeY, 0).applyMatrix4(hud.matrixWorld);
    beamPositions.setXYZ(2, scratch.x, scratch.y, scratch.z);
    scratch.set(-edgeX, edgeY, 0).applyMatrix4(hud.matrixWorld);
    beamPositions.setXYZ(3, scratch.x, scratch.y, scratch.z);
    beamPositions.needsUpdate = true;
    projectionUniforms.uTime.value = time;
    projectionUniforms.uIntensity.value = THREE.MathUtils.smoothstep(finale.reveal, 0.1, 0.55);
  }

  function update(frame: ArtifactFrame) {
    const { progress, time, delta, energy, camera, height } = frame;
    stepVisibility(visibility, actFromProgress(progress), delta);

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

    // 03 Structure: the entity graph rides the landmark relief.
    const structure = energy[2] ?? 0;
    entities.gemMaterial.opacity = 0.22 + 0.78 * structure;
    entities.linkMaterial.opacity = 0.12 + 0.6 * structure;

    // 04 Compile: the checksum pass runs once per visit, while the act is on.
    const compiling = (visibility[3] ?? 0) > 0;
    finale.verify = compiling ? Math.min(1, finale.verify + delta / 1.5) : Math.max(0, finale.verify - delta / 0.3);
    kit.uniforms.uTime.value = time;
    kit.uniforms.uVerify.value = finale.verify;
    kit.uniforms.uOpacity.value = 0.14 + 0.78 * (energy[3] ?? 0);

    camera.updateMatrixWorld();
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const focal = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    for (let act = 1; act <= 3; act++) updateLabels(act, frame);
    updateFinale(frame, focal);
  }

  function dispose() {
    disposed = true;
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
    /** Entity graph for the Structure plate's relief-scaled surface group. */
    entityGraph: entities.group,
    /** File rack for the Compile plate's relief-scaled surface group. */
    kitRack: kit.group,
    /** World-space callouts, stems and the act-05 finale for the sculpture root. */
    overlay,
    /** Every canvas texture, for the renderer to upload ahead of its first use. */
    textures,
    update,
    dispose,
  };
}
