import type { PillSpec } from "./artifactTextures";
import { DEPLOY_STATION_Y, KIT_STATION_Y } from "./choreography";
import type { LabelDef } from "./productArtifacts";

/*
 * Layout of Movement II, the open stage below the audit stack. Two stations
 * hang on the beam: the kit array (act 06) and, on the stage floor, the
 * hosted surface (acts 07 and 08). Everything here is measured from its
 * station's origin on the beam axis, in the same world units as the stack.
 *
 * Pure numbers and no three.js: the WebGL stage, the callout layout and the
 * tests all read the same values.
 */

export type StationId = "kit" | "deploy";

/** World y of each station's origin. */
export const STATION_Y = { kit: KIT_STATION_Y, deploy: DEPLOY_STATION_Y } as const satisfies Record<StationId, number>;

const MIST = "#E6E9F5";
const GRAPHITE = "#9BA3B3";
const INDIGO = "#6A5CFF";
const KIT = "#D96B96";
const MINT = "#34D399";

/* ------------------------------ 06 Compile ------------------------------- */

/** The ten files of the Headless Kit, in the order the kit lists them. */
export const KIT_FILE_COUNT = 10;
export const KIT_COLUMNS = 5;
/** World size of one file blueprint. */
export const KIT_CARD = { width: 1.0, height: 1.38 } as const;

export interface KitCardPlacement {
  x: number;
  y: number;
  z: number;
  /** Turn about the vertical axis, toward the camera. */
  yaw: number;
}

/**
 * Two rows of five around the beam, on a shallow arc that opens toward the
 * camera; the lower row hangs a little nearer, so the rows part as the
 * camera drifts.
 */
export function kitCardPlacement(index: number, isMobile: boolean): KitCardPlacement {
  const column = index % KIT_COLUMNS;
  const row = Math.floor(index / KIT_COLUMNS);
  const offset = column - (KIT_COLUMNS - 1) / 2;
  return {
    x: offset * (isMobile ? 1.2 : 1.27),
    y: row === 0 ? 0.84 : -0.84,
    z: 0.95 + 0.14 * offset * offset + (row === 0 ? 0 : 0.3),
    yaw: -offset * 0.085,
  };
}

/** The array breathes as one body, so its callouts ride along. */
export function kitFloatY(time: number): number {
  return 0.045 * Math.sin(time * 0.55);
}

/**
 * Files that carry a callout: [card, pill]. A card's number is its place in
 * the kit's own file list. The four corners of the array, so the pills frame it.
 */
export const KIT_CALLOUTS: ReadonlyArray<readonly [card: number, spec: PillSpec]> = [
  [0, { text: "llms.txt", accent: KIT }],
  [4, { text: "mcp-server-starter.ts", accent: KIT }],
  [5, { text: "markdown-middleware.ts", accent: KIT }],
  [9, { text: "MANIFEST.sha256", accent: MINT, suffix: { kind: "check" } }],
];

/* ------------------------------- 07 Deploy -------------------------------- */

/** Native size of the page wireframe (the storefront is the same drawing, standing up). */
export const STOREFRONT_SIZE = { width: 4.44, height: 2.6 } as const;

/** The agents the hosted surface answers, in the order their filaments light. */
export const AGENTS = ["Claude", "ChatGPT", "Copilot"] as const;

export interface DeployLayout {
  /** The human storefront: centre, turn toward the stage, and scale of the page wireframe. */
  storefront: { x: number; y: number; z: number; yaw: number; scale: number };
  /** The second door: a frame of the storefront's own size around the hosted core. */
  door: { width: number; height: number };
  /** The endpoint plaque under the door: where it floats, and its width while the doors are on stage. */
  plaque: { y: number; z: number; width: number };
  /** Rest position of each agent's receiver node. */
  nodes: ReadonlyArray<readonly [x: number, y: number, z: number]>;
  /** Width of the optical pane in act 08; the plaque under it grows to match. */
  paneWidth: number;
}

const DESKTOP_DEPLOY: DeployLayout = {
  storefront: { x: -3.15, y: 0, z: -0.9, yaw: 0.2, scale: 0.64 },
  door: { width: STOREFRONT_SIZE.width * 0.64, height: STOREFRONT_SIZE.height * 0.64 },
  plaque: { y: -1.6, z: 0.5, width: 3.8 },
  nodes: [
    [2.35, 1.2, -0.6],
    [3.15, 0.1, 0.3],
    [2.5, -1.05, 1.1],
  ],
  paneWidth: 4.4,
};

// Portrait: the storefront steps back and to the left, the agents arc above the door.
const MOBILE_DEPLOY: DeployLayout = {
  storefront: { x: -2.25, y: 0, z: -0.7, yaw: 0.2, scale: 0.42 },
  door: { width: STOREFRONT_SIZE.width * 0.52, height: STOREFRONT_SIZE.height * 0.52 },
  plaque: { y: -1.5, z: 0.5, width: 4.4 },
  nodes: [
    [-1.2, 1.75, -0.3],
    [0.25, 2.2, 0.2],
    [1.45, 1.6, 0.5],
  ],
  paneWidth: 5.6,
};

export function deployLayout(isMobile: boolean): DeployLayout {
  return isMobile ? MOBILE_DEPLOY : DESKTOP_DEPLOY;
}

/** Radius of an agent's receiver ring. */
export const AGENT_NODE_RADIUS = 0.2;

/** Where agent `index`'s node is at `time`: its rest position plus a slow orbit. */
export function agentNodePosition(
  index: number,
  time: number,
  isMobile: boolean,
  out: [x: number, y: number, z: number] = [0, 0, 0],
): [x: number, y: number, z: number] {
  const rest = deployLayout(isMobile).nodes[index] ?? [0, 0, 0];
  out[0] = rest[0] + 0.07 * Math.cos(time * 0.5 + index * 2.1);
  out[1] = rest[1] + 0.08 * Math.sin(time * 0.62 + index * 1.7);
  out[2] = rest[2] + 0.05 * Math.sin(time * 0.41 + index);
  return out;
}

/* ------------------------------- Callouts --------------------------------- */

/** Callouts of acts 06 and 07, measured from their station. Act 08 is the pane alone. */
export function stageLabelDefs(isMobile: boolean): LabelDef[] {
  const onStage = { layer: -1, relief: false, rise: true, ceiling: false } as const;
  const half = KIT_CARD.height / 2;

  const kit = KIT_CALLOUTS.map(([card, spec]): LabelDef => {
    const { x, y, z } = kitCardPlacement(card, isMobile);
    const below = card >= KIT_COLUMNS;
    // The pills are wider than the files: they stand over the inner half of the corner
    // files, so they reach into the array instead of out past its sides.
    const inward = -Math.sign(x) * KIT_CARD.width * 0.42;
    return {
      ...onStage, act: 5, station: "kit", floats: true, below, lift: 0.1, spec,
      anchor: [x + inward, below ? y - half : y + half, z],
    };
  });

  const { storefront, nodes } = deployLayout(isMobile);
  const storefrontTop = storefront.y + (STOREFRONT_SIZE.height * storefront.scale) / 2;
  const deploy: LabelDef[] = [
    {
      ...onStage, act: 6, station: "deploy", lift: 0.1,
      anchor: [storefront.x, storefrontTop, storefront.z],
      spec: { text: "Storefront", accent: MIST, suffix: { kind: "text", text: "untouched", color: GRAPHITE } },
    },
    ...AGENTS.map((name, agent): LabelDef => {
      const [x, y, z] = nodes[agent] ?? [0, 0, 0];
      return {
        ...onStage, act: 6, station: "deploy", agent, lift: 0.1,
        anchor: [x, y + AGENT_NODE_RADIUS, z],
        spec: { text: name, accent: INDIGO },
      };
    }),
  ];
  return [...kit, ...deploy];
}
