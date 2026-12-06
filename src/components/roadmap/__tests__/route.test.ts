import { describe, expect, it } from "vitest";
import { ROADMAP_PHASES } from "../phases";
import { createRoute, monotoneSpline, ROUTE, stationZ, type RoutePose } from "../route";
import { createTimeline, timelineFromPhases, type RoadmapTimeline } from "../timeline";

const REAL = timelineFromPhases(ROADMAP_PHASES);
const SIZES = [1, 2, 4, 6, 9, 12];
const synthetic = (count: number): RoadmapTimeline =>
  createTimeline(Array.from({ length: count }, (_, index) => ({ beats: 1 + (index * 3) % 6 })));
/** Framing distances per unit radius, from a wide desktop to a narrow phone. */
const FITS = [3.2, 4.1, 5.6];
const RADIUS = 3.3;
const radii = (timeline: RoadmapTimeline) => timeline.phases.map(() => RADIUS);
const pose = (): RoutePose => ({ px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, reach: 0 });
const sweep = (steps = 3000) => Array.from({ length: steps + 1 }, (_, index) => index / steps);

describe("monotoneSpline", () => {
  it("passes through its knots and holds its ends", () => {
    const curve = monotoneSpline([0, 1, 2, 4], [0, 3, 3.5, 10]);
    expect(curve(0)).toBe(0);
    expect(curve(1)).toBeCloseTo(3, 12);
    expect(curve(2)).toBeCloseTo(3.5, 12);
    expect(curve(4)).toBe(10);
    expect(curve(-5)).toBe(0);
    expect(curve(9)).toBe(10);
  });

  it("never overshoots between two knots", () => {
    // A fast run into a slow stretch: a plain Catmull-Rom would dip back here.
    const curve = monotoneSpline([0, 1, 1.1, 5, 5.1, 6], [0, 30, 30.5, 31, 60, 61]);
    let previous = curve(0);
    for (let x = 0; x <= 6; x += 0.005) {
      const value = curve(x);
      expect(value).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = value;
    }
    const flat = monotoneSpline([0, 1, 2, 3], [0, 5, 5, 0]);
    for (let x = 1; x <= 2; x += 0.05) expect(flat(x)).toBeCloseTo(5, 9);
  });

  it("degrades gracefully without enough knots", () => {
    expect(monotoneSpline([], [])(0.3)).toBe(0);
    expect(monotoneSpline([0.5], [7])(0.9)).toBe(7);
  });
});

describe("expedition route", () => {
  it("only ever travels forward down the road, at any framing distance", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      const route = createRoute(timeline, radii(timeline));
      for (const fit of FITS) {
        const out = pose();
        let previous = Infinity;
        for (const progress of sweep()) {
          route.sample(progress, fit, 1, out);
          expect(out.pz).toBeLessThanOrEqual(previous + 1e-6);
          previous = out.pz;
        }
      }
    }
  });

  it("moves without jumps, and looks without snapping, across every chapter boundary", () => {
    for (const timeline of [REAL, synthetic(1), synthetic(9)]) {
      const route = createRoute(timeline, radii(timeline));
      const out = pose();
      route.sample(0, 4.1, 1, out);
      let before = { ...out };
      let heading = Math.atan2(out.tx - out.px, out.pz - out.tz);
      let pitch = Math.atan2(out.ty - out.py, out.pz - out.tz);
      const steps = 6000;
      for (let step = 1; step <= steps; step++) {
        route.sample(step / steps, 4.1, 1, out);
        expect(Math.hypot(out.px - before.px, out.py - before.py, out.pz - before.pz)).toBeLessThan(0.35);
        const nextHeading = Math.atan2(out.tx - out.px, out.pz - out.tz);
        const nextPitch = Math.atan2(out.ty - out.py, out.pz - out.tz);
        expect(Math.abs(nextHeading - heading)).toBeLessThan(0.02);
        expect(Math.abs(nextPitch - pitch)).toBeLessThan(0.02);
        heading = nextHeading;
        pitch = nextPitch;
        before = { ...out };
      }
    }
  });

  it("frames each exhibit at its fitting distance while its deliverables play", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      const route = createRoute(timeline, radii(timeline));
      for (const fit of FITS) {
        const out = pose();
        timeline.phases.forEach((phase, index) => {
          const dwell = route.dwell(index, fit);
          expect(dwell).toBeCloseTo(Math.min(ROUTE.maxDwell, RADIUS * fit), 9);
          for (let beat = 0; beat <= 20; beat++) {
            const progress = phase.beatFrom + ((phase.beatTo - phase.beatFrom) * beat) / 20;
            route.sample(progress, fit, 1, out);
            // The eye rests on the exhibit's centre, at the framing distance give or take the slow dolly.
            expect(out.tx).toBe(0);
            expect(out.ty).toBeCloseTo(0, 6);
            expect(out.tz).toBeCloseTo(stationZ(index), 6);
            const distance = Math.hypot(out.px, out.pz - stationZ(index));
            expect(distance).toBeLessThanOrEqual(dwell + ROUTE.pushIn + 1e-6);
            expect(distance).toBeGreaterThanOrEqual(dwell - ROUTE.pushOut - 1e-6);
            // It drifts around the exhibit, never more than the orbit allows.
            expect(Math.abs(Math.atan2(out.px, out.pz - stationZ(index)))).toBeLessThanOrEqual(ROUTE.orbit + 1e-6);
          }
        });
      }
    }
  });

  it("leaves through the centre of each exhibit exactly at its pass", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      const route = createRoute(timeline, radii(timeline));
      const out = pose();
      timeline.phases.forEach((phase, index) => {
        route.sample(phase.pass, 4.1, 1, out);
        expect(out.px).toBeCloseTo(0, 6);
        expect(out.py).toBeCloseTo(0, 6);
        expect(out.pz).toBeCloseTo(stationZ(index), 6);
        // By then the eye is already well down the road.
        expect(out.tz).toBeLessThan(stationZ(index) - ROUTE.gap * 0.4);
        route.sample(phase.end, 4.1, 1, out);
        expect(out.pz).toBeCloseTo(stationZ(index) - ROUTE.past, 6);
        expect(out.px).toBeCloseTo(0, 6);
      });
    }
  });

  it("opens high above the road and ends still moving out over the frontier", () => {
    const route = createRoute(REAL, radii(REAL));
    const start = route.sample(0, 4.1, 1, pose());
    expect(start.py).toBeCloseTo(ROUTE.eyeY + ROUTE.introRise, 9);
    expect(start.pz).toBeCloseTo(route.dwell(0, 4.1) + ROUTE.introBack, 9);
    expect(start.py).toBeGreaterThan(ROUTE.floorY + 4);

    const lastZ = stationZ(REAL.count - 1);
    const nearEnd = route.sample(0.995, 4.1, 1, pose());
    const end = route.sample(1, 4.1, 1, pose());
    expect(end.pz).toBeCloseTo(lastZ - ROUTE.past - ROUTE.exitGlide, 9);
    expect(end.pz).toBeLessThan(nearEnd.pz);
    expect(end.py).toBeCloseTo(ROUTE.eyeY + ROUTE.exitRise, 9);
    // The road goes on: the eye rests far beyond the last exhibit, looking down the plain.
    expect(end.tz).toBeLessThan(end.pz - ROUTE.lookAhead * 0.5);
    expect(end.ty).toBeLessThan(end.py);
  });

  it("stays above the plain and on the road when the drift is switched off", () => {
    const route = createRoute(REAL, radii(REAL));
    const out = pose();
    for (const progress of sweep(1500)) {
      route.sample(progress, 5.6, 1, out);
      expect(out.py).toBeGreaterThan(ROUTE.floorY + 1.5);
      route.sample(progress, 5.6, 0, out);
      expect(Math.abs(out.px)).toBe(0);
    }
  });

  it("re-spaces itself for any number of milestones", () => {
    for (const count of SIZES) {
      const timeline = synthetic(count);
      const route = createRoute(timeline);
      const end = route.sample(1, 4, 1, pose());
      expect(end.pz).toBeCloseTo(stationZ(count - 1) - ROUTE.past - ROUTE.exitGlide, 9);
      // Without radii every exhibit counts as radius 1, clamped to the closest framing distance.
      expect(route.dwell(count - 1, 4)).toBe(ROUTE.minDwell);
    }
    const none = createRoute(createTimeline([]));
    const out = none.sample(0.5, 4, 1, pose());
    expect(Number.isFinite(out.pz)).toBe(true);
    expect(none.sample(1, 4, 1, pose()).pz).toBeLessThan(none.sample(0, 4, 1, pose()).pz);
  });

  it("keeps a framed exhibit clear of its neighbours on the road", () => {
    // The farthest framing distance still leaves the previous exhibit behind the camera.
    expect(ROUTE.maxDwell + ROUTE.pushIn).toBeLessThan(ROUTE.gap - ROUTE.past);
    expect(ROUTE.minDwell).toBeGreaterThan(ROUTE.pushOut);
  });
});
