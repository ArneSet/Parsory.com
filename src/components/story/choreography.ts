/**
 * Scroll choreography shared by the DOM narrative, the scrubber rail and the
 * WebGL scene. Pure math with no three.js import, so it is safe for the main
 * bundle and for server components.
 *
 * One pinned runway, two movements, eight acts:
 *
 *   Movement I   Audit    acts 01-05   the five glass plates, one act each
 *   Movement II  Deploy   acts 06-08   the open stage below the stack
 *
 *   0.0000 -> 0.1563   the compact website slab opens into five strata (act 01)
 *   0.4875 -> 0.5475   plates 01-04 gather into a deck and clear the
 *                      baseplate, which reads the verdict (act 05)
 *   0.5850 -> 0.6750   the break: the beam fires down, the stack folds back
 *                      into its slab and the camera follows the beam out
 *   0.6375 -> 1.0000   acts 06-08 at two stations along the beam: the kit,
 *                      then the hosted surface on the stage floor
 *
 * Plates and acts are separate counts on purpose: the stack stays five
 * layers (STORY_LAYER_COUNT, LAYER_*) however many acts the story has
 * (STORY_ACT_COUNT, ACT_*). Each act gets 12.5% of the pinned scroll
 * distance, the first a little more; the camera settles at an act's focus
 * point and travels between them.
 */

/** Glass plates in the audit stack. */
export const STORY_LAYER_COUNT = 5;
/** Narrative acts in the story: five on the plates, three on the open stage. */
export const STORY_ACT_COUNT = 8;

/** Progress at which each act takes over the narrative. */
export const ACT_STARTS = [0, 0.1375, 0.2625, 0.3875, 0.5125, 0.6375, 0.7625, 0.8875] as const;

/** Where an act click scrolls to: the act's settled camera framing. */
export const ACT_FOCUS_PROGRESS = [0.1, 0.2, 0.325, 0.45, 0.575, 0.7, 0.825, 0.95] as const;

/** The plates' share of the timeline: acts 01-05, one plate each. */
export const LAYER_STARTS = [0, 0.1375, 0.2625, 0.3875, 0.5125] as const;
export const LAYER_FOCUS_PROGRESS = [0.1, 0.2, 0.325, 0.45, 0.575] as const;

/** Progress at which Movement II (act 06) takes over from the audit. */
export const MOVEMENT_BREAK = ACT_STARTS[STORY_LAYER_COUNT];

/** The compact slab holds until COMPACT_END and is fully open by EXPLODE_END. */
export const COMPACT_END = 0.025;
export const EXPLODE_END = 0.125;

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** Smootherstep: zero velocity *and* acceleration at both ends. */
function smootherstep(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Smooth 0..1 ramp while `progress` crosses from `from` to `to`. */
function ramp(progress: number, from: number, to: number): number {
  return smoothstep01((progress - from) / (to - from));
}

function indexFromStarts(starts: readonly number[], progress: number): number {
  let index = 0;
  for (let i = 1; i < starts.length; i++) {
    if (progress >= (starts[i] ?? 1)) index = i;
  }
  return index;
}

/**
 * Continuous position along a list of focus points: it eases out of one
 * framing and settles into the next, so it is at rest exactly where a reader
 * stops and never snaps at a border.
 */
function positionFromFocusPoints(points: readonly number[], progress: number): number {
  const last = points.length - 1;
  if (progress <= (points[0] ?? 0)) return 0;
  if (progress >= (points[last] ?? 1)) return last;
  for (let i = 0; i < last; i++) {
    const from = points[i] ?? 0;
    const to = points[i + 1] ?? 1;
    if (progress <= to) return i + smootherstep((progress - from) / (to - from));
  }
  return last;
}

/* --------------------------------- Acts ---------------------------------- */

/** Act (0..7) that owns the narrative at `progress`. */
export function actIndexFromProgress(progress: number): number {
  return indexFromStarts(ACT_STARTS, progress);
}

/** Continuous act position 0..7 keyed to the act focus points (the rail fill). */
export function actPositionFromProgress(progress: number): number {
  return positionFromFocusPoints(ACT_FOCUS_PROGRESS, progress);
}

/** 0..1 fill of act `index` on a segmented scrubber. */
export function chapterFillFromProgress(progress: number, index: number): number {
  const start = ACT_STARTS[index] ?? 1;
  const end = ACT_STARTS[index + 1] ?? 1;
  return clamp01((progress - start) / Math.max(end - start, 1e-6));
}

/* ------------------------------ Glass plates ------------------------------ */

/** Plate (0..4) in focus at `progress`; the baseplate keeps it through Movement II. */
export function layerIndexFromProgress(progress: number): number {
  return indexFromStarts(LAYER_STARTS, progress);
}

/** Continuous plate focus 0..4 keyed to the plates' focus points. */
export function focusPositionFromProgress(progress: number): number {
  return positionFromFocusPoints(LAYER_FOCUS_PROGRESS, progress);
}

/** Eased 0..1 explosion amount (cubic in-out). */
export function explodeFromProgress(progress: number): number {
  const t = clamp01((progress - COMPACT_END) / (EXPLODE_END - COMPACT_END));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Vertical gap of the compact website slab, and of the open stack. */
const SLAB_SPACING = 0.25;
const OPEN_SPACING = 0.97;

/** Vertical gap between neighbouring glass plates of the open stack, in world units. */
export function stackSpacingFromProgress(progress: number): number {
  return SLAB_SPACING + (OPEN_SPACING - SLAB_SPACING) * smoothstep01(progress / 0.15625);
}

/** 0..1 focus energy of plate `index` for a continuous focus position (1 = in focus). */
export function layerEnergyFromFocus(index: number, focusPosition: number): number {
  return 1 - smoothstep01(Math.abs(index - focusPosition));
}

/** Vertical scale of a plate's relief artifacts: flat while dormant, full height in focus. */
export function layerReliefFromEnergy(energy: number): number {
  return 0.12 + 0.88 * energy;
}

/**
 * The audit's own 0..1 clock, for everything that plays across Movement I as
 * a whole (particle lock-on, beam ignition, the stack's haze). It reaches 1
 * as the break begins and holds there.
 */
export const AUDIT_CLOCK_SPAN = 0.625;

export function auditClockFromProgress(progress: number): number {
  return clamp01(progress / AUDIT_CLOCK_SPAN);
}

/* ------------------------- The verdict and the break ----------------------- */

/** Centre of the gathered deck, and the gap between its four plates. */
const DECK_CENTER_Y = 1.42;
const DECK_SPACING = 0.3;

/**
 * 0..1: plates 01-04 lift into a tight deck for act 05, leaving the
 * baseplate a clear hall in which the verdict stands.
 */
export function stackGatherFromProgress(progress: number): number {
  return ramp(progress, 0.4875, 0.5475);
}

/** 0..1: the whole stack folds back into the compact slab it opened from. */
export function stackCollapseFromProgress(progress: number): number {
  return ramp(progress, 0.602, 0.665);
}

/** World y of plate `index` (0 = top, 4 = baseplate). */
export function stackLayerY(index: number, progress: number): number {
  const open = (2 - index) * stackSpacingFromProgress(progress);
  const deck = DECK_CENTER_Y + (1.5 - index) * DECK_SPACING;
  const gathered = index < STORY_LAYER_COUNT - 1 ? open + (deck - open) * stackGatherFromProgress(progress) : open;
  const slab = (2 - index) * SLAB_SPACING;
  return gathered + (slab - gathered) * stackCollapseFromProgress(progress);
}

/** 1 while the stack is on stage, 0 once the camera has left it behind. */
export function stackPresenceFromProgress(progress: number): number {
  return 1 - ramp(progress, 0.655, 0.7);
}

/** 0..1: how far the beam has fired from the baseplate down to the stage floor. */
export function beamReachFromProgress(progress: number): number {
  return ramp(progress, 0.585, 0.632);
}

/** 0..1 across the whole break: the stack's light drains into the beam and out onto the stage. */
export function breakthroughFromProgress(progress: number): number {
  return clamp01((progress - 0.585) / (0.675 - 0.585));
}

/** 0..1 bloom as the camera passes through the beam's light, peaking mid-break. */
export function flareFromProgress(progress: number): number {
  const t = (progress - 0.632) / 0.021;
  return Math.exp(-t * t);
}

/** 0..1 presence of the open stage (its horizon, floor and dust). */
export function stageFromProgress(progress: number): number {
  return ramp(progress, 0.616, 0.68);
}

/* -------------------------------- Stations -------------------------------- */

/** Where the kit array floats, where the hosted surface stands, and the floor under it. */
export const KIT_STATION_Y = -10;
export const DEPLOY_STATION_Y = -20;
export const STAGE_FLOOR_Y = DEPLOY_STATION_Y - 1.9;

/**
 * World y of the station the camera is framing: the stack at 0, then down
 * the beam to the kit and on to the hosted surface. Each descent eases in
 * and out, so the camera is at rest on every station.
 */
export function stationYFromProgress(progress: number): number {
  const toKit = smootherstep((progress - 0.602) / 0.07);
  const toDeploy = smootherstep((progress - 0.744) / 0.068);
  return KIT_STATION_Y * toKit + (DEPLOY_STATION_Y - KIT_STATION_Y) * toDeploy;
}

/**
 * 0..1: the ten kit files materialise around the beam. They wait for the
 * camera to arrive, so the array prints where it will hang instead of
 * sweeping past the copy on the way down.
 */
export function kitPrintFromProgress(progress: number): number {
  return ramp(progress, 0.654, 0.68);
}

/** Scroll window for the pure scroll-scrubbed SHA-256 verification sweep. */
export const KIT_VERIFY_START = 0.68;
export const KIT_VERIFY_END = 0.732;

/** Progress window over which the verified files fold into the beam and ride it into the core. */
export const KIT_DROP_START = 0.738;
export const KIT_DROP_END = 0.808;

/**
 * 0..1: pure scroll-scrubbed SHA-256 verification pass across all ten kit
 * files (linear so every file gets an equal share of scroll travel; no timer).
 */
export function kitVerifiedFromProgress(progress: number): number {
  return clamp01((progress - KIT_VERIFY_START) / (KIT_VERIFY_END - KIT_VERIFY_START));
}

/**
 * 0..1: the verified files fold into the beam and ride it smoothly alongside
 * the descending camera all the way into the hosted MCP core on the floor.
 */
export function kitDropFromProgress(progress: number): number {
  return ramp(progress, KIT_DROP_START, KIT_DROP_END);
}

/**
 * 0..1: the hosted core, still dormant, shows at the foot of the beam as the
 * first verified files descend toward it. The rest of the set arrives around it.
 */
export function coreWakeFromProgress(progress: number): number {
  return ramp(progress, 0.768, 0.798);
}

/**
 * 0..1: the hosted surface's set (storefront, second door, agents) comes
 * into view. It waits until the camera has all but landed on the stage
 * floor, for the same reason the kit does.
 */
export function surfaceArriveFromProgress(progress: number): number {
  return ramp(progress, 0.796, 0.818);
}

/**
 * 0..1: the horizon line of the stage floor. The kit hangs in open space
 * without one; it rises with the hosted surface, once the camera is low
 * enough for it to sit above the copy.
 */
export function horizonFromProgress(progress: number): number {
  return ramp(progress, 0.798, 0.822);
}

/**
 * Timed performances: each one starts when the scrubbed progress enters its
 * window and resets when it leaves, so it replays on every visit.
 */
export const STAGE_CUES = {
  /** One click: the hosted MCP core ignites as the last kit files arrive and stays live. */
  ignite: [0.806, 1.01],
  /** The optical HUD comes into focus as act 08 takes over. */
  ambient: [0.8875, 1.01],
} as const satisfies Record<string, readonly [from: number, to: number]>;

export function inCue(progress: number, cue: readonly [from: number, to: number]): boolean {
  return progress >= cue[0] && progress < cue[1];
}
