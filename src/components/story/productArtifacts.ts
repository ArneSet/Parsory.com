import * as THREE from "three";
import { actFromProgress } from "./acts";
import {
  CARD_ASPECT,
  CODE_CARDS,
  createCardTexture,
  createPillTexture,
  monoFontFamily,
  paintCard,
  paintPill,
  pillAspect,
  type PillSpec,
} from "./artifactTextures";

/*
 * Parsory product artifacts on the glass stack:
 *   01 Perceive    browser wireframe and the optical scan bar on the top plate
 *   02 Parse       callout pins: robots.txt ✓ (Signal Mint), /llms.txt 404 (Ember/Rose)
 *   03 Structure   <header> / <main> / <article> over the relief cells
 *   04 Extract     Schema / Organization / Product / Pricing on the main nodes
 *   05 Understand  { JSON } and llms.txt code cards above the ember base plate
 *
 * Labels and cards belong to exactly one act and only show while it is the
 * active one: the outgoing act's artifacts are gone before the next appear,
 * like the editorial overlay. Floating artifacts are world-sized, so they
 * scale with the stack on every viewport, and a screen-space pass keeps the
 * labels of one act from covering each other or leaving the canvas.
 */

const MIST = "#E6E9F5";
const INDIGO = "#6A5CFF";
const AURORA = "#A855F7";
const EMBER = "#FF8A3D";
const GOLD = "#FFC871";
const MINT = "#34D399";
const ROSE = "#F43F5E";

/** Top face of a plate above its layer origin (the scene's surface group). */
export const SURFACE_Y = 0.082;

/* ----------------------------- Plate layout ------------------------------ */

/** Raised page cells on the Structure plate: [x, z, width, depth, height]. */
export const SEMANTIC_CELLS = [
  [-0.95, -0.93, 2.35, 0.35, 0.30], [1.32, -0.93, 1.52, 0.35, 0.24],
  [-1.60, 0.18, 1.02, 1.44, 0.42], [-0.18, -0.19, 1.30, 0.68, 0.56],
  [-0.18, 0.68, 1.30, 0.50, 0.27], [1.36, -0.29, 1.14, 0.43, 0.35],
  [1.36, 0.32, 1.14, 0.38, 0.28], [1.36, 0.87, 1.14, 0.28, 0.17],
] as const;

/** Constellation on the Extract plate (plate-local) and its links. */
export const CONSTELLATION_POINTS = [
  [-2.16, 0.10, 0.49], [-1.67, 0.33, -0.37], [-1.07, 0.19, 0.98], [-0.67, 0.49, -0.78],
  [-0.24, 0.24, 0.24], [0.46, 0.37, 0.86], [0.77, 0.57, -0.48], [1.60, 0.23, -0.95],
  [1.40, 0.38, 0.23], [2.18, 0.12, 0.68], [0.09, 0.17, -1.17],
] as const;

export const CONSTELLATION_LINKS = [
  [0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [3, 4], [3, 10], [4, 5], [4, 6], [5, 8], [6, 8], [6, 7], [6, 10], [7, 8], [8, 9],
] as const;

/**
 * The main nodes carry the entity pills (and are drawn larger). They are
 * spread along the Extract camera's screen axis, so the pills sit side by side.
 */
export const ENTITY_NODES = [
  { label: "Schema", node: 2 },
  { label: "Organization", node: 4 },
  { label: "Product", node: 6 },
  { label: "Pricing", node: 7 },
] as const;

export function isEntityNode(index: number): boolean {
  return ENTITY_NODES.some((entity) => entity.node === index);
}

export function constellationTint(index: number): string {
  return index === 9 ? MINT : index > 4 ? EMBER : AURORA;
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

function pushDisc(buffers: VertexBuffers, cx: number, cz: number, r: number, hex: string, hydrate: number) {
  const rim = circle(cx, cz, r, 20);
  rim.forEach((point, i) => pushTriangle(buffers, [cx, cz], point, rim[(i + 1) % rim.length] ?? point, hex, hydrate));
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

/*
 * The stylized page lies on the top plate with its top edge away from the
 * camera (-z): window chrome with three dots and an address bar, a hero with
 * an image (ridge + sun), a side column with a call to action, and copy.
 */
function createPageWireframe() {
  const lines: VertexBuffers = { position: [], color: [], hydrate: [] };
  pushPath(lines, roundRect(0, 0, 2.22, 1.3, 0.12), MIST, true);
  pushPath(lines, [[-2.22, -0.96], [2.22, -0.96]], MIST, false);
  pushPath(lines, roundRect(0.32, -1.13, 1.0, 0.075, 0.075), MIST, true);
  pushPath(lines, roundRect(-0.56, -0.33, 1.42, 0.45, 0.07), INDIGO, true);
  pushPath(lines, [[-1.92, 0.06], [-1.4, -0.2], [-1.08, -0.06], [-0.56, -0.5], [-0.05, 0.02], [0.3, -0.16], [0.8, 0.06]], AURORA, false);
  pushPath(lines, circle(0.36, -0.56, 0.1), GOLD, true);
  pushPath(lines, roundRect(1.53, -0.33, 0.45, 0.45, 0.06), INDIGO, true);

  const fills: VertexBuffers = { position: [], color: [], hydrate: [] };
  pushDisc(fills, -1.98, -1.13, 0.065, EMBER, 0);
  pushDisc(fills, -1.8, -1.13, 0.065, GOLD, 0);
  pushDisc(fills, -1.62, -1.13, 0.065, MINT, 0);
  pushBar(fills, 1.28, 1.78, -0.02, 0.12, INDIGO, 0);
  pushBar(fills, 1.24, 1.84, -0.62, 0.05, MIST, 1);
  pushBar(fills, 1.24, 1.68, -0.47, 0.05, MIST, 1);
  pushBar(fills, -1.96, 1.6, 0.42, 0.07, MIST, 1);
  pushBar(fills, -1.96, 1.08, 0.64, 0.07, MIST, 1);
  pushBar(fills, -1.96, 0.34, 0.86, 0.07, MIST, 1);

  const lineMaterial = new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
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

/* ------------------------------- Labels -------------------------------- */

interface LabelDef {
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
}

const LABEL_DEFS: readonly LabelDef[] = [
  {
    act: 1, layer: 1, anchor: [-0.85, 0, 0.42], relief: false, lift: 0.62, rise: true,
    spec: { text: "robots.txt", accent: MINT, suffix: { kind: "check" } },
  },
  {
    act: 1, layer: 1, anchor: [1.3, 0, -0.38], relief: false, lift: 0.48, rise: true,
    spec: { text: "/llms.txt", accent: EMBER, suffix: { kind: "text", text: "404", color: ROSE } },
  },
  { act: 2, layer: 2, anchor: [1.32, 0.24, -0.93], relief: true, lift: 0.2, rise: false, spec: { text: "<header>", accent: AURORA } },
  { act: 2, layer: 2, anchor: [-0.18, 0.56, -0.19], relief: true, lift: 0.2, rise: false, spec: { text: "<main>", accent: AURORA } },
  { act: 2, layer: 2, anchor: [-0.18, 0.27, 0.68], relief: true, lift: 0.2, rise: false, spec: { text: "<article>", accent: AURORA } },
  ...ENTITY_NODES.map(({ label, node }): LabelDef => {
    const [x, y, z] = CONSTELLATION_POINTS[node];
    return { act: 3, layer: 3, anchor: [x, y, z], relief: true, lift: 0.16, rise: false, spec: { text: label, accent: constellationTint(node) } };
  }),
];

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

interface LabelState extends ScreenRect {
  def: LabelDef;
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  width: number;
  height: number;
  anchor: THREE.Vector3;
  center: THREE.Vector3;
  /** Smoothed corrections actually applied (they ease toward the targets). */
  up: number;
  right: number;
  /** Fixed index in its act's stem buffer (the label list itself gets re-sorted). */
  slot: number;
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

/* ---------------------------- Act visibility ---------------------------- */

const ACT_COUNT = 5;
const EXIT_SECONDS = 0.16;
const ENTER_SECONDS = 0.45;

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

const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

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

export function createProductArtifacts(isMobile: boolean) {
  const labelHeight = isMobile ? 0.3 : 0.21;
  const cardWidth = isMobile ? 2.45 : 2.15;
  const overlay = new THREE.Group();
  const page = createPageWireframe();
  const textures: THREE.CanvasTexture[] = [];

  /* Labels: one sprite each, stems per act in one dynamic line buffer. */
  const labels: LabelState[] = LABEL_DEFS.map((def) => {
    const texture = createPillTexture(def.spec);
    textures.push(texture);
    const material = new THREE.SpriteMaterial({
      map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, opacity: 0,
    });
    const sprite = new THREE.Sprite(material);
    sprite.renderOrder = 32;
    sprite.visible = false;
    overlay.add(sprite);
    return {
      def, sprite, material, texture,
      width: labelHeight * pillAspect(def.spec), height: labelHeight,
      anchor: new THREE.Vector3(), center: new THREE.Vector3(),
      up: 0, right: 0, targetUp: 0, targetRight: 0, sx: 0, sy: 0, sw: 0, sh: 0, placedY: 0, pixelsPerUnit: 1, slot: 0,
    };
  });
  const groups = Array.from({ length: ACT_COUNT }, (_, act) => labels.filter((label) => label.def.act === act));
  for (const group of groups) group.forEach((label, slot) => (label.slot = slot));
  const stems = groups.map((group) => {
    if (!group.length) return null;
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(group.length * 6), 3);
    positions.setUsage(THREE.DynamicDrawUsage);
    const colors: number[] = [];
    for (const label of group) {
      scratchColor.set(label.def.spec.accent);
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

  /* Pin footprints on the Parse plate: a dot and a ring where each pin stands. */
  const pinAnchors = new THREE.Group();
  const pinMaterials: Array<THREE.MeshBasicMaterial | THREE.LineBasicMaterial> = [];
  for (const label of groups[1] ?? []) {
    const [x, , z] = label.def.anchor;
    const dotMaterial = new THREE.MeshBasicMaterial({
      color: label.def.spec.accent, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0,
    });
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20).rotateX(-Math.PI / 2), dotMaterial);
    const ringBuffers: VertexBuffers = { position: [], color: [], hydrate: [] };
    pushPath(ringBuffers, circle(0, 0, 0.11, 32), label.def.spec.accent, true, 0);
    const ringMaterial = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0,
    });
    const ring = new THREE.LineSegments(geometryFrom(ringBuffers, false), ringMaterial);
    dot.position.set(x, SURFACE_Y + 0.006, z);
    ring.position.set(x, SURFACE_Y + 0.006, z);
    pinAnchors.add(dot, ring);
    pinMaterials.push(dotMaterial, ringMaterial);
  }

  /* Act 05: the two code cards, facing the camera on either side of the beam. */
  const cardGeometry = new THREE.PlaneGeometry(1, 1);
  const cards = CODE_CARDS.map((spec) => {
    const texture = createCardTexture();
    textures.push(texture);
    const material = new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
      side: THREE.DoubleSide, opacity: 0,
    });
    const mesh = new THREE.Mesh(cardGeometry, material);
    mesh.renderOrder = 31;
    mesh.visible = false;
    overlay.add(mesh);
    return { spec, texture, material, mesh };
  });

  /* Paint now, then again once JetBrains Mono is ready. */
  let disposed = false;
  const paint = () => {
    if (disposed) return;
    const family = monoFontFamily();
    labels.forEach((label) => paintPill(label.texture, label.def.spec, family));
    cards.forEach((card) => paintCard(card.texture, card.spec, family));
  };
  paint();
  const family = monoFontFamily();
  void Promise.all([document.fonts.load(`600 30px ${family}`), document.fonts.load(`500 52px ${family}`)]).then(paint, () => undefined);

  const visibility = [0, 0, 0, 0, 0];
  const wasVisible = [false, false, false, false, false];
  const camUp = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const flatRight = new THREE.Vector3();
  const scratch = new THREE.Vector3();
  const stemTop = new THREE.Vector3();

  function updateLabels(act: number, frame: ArtifactFrame, focal: number) {
    const group = groups[act] ?? [];
    const stem = stems[act];
    const reveal = visibility[act] ?? 0;
    const shown = reveal > 0.001;
    for (const label of group) label.sprite.visible = shown;
    if (stem) stem.lines.visible = shown;
    if (!shown || !group.length) {
      wasVisible[act] = false;
      return;
    }
    const eased = smooth(reveal);
    const { camera, spacing, relief, width, height } = frame;

    for (const label of group) {
      const { def } = label;
      const plateY = (2 - def.layer) * spacing + SURFACE_Y;
      const scale = def.relief ? (relief[def.layer] ?? 1) : 1;
      label.anchor.set(def.anchor[0], plateY + def.anchor[1] * scale, def.anchor[2]);
      const lift = def.rise ? def.lift * easeOut(reveal) : def.lift * (0.75 + 0.25 * eased);
      label.center.copy(label.anchor);
      label.center.y += lift + label.height / 2;

      scratch.copy(label.center).applyMatrix4(camera.matrixWorldInverse);
      label.pixelsPerUnit = focal / Math.max(-scratch.z, 0.05);
      scratch.copy(label.center).project(camera);
      label.sx = (scratch.x * width) / 2;
      label.sy = (scratch.y * height) / 2;
      label.sw = label.width * label.pixelsPerUnit;
      label.sh = label.height * label.pixelsPerUnit;
    }
    resolveOverlaps(group, width / 2);

    const follow = wasVisible[act] ? 1 - Math.exp(-frame.delta * 10) : 1;
    wasVisible[act] = true;
    for (const label of group) {
      label.up += (label.targetUp - label.up) * follow;
      label.right += (label.targetRight - label.right) * follow;
      label.sprite.position.copy(label.center).addScaledVector(camUp, label.up).addScaledVector(camRight, label.right);
      label.sprite.scale.set(label.width, label.height, 1);
      label.material.opacity = eased;
      if (stem) {
        stemTop.copy(label.sprite.position).addScaledVector(camUp, -label.height / 2);
        stem.positions.setXYZ(label.slot * 2, label.anchor.x, label.anchor.y, label.anchor.z);
        stem.positions.setXYZ(label.slot * 2 + 1, stemTop.x, stemTop.y, stemTop.z);
      }
    }
    if (stem) {
      stem.positions.needsUpdate = true;
      stem.material.opacity = 0.75 * eased;
    }
  }

  function updateCards(frame: ArtifactFrame, focal: number) {
    const reveal = visibility[4] ?? 0;
    const shown = reveal > 0.001;
    for (const card of cards) card.mesh.visible = shown;
    if (!shown) return;
    const { camera, spacing, time, width } = frame;
    const eased = smooth(reveal);
    const rise = easeOut(reveal);

    flatRight.set(camRight.x, 0, camRight.z);
    if (flatRight.lengthSq() < 1e-6) flatRight.set(1, 0, 0);
    flatRight.normalize();

    // Never wider than the canvas: shrink the pair if the viewport is narrow.
    scratch.set(0, -spacing, 0).applyMatrix4(camera.matrixWorldInverse);
    const pixelsPerUnit = focal / Math.max(-scratch.z, 0.05);
    const gap = 0.24;
    const fit = Math.min(1, (width - 28) / ((2 * cardWidth + 2 * gap) * pixelsPerUnit));
    const w = cardWidth * fit;
    const h = w / CARD_ASPECT;
    const baseY = -2 * spacing + SURFACE_Y;

    cards.forEach((card, index) => {
      const side = index === 0 ? -1 : 1;
      const offset = (w / 2 + gap) * side;
      const bob = Math.sin(time * 0.9 + side) * 0.02 * rise;
      card.mesh.position.set(flatRight.x * offset, baseY + 0.16 + h / 2 - (1 - rise) * 0.4 + bob, flatRight.z * offset);
      card.mesh.quaternion.copy(camera.quaternion);
      // A slight fan: each card's inner edge turns back toward the beam.
      card.mesh.rotateY(-side * 0.1 * eased);
      card.mesh.scale.set(w, h, 1);
      card.material.opacity = eased;
    });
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

    // 02 Parse: pin footprints share the pins' reveal.
    const parse = smooth(visibility[1] ?? 0);
    pinAnchors.visible = parse > 0.001;
    for (const material of pinMaterials) material.opacity = parse;

    camera.updateMatrixWorld();
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const focal = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    for (let act = 1; act <= 3; act++) updateLabels(act, frame, focal);
    updateCards(frame, focal);
  }

  function dispose() {
    disposed = true;
    for (const texture of textures) texture.dispose();
    for (const label of labels) label.material.dispose();
  }

  return {
    /** Flat page for the Perceive plate's surface group. */
    pageSurface: page.surface,
    /** Scan bar for the Perceive plate group (not the relief-scaled surface). */
    scanBar: page.scanBar,
    /** Pin footprints for the Parse plate group. */
    pinAnchors,
    /** World-space labels, stems and code cards for the sculpture root. */
    overlay,
    update,
    dispose,
  };
}
