/**
 * Scroll choreography shared by the DOM narrative, the scrubber rail and the
 * WebGL stack. Pure math with no three.js import, so it is safe for the main
 * bundle and for server components.
 *
 *   0.00 -> 0.04  compact website slab (a breath, then it opens)
 *   0.04 -> 0.20  the slab explodes along Y into five glass strata
 *   0.00 -> 1.00  chapters 01 -> 05 (chapter 01 also owns the explosion)
 *
 * Each chapter gets ~20% of the pinned scroll distance; the camera holds its
 * framing around the chapter's focus point and travels between them.
 */

export const STORY_LAYER_COUNT = 5;
export const COMPACT_END = 0.04;
export const EXPLODE_END = 0.2;

/** Progress at which each chapter takes over the narrative. */
export const LAYER_STARTS = [0, 0.22, 0.42, 0.62, 0.82] as const;

/** Where a chapter click scrolls to: the chapter's settled camera framing. */
export const LAYER_FOCUS_PROGRESS = [0.16, 0.32, 0.52, 0.72, 0.92] as const;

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

/** 0..1 fill of chapter `index` on the scrubber rail. */
export function chapterFillFromProgress(progress: number, index: number): number {
  const start = LAYER_STARTS[index] ?? 1;
  const end = LAYER_STARTS[index + 1] ?? 1;
  return clamp01((progress - start) / Math.max(end - start, 1e-6));
}

/** Smootherstep: zero velocity *and* acceleration at both ends. */
function smootherstep(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/**
 * Continuous camera position 0..4 keyed to the chapter focus points: it
 * eases out of one framing and settles into the next, so the camera is at
 * rest exactly where a reader stops — and never snaps at chapter borders.
 */
export function focusPositionFromProgress(progress: number): number {
  const first = LAYER_FOCUS_PROGRESS[0];
  const last = LAYER_FOCUS_PROGRESS[LAYER_FOCUS_PROGRESS.length - 1] ?? 1;
  if (progress <= first) return 0;
  if (progress >= last) return STORY_LAYER_COUNT - 1;
  for (let i = 0; i < STORY_LAYER_COUNT - 1; i++) {
    const from = LAYER_FOCUS_PROGRESS[i] ?? 0;
    const to = LAYER_FOCUS_PROGRESS[i + 1] ?? 1;
    if (progress <= to) return i + smootherstep((progress - from) / (to - from));
  }
  return STORY_LAYER_COUNT - 1;
}

/** Eased 0..1 explosion amount (cubic in-out). */
export function explodeFromProgress(progress: number): number {
  const t = clamp01((progress - COMPACT_END) / (EXPLODE_END - COMPACT_END));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** Vertical gap between neighbouring glass plates of the live stack, in world units. */
export function stackSpacingFromProgress(progress: number): number {
  return 0.25 + 0.72 * smoothstep01(progress / 0.25);
}

/** 0..1 focus energy of plate `index` for a continuous focus position (1 = in focus). */
export function layerEnergyFromFocus(index: number, focusPosition: number): number {
  return 1 - smoothstep01(Math.abs(index - focusPosition));
}

/** Vertical scale of a plate's relief artifacts: flat while dormant, full height in focus. */
export function layerReliefFromEnergy(energy: number): number {
  return 0.12 + 0.88 * energy;
}
