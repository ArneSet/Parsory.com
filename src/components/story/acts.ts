import { LAYER_FOCUS_PROGRESS, layerIndexFromProgress } from "./choreography";
import { SENSORY_STORY_LAYERS, type SensoryStoryLayer } from "./layers";
import type { StoryAct } from "./types";

/** One end of a stat line: a figure plus what it counts. */
export interface StoryStatPoint {
  value: string;
  label: string;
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
  layer: SensoryStoryLayer;
  headline: string;
  /** One plain sentence. Backticks mark inline code (JetBrains Mono). */
  sentence: string;
  stat: StoryStat;
}

/**
 * Editorial copy for the five acts: a counter, a headline and one sentence
 * with a single stat line, nothing else. Together they tell one story end to
 * end, from the raw HTTP response to a live hosted MCP surface. The figures
 * describe one example domain (the story intro says so).
 */
export const STORY_ACTS = [
  {
    layer: SENSORY_STORY_LAYERS[0],
    headline: "See what survives without JavaScript.",
    sentence: "Parsory fetches raw HTTP and headless Chromium side by side, exposing copy that exists only after hydration.",
    stat: { from: { value: "17%", label: "raw HTML" }, to: { value: "100%", label: "rendered DOM" }, line: [0.17, 1] },
  },
  {
    layer: SENSORY_STORY_LAYERS[1],
    headline: "Speak every open agent protocol.",
    sentence: "Crawler rules, `Content-Signal`, RFC 8288 `Link` headers and an MCP Server Card tell agents what they may do.",
    stat: { from: { value: "1/6", label: "open protocols" }, to: { value: "6/6", label: "with the kit" }, line: [1 / 6, 1] },
  },
  {
    layer: SENSORY_STORY_LAYERS[2],
    headline: "Turn div soup into verified facts.",
    sentence: "Semantic landmarks, a Schema.org `@graph` and verified Offer prices replace guesswork with facts.",
    stat: { from: { value: "0", label: "verified entities" }, to: { value: "4", label: "in the @graph" }, line: [0, 1] },
  },
  {
    layer: SENSORY_STORY_LAYERS[3],
    headline: "Compile a Headless Kit for any host.",
    sentence: "Ten SHA-256 verified files, `llms.txt` to `mcp-server-starter.ts`, drop into any host with zero CDN lock-in.",
    stat: { from: { value: "0", label: "drop-in files" }, to: { value: "10", label: "SHA-256 verified" }, line: [0, 1] },
  },
  {
    layer: SENSORY_STORY_LAYERS[4],
    headline: "One click. A live MCP server.",
    sentence: "Claude, ChatGPT, Copilot and ambient HUDs call `/api/surface/<domain>/mcp` live, storefront untouched.",
    stat: { from: { value: "0", label: "live MCP tools" }, to: { value: "4", label: "in 10 seconds" }, line: [0, 1] },
  },
] as const satisfies ReadonlyArray<StoryActContent>;

/** Minimal act counter, e.g. "01 — Perceive". */
export function actCounter(act: Pick<StoryActContent, "layer">): string {
  return `${act.layer.index} — ${act.layer.name}`;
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
  return Math.max(0, Math.min(4, layerIndexFromProgress(progress))) as StoryAct;
}

/** Progress at which an act's framing settles (where an act jump lands). */
export function actFocusProgress(act: StoryAct): number {
  return LAYER_FOCUS_PROGRESS[act] ?? 0;
}

export { splitInlineCode } from "@/lib/utils/inline-code";
