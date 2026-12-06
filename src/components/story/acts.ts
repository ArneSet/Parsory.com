import { ACT_FOCUS_PROGRESS, actIndexFromProgress, STORY_ACT_COUNT } from "./choreography";
import { SENSORY_STORY_LAYERS, type SensoryStoryLayer } from "./layers";
import type { StoryAct, StoryMovementId } from "./types";

/** One end of a stat line: a figure, and (for counted figures) what it counts. */
export interface StoryStatPoint {
  value: string;
  label?: string;
}

/**
 * "from -> to" figure under an act. `line` places both ends on the 2px stat
 * line as 0..1 fractions (from <= to): the bright segment is what agents get
 * today, the dim extension what they could get.
 */
export interface StoryStat {
  from: StoryStatPoint;
  to: StoryStatPoint;
  line: readonly [from: number, to: number];
}

export interface StoryActContent {
  /** Two-digit act number, "01" to "08". */
  index: string;
  id: string;
  name: string;
  movement: StoryMovementId;
  accent: string;
  /** The glass plate this act lights. Movement II plays below the stack and has none. */
  layer?: SensoryStoryLayer;
  headline: string;
  /** One plain sentence. Backticks mark inline code (JetBrains Mono). */
  sentence: string;
  stat: StoryStat;
}

/** The two movements, and the acts (first to last, inclusive) each one spans. */
export const STORY_MOVEMENTS = [
  { id: "audit", label: "Audit", first: 0, last: 4 },
  { id: "deploy", label: "Deploy", first: 5, last: 7 },
] as const satisfies ReadonlyArray<{ id: StoryMovementId; label: string; first: StoryAct; last: StoryAct }>;

export type StoryMovement = (typeof STORY_MOVEMENTS)[number];

const [perceive, protocols, structure, extract, diagnose] = SENSORY_STORY_LAYERS;

/** An audit act takes its number, name and accent from the plate it lights. */
function onPlate(layer: SensoryStoryLayer) {
  return { index: layer.index, id: layer.id, name: layer.name, movement: "audit", accent: layer.accent, layer } as const;
}

/**
 * Editorial copy for the eight acts: a counter, a headline and one sentence
 * with a single stat line, nothing else. Movement I audits what a machine
 * perceives, one glass plate per act; Movement II compiles that into a kit,
 * a hosted MCP surface and an ambient view. The figures describe one example
 * domain (the story intro says so).
 */
export const STORY_ACTS = [
  {
    ...onPlate(perceive),
    headline: "See what survives without JavaScript.",
    sentence: "Parsory fetches raw HTTP and headless Chromium side by side, exposing copy that exists only after hydration.",
    stat: { from: { value: "17%", label: "raw HTML" }, to: { value: "100%", label: "rendered DOM" }, line: [0.17, 1] },
  },
  {
    ...onPlate(protocols),
    headline: "Speak every open agent protocol.",
    sentence:
      "`robots.txt`, `Content-Signal`, `/llms.txt`, RFC 8288 `Link`, an API Catalog and an MCP Server Card say what agents may do.",
    stat: { from: { value: "1/6", label: "open protocols" }, to: { value: "6/6", label: "with the kit" }, line: [1 / 6, 1] },
  },
  {
    ...onPlate(structure),
    headline: "Turn div soup into structure.",
    sentence: "Semantic landmarks like `<main>`, `<nav>` and `<article>` give the page a shape machines can navigate.",
    stat: { from: { value: "28%", label: "semantic clarity" }, to: { value: "96%", label: "with landmarks" }, line: [0.28, 0.96] },
  },
  {
    ...onPlate(extract),
    headline: "Extract facts agents can quote.",
    sentence: "A Schema.org `@graph` links Organization, WebSite, Product and a verified Offer price.",
    stat: { from: { value: "0", label: "verified entities" }, to: { value: "4", label: "in the @graph" }, line: [0, 1] },
  },
  {
    ...onPlate(diagnose),
    headline: "Know why agents skip you.",
    sentence: "A deterministic 3-pillar diagnosis scores Perception, Structure and Operability and names every blind spot.",
    stat: { from: { value: "34/100", label: "today" }, to: { value: "96/100", label: "agent-ready" }, line: [0.34, 0.96] },
  },
  {
    index: "06",
    id: "compile",
    name: "Compile",
    movement: "deploy",
    accent: "#D96B96",
    headline: "Compile a Headless Kit for any host.",
    sentence: "Ten SHA-256 verified files drop into Vercel, Shopify, WordPress, AWS or any host with zero CDN lock-in.",
    stat: { from: { value: "0", label: "drop-in files" }, to: { value: "10", label: "SHA-256 verified" }, line: [0, 1] },
  },
  {
    index: "07",
    id: "deploy",
    name: "Deploy",
    movement: "deploy",
    accent: "#FF8A3D",
    headline: "Open the second door.",
    sentence:
      "Your human storefront stays untouched while one click opens `/api/surface/<domain>/mcp` for Claude, ChatGPT and Copilot.",
    stat: { from: { value: "0", label: "live MCP tools" }, to: { value: "4", label: "in 10 seconds" }, line: [0, 1] },
  },
  {
    index: "08",
    id: "ambient",
    name: "Ambient",
    movement: "deploy",
    accent: "#E6E9F5",
    headline: "Built for the post-browser era.",
    sentence: "Smart glasses, voice agents and ambient UIs perceive your service and quote its verified offer live.",
    stat: { from: { value: "Browser-only" }, to: { value: "Ambient-ready" }, line: [0.34, 1] },
  },
] as const satisfies ReadonlyArray<StoryActContent>;

/** Minimal act counter, e.g. "01 — Perceive". */
export function actCounter(act: Pick<StoryActContent, "index" | "name">): string {
  return `${act.index} — ${act.name}`;
}

/** The movement an act belongs to. */
export function movementOfAct(act: StoryAct): StoryMovement {
  return STORY_MOVEMENTS.find((movement) => act >= movement.first && act <= movement.last) ?? STORY_MOVEMENTS[0];
}

/** Splits a headline at sentence boundaries so each sentence starts a new line. */
export function headlineLines(headline: string): string[] {
  return headline.split(/(?<=[.!?])\s+/).filter(Boolean);
}

/**
 * The exact strings the headline renders, one per line. Every line but the
 * last keeps a trailing space: each line is its own block element, and
 * without it the DOM text would read "One click.A live MCP server." to
 * crawlers, screen readers and copy and paste. The space collapses at the
 * end of its block, so nothing changes on screen.
 */
export function headlineSegments(headline: string): string[] {
  const lines = headlineLines(headline);
  return lines.map((line, index) => (index < lines.length - 1 ? `${line} ` : line));
}

/** Act for a 0..1 progress value (thresholds shared with the WebGL choreography). */
export function actFromProgress(progress: number): StoryAct {
  return Math.max(0, Math.min(STORY_ACT_COUNT - 1, actIndexFromProgress(progress))) as StoryAct;
}

/** Progress at which an act's framing settles (where an act jump lands). */
export function actFocusProgress(act: StoryAct): number {
  return ACT_FOCUS_PROGRESS[act] ?? 0;
}

/**
 * Scrubber rail geometry, in rem: the pitch of its ticks and the extra gap
 * that sets Movement II apart from Movement I.
 */
export const RAIL_METRICS = { tick: 2.5, movementGap: 1.75 } as const;

/** Distance of act `index`'s tick from the first tick, in rem. */
export function railTickOffset(index: number): number {
  const gaps = STORY_MOVEMENTS.filter((movement) => movement.first > 0 && index >= movement.first).length;
  return index * RAIL_METRICS.tick + gaps * RAIL_METRICS.movementGap;
}

/** Length of the rail from its first tick to its last, in rem. */
export const RAIL_LENGTH = railTickOffset(STORY_ACT_COUNT - 1);

/**
 * 0..1 fill of the grouped rail for a continuous act position (0..7): the
 * fill meets every tick exactly where that act's framing settles, and
 * crosses the gap between the movements while the camera does.
 */
export function railFraction(position: number): number {
  const clamped = Math.max(0, Math.min(STORY_ACT_COUNT - 1, position));
  const index = Math.min(Math.floor(clamped), STORY_ACT_COUNT - 2);
  const from = railTickOffset(index);
  const to = railTickOffset(index + 1);
  return (from + (to - from) * (clamped - index)) / RAIL_LENGTH;
}

export { splitInlineCode } from "@/lib/utils/inline-code";
