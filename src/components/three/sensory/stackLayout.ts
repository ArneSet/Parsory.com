/**
 * Geometry of the 5-layer glass stack. The procedural plate patterns (GLSL)
 * are generated from these same values, so etched footprints always sit
 * exactly under their 3D artifacts.
 *
 * Coordinates are plate-local (x, z) in world units; -z is the far edge.
 */

export const PLATE = {
  halfX: 1.45,
  halfZ: 1.0,
  radius: 0.2,
  thickness: 0.055,
  /** Extra quad around each plate that carries the additive halo. */
  haloMargin: 0.45,
} as const;

/** Draw order: bottom stratum first so translucent glass composites back to front. */
export const RENDER_ORDER = {
  underglow: 0,
  stratum: (index: number) => 10 + (4 - index) * 10,
  beam: 80,
  labels: 90,
} as const;

export type PlanePoint = readonly [x: number, z: number];

/* ---------------------------- 02 Parse --------------------------------- */

/*
 * "/" fans out to robots.txt, /llms.txt (missing) and the sitemap. robots and
 * llms are spread along the camera's screen-right axis (+x, -z) so their
 * labels never stack on top of each other.
 */
export const DISCOVERY_NODES = {
  root: [0.25, -0.62],
  robots: [0.35, 0.02],
  llms: [1.05, -0.3],
  sitemap: [0.95, 0.45],
  page: [0.32, 0.62],
} as const satisfies Record<string, PlanePoint>;

/* --------------------------- 03 Structure ------------------------------ */

export interface LandmarkBlock {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  /** Elevation of the block's base (sections sit on top of <main>). */
  base: number;
}

export const LANDMARK_BLOCKS: readonly LandmarkBlock[] = [
  { x: 0, z: -0.72, width: 2.5, depth: 0.26, height: 0.16, base: 0 }, // <header>
  { x: -0.3, z: 0.14, width: 1.98, depth: 1.18, height: 0.05, base: 0 }, // <main>
  { x: -0.78, z: 0.14, width: 0.82, depth: 0.96, height: 0.3, base: 0.05 }, // <section>
  { x: 0.17, z: 0.14, width: 0.82, depth: 0.96, height: 0.42, base: 0.05 }, // <article>
  { x: 1.05, z: 0.14, width: 0.5, depth: 1.18, height: 0.22, base: 0 }, // <aside>
];

/* ---------------------------- 04 Extract ------------------------------- */

export interface EntityNode {
  label: string;
  x: number;
  z: number;
  /** Height the node floats above its plate. */
  lift: number;
  size: number;
}

const ORGANIZATION: EntityNode = { label: "Organization", x: -0.72, z: -0.34, lift: 0.38, size: 0.12 };
const PRODUCT: EntityNode = { label: "Product", x: 0.6, z: -0.46, lift: 0.44, size: 0.095 };
const PRICING: EntityNode = { label: "Pricing", x: 0.86, z: 0.44, lift: 0.34, size: 0.09 };
const SCHEMA: EntityNode = { label: "Schema", x: -0.36, z: 0.54, lift: 0.4, size: 0.09 };

export const ENTITY_NODES = [ORGANIZATION, PRODUCT, PRICING, SCHEMA] as const;

export const ENTITY_LINKS = [
  [ORGANIZATION, PRODUCT],
  [ORGANIZATION, SCHEMA],
  [PRODUCT, PRICING],
  [SCHEMA, PRICING],
] as const;

/* ------------------------------ Labels --------------------------------- */

export interface StackLabel {
  text: string;
  x: number;
  y: number;
  z: number;
  /** Overrides the layer accent (e.g. a missing /llms.txt reads as danger). */
  accent?: string;
}

export const STRATUM_LABELS: Readonly<Record<number, readonly StackLabel[]>> = {
  1: [
    { text: "robots.txt", x: DISCOVERY_NODES.robots[0], y: 0.3, z: DISCOVERY_NODES.robots[1] },
    { text: "/llms.txt", x: DISCOVERY_NODES.llms[0], y: 0.24, z: DISCOVERY_NODES.llms[1], accent: "#F43F5E" },
  ],
  2: [
    { text: "<header>", x: 0.62, y: 0.36, z: -0.72 },
    { text: "<main>", x: -0.3, y: 0.2, z: 0.78 },
    { text: "<section>", x: -0.78, y: 0.58, z: 0.14 },
  ],
  3: ENTITY_NODES.map((node) => ({
    text: node.label,
    x: node.x,
    y: node.lift + 0.22,
    z: node.z,
  })),
};
