import { lerp } from "@/components/three/sensory/frame";

/**
 * Cinematic framings, one per chapter, sampled continuously along the
 * story's focus position (0..4). Angles in radians; `distance` scales the
 * distance that fits the stack to the canvas; `focusWeight` pulls the look
 * target toward the focused stratum.
 */
export interface CameraShot {
  azimuth: number;
  elevation: number;
  distance: number;
  focusWeight: number;
  fov: number;
}

/** Crane view down onto the compact website slab, before it opens. */
export const ESTABLISHING_SHOT: CameraShot = {
  azimuth: 0.5,
  elevation: 0.8,
  distance: 1.0,
  focusWeight: 0,
  fov: 30,
};

export const CHAPTER_SHOTS: readonly CameraShot[] = [
  // 01 Perceive — 3/4 establishing crane as the slab opens into five plates.
  { azimuth: 0.6, elevation: 0.5, distance: 1.0, focusWeight: 0.3, fov: 30 },
  // 02 Parse — dolly in with a lateral sweep across the discovery pillars.
  { azimuth: 0.9, elevation: 0.42, distance: 0.84, focusWeight: 0.45, fov: 30 },
  // 03 Structure — low architectural elevation over the extruded landmarks.
  { azimuth: 0.42, elevation: 0.24, distance: 0.9, focusWeight: 0.5, fov: 29 },
  // 04 Extract — orbit around the entity wafers (sweeps on into act 05).
  { azimuth: 1.06, elevation: 0.36, distance: 0.88, focusWeight: 0.45, fov: 30 },
  // 05 Understand — wide pullback: the laser ignites, outputs fan forward.
  { azimuth: 0.36, elevation: 0.28, distance: 1.04, focusWeight: 0.2, fov: 34 },
];

/** Azimuth the act-05 output cards are composed for. */
export const FINALE_AZIMUTH = CHAPTER_SHOTS[CHAPTER_SHOTS.length - 1]?.azimuth ?? 0.36;

function mixShot(a: CameraShot, b: CameraShot, t: number, out: CameraShot): CameraShot {
  out.azimuth = lerp(a.azimuth, b.azimuth, t);
  out.elevation = lerp(a.elevation, b.elevation, t);
  out.distance = lerp(a.distance, b.distance, t);
  out.focusWeight = lerp(a.focusWeight, b.focusWeight, t);
  out.fov = lerp(a.fov, b.fov, t);
  return out;
}

const scratch: CameraShot = { ...ESTABLISHING_SHOT };

/**
 * Framing for a continuous focus position, blended from the establishing
 * crane shot while the slab is still compact (explode < 1).
 */
export function sampleShot(focusPosition: number, explode: number, out: CameraShot): CameraShot {
  const last = CHAPTER_SHOTS.length - 1;
  const position = Math.min(Math.max(focusPosition, 0), last);
  const floor = Math.floor(position);
  const from = CHAPTER_SHOTS[floor] ?? ESTABLISHING_SHOT;
  const to = CHAPTER_SHOTS[Math.min(floor + 1, last)] ?? from;
  mixShot(from, to, position - floor, scratch);
  return mixShot(ESTABLISHING_SHOT, scratch, explode, out);
}
