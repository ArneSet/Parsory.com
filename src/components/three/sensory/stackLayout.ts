/**
 * Geometry of the 5-layer glass stack. The procedural plate patterns (GLSL)
 * and the static SVG twin are generated from these same values, so etched
 * footprints always sit exactly under their 3D artifacts.
 *
 * Coordinates are plate-local (x, z) in world units; -z is the far edge.
 * No three.js import: safe for server components (IsometricStackArt).
 */

export const PLATE = {
  halfX: 1.45,
  halfZ: 1.0,
  radius: 0.2,
  thickness: 0.055,
  /** Extra quad around each plate that carries the additive halo. */
  haloMargin: 0.45,
} as const;

/*
 * Draw order. Every stack material skips the depth test, so this is a
 * painter's algorithm tuned for a camera above the stack: strata draw bottom
 * (05) to top (01), and each stratum owns a slot of ten orders.
 */
export const STRATUM_SLOT = {
  /** Far side walls, seen through the glass — must not paint over the cap. */
  bandBack: 0,
  cap: 1,
  /** Near side walls hang in front of the cap's edge. */
  bandFront: 2,
  /** Per-layer artifacts use artifact..artifact+5 (sorted where they overlap). */
  artifact: 3,
  /** Laser segment rising from this stratum to the one above it. */
  beam: 9,
} as const;

export const RENDER_ORDER = {
  underglow: 0,
  stratum: (index: number) => 10 + (4 - index) * 10,
  motes: 70,
  outputs: 80,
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

export type DiscoveryNodeId = keyof typeof DISCOVERY_NODES;

/** Contract pillars rising from each discovery node (the missing one is a ghost). */
export const DISCOVERY_PILLARS: ReadonlyArray<{
  node: DiscoveryNodeId;
  height: number;
  width: number;
  missing?: boolean;
}> = [
  { node: "root", height: 0.3, width: 0.085 },
  { node: "robots", height: 0.22, width: 0.07 },
  { node: "llms", height: 0.16, width: 0.07, missing: true },
  { node: "sitemap", height: 0.18, width: 0.065 },
  { node: "page", height: 0.12, width: 0.06 },
];

/** Crawl paths: signal pulses hop between pillar tops along these arcs. */
export const DISCOVERY_LINKS: ReadonlyArray<readonly [DiscoveryNodeId, DiscoveryNodeId]> = [
  ["root", "robots"],
  ["root", "llms"],
  ["root", "sitemap"],
  ["sitemap", "page"],
];

export function pillarHeight(node: DiscoveryNodeId): number {
  return DISCOVERY_PILLARS.find((pillar) => pillar.node === node)?.height ?? 0.1;
}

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

/** Index of <main>: the slab the other landmarks stand on (always drawn first). */
export const LANDMARK_FLOOR_INDEX = 1;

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
const PRODUCT: EntityNode = { label: "Product", x: 0.6, z: -0.46, lift: 0.44, size: 0.1 };
const PRICING: EntityNode = { label: "Pricing", x: 0.86, z: 0.44, lift: 0.34, size: 0.095 };
const SCHEMA: EntityNode = { label: "Schema", x: -0.36, z: 0.54, lift: 0.4, size: 0.095 };

export const ENTITY_NODES = [ORGANIZATION, PRODUCT, PRICING, SCHEMA] as const;

export const ENTITY_LINKS = [
  [ORGANIZATION, PRODUCT],
  [ORGANIZATION, SCHEMA],
  [PRODUCT, PRICING],
  [SCHEMA, PRICING],
] as const;

/* ----------------------------- 05 Deploy -------------------------------- */

/** World size of the floating Generative-UI card (aspect of its texture, 1408 x 840). */
export const OUTPUT_CARD = { width: 2.0, height: 1.193 } as const;

/** World size of the hosted MCP endpoint plaque beneath it (aspect of its texture, 1920 x 136). */
export const OUTPUT_PLAQUE = { width: 2.0, height: 0.142 } as const;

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
    {
      text: "robots.txt",
      x: DISCOVERY_NODES.robots[0],
      y: pillarHeight("robots") + 0.2,
      z: DISCOVERY_NODES.robots[1],
    },
    {
      text: "/llms.txt 404",
      x: DISCOVERY_NODES.llms[0],
      y: pillarHeight("llms") + 0.2,
      z: DISCOVERY_NODES.llms[1],
      accent: "#F43F5E",
    },
  ],
  2: [
    { text: "<header>", x: 0.62, y: 0.36, z: -0.72 },
    { text: "<main>", x: -0.3, y: 0.2, z: 0.78 },
    { text: "<article>", x: 0.17, y: 0.7, z: 0.14 },
  ],
  3: ENTITY_NODES.map((node) => ({
    text: node.label,
    x: node.x,
    y: node.lift + 0.22,
    z: node.z,
  })),
};
