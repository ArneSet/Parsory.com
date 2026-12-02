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
 * Editorial copy for the five acts of the perception story: a counter, a
 * headline and one sentence with a single stat line, nothing else. The
 * figures describe an example scan (the story intro says so).
 */
export const STORY_ACTS = [
  {
    layer: SENSORY_STORY_LAYERS[0],
    headline: "See what survives without JavaScript.",
    sentence: "Most AI crawlers never run your scripts, so copy rendered in the browser is invisible to them.",
    stat: { from: { value: "17%", label: "raw HTML" }, to: { value: "100%", label: "rendered DOM" }, line: [0.17, 1] },
  },
  {
    layer: SENSORY_STORY_LAYERS[1],
    headline: "Allow search bots. Guard your data.",
    sentence: "Your `robots.txt` decides who may read you: open public pages to answer engines, keep private routes closed.",
    stat: { from: { value: "2/5", label: "AI crawlers allowed" }, to: { value: "5/5", label: "with explicit rules" }, line: [0.4, 1] },
  },
  {
    layer: SENSORY_STORY_LAYERS[2],
    headline: "Turn div soup into clear hierarchy.",
    sentence: "Agents find content through landmarks and headings, not through layers of nested `<div>` wrappers.",
    stat: { from: { value: "1/5", label: "key landmarks" }, to: { value: "5/5", label: "after the fix" }, line: [0.2, 1] },
  },
  {
    layer: SENSORY_STORY_LAYERS[3],
    headline: "Give agents verified facts, not guesses.",
    sentence: "JSON-LD states your company, products and prices as facts an answer engine can quote.",
    stat: { from: { value: "0", label: "verified entities" }, to: { value: "4", label: "in JSON-LD" }, line: [0, 1] },
  },
  {
    layer: SENSORY_STORY_LAYERS[4],
    headline: "Ship a clean manifest in one click.",
    sentence: "Download a Fix-Pack with your `llms.txt`, JSON-LD and robots patch, generated from the scan.",
    stat: { from: { value: "41", label: "Agent-Ready score" }, to: { value: "96", label: "with the Fix-Pack" }, line: [0.41, 0.96] },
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

/** Act for a 0..1 progress value (thresholds shared with the WebGL choreography). */
export function actFromProgress(progress: number): StoryAct {
  return Math.max(0, Math.min(4, layerIndexFromProgress(progress))) as StoryAct;
}

/** Progress at which an act's framing settles (where an act jump lands). */
export function actFocusProgress(act: StoryAct): number {
  return LAYER_FOCUS_PROGRESS[act] ?? 0;
}

export { splitInlineCode } from "@/lib/utils/inline-code";
