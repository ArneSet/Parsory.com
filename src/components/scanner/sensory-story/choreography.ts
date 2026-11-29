/**
 * Scroll choreography shared by the DOM narrative and the WebGL stack.
 * Pure math with no three.js import, so it is safe for the main bundle.
 *
 *   0.00 -> 0.12  compact luminous website card
 *   0.12 -> 0.30  the card explodes along Y into five glass strata
 *   0.30 -> 1.00  focus steps 01 -> 05 (layer 01 also owns the intro)
 */

export const STORY_LAYER_COUNT = 5;
export const COMPACT_END = 0.12;
export const EXPLODE_END = 0.3;

/** Progress at which each layer takes focus. */
export const LAYER_STARTS = [0, 0.36, 0.52, 0.68, 0.84] as const;

/** Where the step rail scrolls to: mid-segment, with the stack fully exploded. */
export const LAYER_FOCUS_PROGRESS = [0.33, 0.44, 0.6, 0.76, 0.92] as const;

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function layerIndexFromProgress(progress: number): number {
  let index = 0;
  for (let i = 1; i < LAYER_STARTS.length; i++) {
    if (progress >= (LAYER_STARTS[i] ?? 1)) index = i;
  }
  return index;
}

/** Continuous rail position 0..4 — node i is reached exactly when layer i starts. */
export function railPositionFromProgress(progress: number): number {
  const index = layerIndexFromProgress(progress);
  if (index >= STORY_LAYER_COUNT - 1) return STORY_LAYER_COUNT - 1;
  const start = LAYER_STARTS[index] ?? 0;
  const end = LAYER_STARTS[index + 1] ?? 1;
  return index + clamp01((progress - start) / (end - start));
}

/** Eased 0..1 explosion amount (cubic in-out). */
export function explodeFromProgress(progress: number): number {
  const t = clamp01((progress - COMPACT_END) / (EXPLODE_END - COMPACT_END));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
