import { LAYER_FOCUS_PROGRESS, layerIndexFromProgress } from "./choreography";
import { SENSORY_STORY_LAYERS } from "./layers";
import type { StoryAct } from "./types";

/**
 * Editorial copy for the five acts of the perception story. Segments wrapped
 * in backticks render as inline code (JetBrains Mono); everything else is
 * Inter. Metrics describe an illustrative site, and the overlay says so.
 */
export const STORY_ACTS = [
  {
    layer: SENSORY_STORY_LAYERS[0],
    headline: "Most agents never run your JavaScript.",
    metric: { value: "17%", label: "of the page copy reaches a crawler without JavaScript" },
  },
  {
    layer: SENSORY_STORY_LAYERS[1],
    headline: "Crawler rules decide who gets in.",
    metric: { value: "404", label: "on `/llms.txt`, so agents get no index to start from" },
  },
  {
    layer: SENSORY_STORY_LAYERS[2],
    headline: "Landmarks beat div soup.",
    metric: { value: "84%", label: "semantic landmarks instead of nested `<div>` wrappers" },
  },
  {
    layer: SENSORY_STORY_LAYERS[3],
    headline: "Facts an answer engine can cite.",
    metric: { value: "4", label: "verified entities: Organization, Product, Offer and JSON-LD" },
  },
  {
    layer: SENSORY_STORY_LAYERS[4],
    headline: "From diagnosis to a shippable fix.",
    metric: { value: "96/100", label: "Agent-Ready once the Fix-Pack ships" },
  },
] as const;

export type StoryActContent = (typeof STORY_ACTS)[number];

/** Act for a 0..1 progress value (thresholds shared with the WebGL choreography). */
export function actFromProgress(progress: number): StoryAct {
  return Math.max(0, Math.min(4, layerIndexFromProgress(progress))) as StoryAct;
}

/** Progress at which an act's framing settles (where an act jump lands). */
export function actFocusProgress(act: StoryAct): number {
  return LAYER_FOCUS_PROGRESS[act] ?? 0;
}

export { splitInlineCode } from "@/lib/utils/inline-code";
