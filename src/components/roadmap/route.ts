import { stopFromProgress, type RoadmapTimeline } from "./timeline";

/**
 * The expedition's road and the camera's flight along it, as plain numbers.
 * The exhibits stand on one straight road that runs out to the horizon (-z),
 * `ROUTE.gap` apart. For each milestone the camera flies up, settles at the
 * distance where the exhibit fills the free part of the frame, drifts around
 * it while its deliverables play, then leaves through its centre.
 *
 * Everything is generated from the timeline, so the flight adapts to however
 * many milestones there are. No three.js here: the rig copies the pose.
 */
export const ROUTE = {
  /** World units between neighbouring exhibits. */
  gap: 36,
  /** Height of the obsidian plain; exhibits are centred on y = 0. */
  floorY: -3.7,
  /** Eye height while an exhibit is framed: a little under its centre, so the horizon sits low. */
  eyeY: -0.8,
  /** How far beyond an exhibit's plane the camera is when the next chapter takes over. */
  past: 5,
  /** The slow dolly while the beats play: from this far outside the framing distance to this far inside. */
  pushIn: 1.6,
  pushOut: 1.0,
  /** Half-angle of the drift around a framed exhibit, in radians. */
  orbit: 0.16,
  /** The establishing shot: how far back and how high the flight starts. */
  introBack: 15,
  introRise: 3.4,
  /** The exit: how far the camera glides on past the last exhibit, and how high it climbs. */
  exitGlide: 30,
  exitRise: 2.1,
  /** Where the eye rests once there is no exhibit left to look at: this far down the road, this far down. */
  lookAhead: 40,
  exitDip: 1.1,
  /** Limits of the framing distance. */
  minDwell: 6,
  maxDwell: 26,
} as const;

export interface RoutePose {
  /** Eye. */
  px: number;
  py: number;
  pz: number;
  /** Look-at point. */
  tx: number;
  ty: number;
  tz: number;
  /** Distance down the road to the next exhibit's plane (to the eye's resting point once none is left). */
  reach: number;
}

/** World z of an exhibit's plane. */
export function stationZ(index: number): number {
  return -index * ROUTE.gap;
}

/**
 * Shape-preserving cubic through (x, y) knots (Fritsch-Carlson): it passes
 * through every knot and never overshoots between two of them, so a monotone
 * list of knots yields a monotone curve. `xs` must be strictly increasing.
 */
export function monotoneSpline(xs: readonly number[], ys: readonly number[]): (x: number) => number {
  const count = Math.min(xs.length, ys.length);
  if (count === 0) return () => 0;
  if (count === 1) return () => ys[0] ?? 0;
  const x = xs.slice(0, count);
  const y = ys.slice(0, count);
  const slopes: number[] = [];
  for (let i = 0; i < count - 1; i++) slopes.push(((y[i + 1] ?? 0) - (y[i] ?? 0)) / ((x[i + 1] ?? 0) - (x[i] ?? 0)));
  const tangents: number[] = [slopes[0] ?? 0];
  for (let i = 1; i < count - 1; i++) {
    const before = slopes[i - 1] ?? 0;
    const after = slopes[i] ?? 0;
    if (before * after <= 0) {
      tangents.push(0);
    } else {
      const h0 = (x[i] ?? 0) - (x[i - 1] ?? 0);
      const h1 = (x[i + 1] ?? 0) - (x[i] ?? 0);
      const w0 = 2 * h1 + h0;
      const w1 = h1 + 2 * h0;
      tangents.push((w0 + w1) / (w0 / before + w1 / after));
    }
  }
  tangents.push(slopes[count - 2] ?? 0);

  return (at: number) => {
    const first = x[0] ?? 0;
    const last = x[count - 1] ?? 0;
    if (at <= first) return y[0] ?? 0;
    if (at >= last) return y[count - 1] ?? 0;
    let low = 0;
    let high = count - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if ((x[mid] ?? 0) <= at) low = mid;
      else high = mid;
    }
    const h = (x[high] ?? 0) - (x[low] ?? 0);
    const t = (at - (x[low] ?? 0)) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * (y[low] ?? 0) +
      (t3 - 2 * t2 + t) * h * (tangents[low] ?? 0) +
      (-2 * t3 + 3 * t2) * (y[high] ?? 0) +
      (t3 - t2) * h * (tangents[high] ?? 0)
    );
  };
}

export interface Route {
  /**
   * The camera pose at a scroll progress. `fit` is the distance, per unit of
   * exhibit radius, at which an exhibit fills the free part of the frame;
   * `drift` scales the orbit around a framed exhibit (0 keeps the eye on the road).
   */
  sample(progress: number, fit: number, drift: number, out: RoutePose): RoutePose;
  /** The distance at which exhibit `index` is framed for this `fit`. */
  dwell(index: number, fit: number): number;
}

/**
 * The flight over a timeline. `radii[i]` is the radius of exhibit i's
 * composition; a missing entry counts as 1.
 */
export function createRoute(timeline: RoadmapTimeline, radii: readonly number[] = []): Route {
  const { count, phases, exitStart } = timeline;
  const last = Math.max(count - 1, 0);
  const lastZ = stationZ(last);
  const dwell = (index: number, fit: number) =>
    Math.min(ROUTE.maxDwell, Math.max(ROUTE.minDwell, (radii[index] ?? 1) * fit));

  /* Knots that do not depend on the framing distance. */
  const orbitAt: number[] = [0];
  const orbitTo: number[] = [0];
  const heightAt: number[] = [0];
  const heightTo: number[] = [ROUTE.eyeY + ROUTE.introRise];
  const aimAt: number[] = [0];
  const aimZ: number[] = [stationZ(0)];
  const aimY: number[] = [0];
  phases.forEach((phase, index) => {
    // The drift alternates sides, so consecutive exhibits are not seen from the same quarter.
    const side = index % 2 === 0 ? 1 : -1;
    orbitAt.push(phase.beatFrom, phase.beatTo, phase.pass, phase.end);
    orbitTo.push(-side * ROUTE.orbit, side * ROUTE.orbit, 0, 0);
    // Through the exhibit at the height of its centre, then back down to eye level.
    heightAt.push(phase.beatFrom, phase.beatTo, phase.pass, phase.end);
    heightTo.push(ROUTE.eyeY, ROUTE.eyeY * 0.75, 0, ROUTE.eyeY * 0.5);
    // The eye stays on the exhibit while it plays, then runs ahead to the next one.
    aimAt.push(phase.beatTo, phase.end);
    aimZ.push(stationZ(index), index < last ? stationZ(index + 1) : lastZ - ROUTE.lookAhead);
    aimY.push(0, index < last ? 0 : -ROUTE.exitDip);
  });
  orbitAt.push(1);
  orbitTo.push(0);
  heightAt.push(1);
  heightTo.push(ROUTE.eyeY + ROUTE.exitRise);
  aimAt.push(1);
  aimZ.push(lastZ - ROUTE.lookAhead - ROUTE.exitGlide);
  aimY.push(-ROUTE.exitDip);
  const orbit = monotoneSpline(orbitAt, orbitTo);
  const height = monotoneSpline(heightAt, heightTo);
  const aimDepth = monotoneSpline(aimAt, aimZ);
  const aimHeight = monotoneSpline(aimAt, aimY);

  /* The road coordinate depends on the framing distance: rebuilt when `fit` changes. */
  const roadAt: number[] = [0];
  phases.forEach((phase) => roadAt.push(phase.beatFrom, phase.beatTo, phase.pass, phase.end));
  roadAt.push(1);
  let roadFit = Number.NaN;
  let road: (progress: number) => number = () => 0;
  const roadFor = (fit: number) => {
    if (Math.abs(fit - roadFit) < 1e-4) return road;
    const roadTo: number[] = [stationZ(0) + dwell(0, fit) + ROUTE.introBack];
    phases.forEach((_, index) => {
      const z = stationZ(index);
      const distance = dwell(index, fit);
      roadTo.push(z + distance + ROUTE.pushIn, z + distance - ROUTE.pushOut, z, z - ROUTE.past);
    });
    roadTo.push(lastZ - ROUTE.past - ROUTE.exitGlide);
    road = monotoneSpline(roadAt, roadTo);
    roadFit = fit;
    return road;
  };

  function sample(progress: number, fit: number, drift: number, out: RoutePose): RoutePose {
    const p = Math.min(1, Math.max(0, progress));
    const onRoad = roadFor(fit)(p);
    // Whichever exhibit holds the stage is the centre of the drift; past its plane the eye is back on the road.
    const owner = Math.min(last, Math.max(0, stopFromProgress(timeline, p)));
    const centre = stationZ(owner);
    const ahead = onRoad - centre;
    const angle = ahead > 0 && p < exitStart ? orbit(p) * drift : 0;
    out.px = ahead > 0 ? ahead * Math.sin(angle) : 0;
    out.py = height(p);
    out.pz = ahead > 0 ? centre + ahead * Math.cos(angle) : onRoad;
    out.tx = 0;
    out.ty = aimHeight(p);
    out.tz = aimDepth(p);
    // Through its plane, the next exhibit down the road is the one ahead.
    out.reach = ahead > 0 ? ahead : owner < last ? onRoad - stationZ(owner + 1) : ROUTE.lookAhead;
    return out;
  }

  return { sample, dwell };
}
