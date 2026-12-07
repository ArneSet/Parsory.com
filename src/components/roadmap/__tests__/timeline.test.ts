import { describe, expect, it } from "vitest";
import { ROADMAP_PHASES } from "../phases";
import {
  beatsShown, createTimeline, exhibitClock, exitFromProgress, FOCUS_BEAT, focusProgress, INTRO_STOP, introFromProgress,
  journeyFromProgress, railPositionFromProgress, runwayHeight, stopFromProgress, storyFromProgress, timelineFromPhases,
  TIMELINE_UNITS, type RoadmapTimeline,
} from "../timeline";

const REAL = timelineFromPhases(ROADMAP_PHASES);
/** Timelines of every size the roadmap could grow or shrink to, with mixed beat counts. */
const SIZES = [1, 2, 3, 5, 6, 7, 9, 12];
const synthetic = (count: number): RoadmapTimeline =>
  createTimeline(Array.from({ length: count }, (_, index) => ({ beats: 1 + (index * 3) % 6, emphasis: index === count - 1 ? 1.5 : 1 })));
const sweep = (steps = 2000) => Array.from({ length: steps + 1 }, (_, index) => index / steps);

describe("roadmap timeline", () => {
  it("gives every milestone its own window, in order, inside the runway", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      expect(timeline.phases).toHaveLength(timeline.count);
      let cursor = 0;
      for (const phase of timeline.phases) {
        expect(phase.start).toBeGreaterThan(cursor - 1e-12);
        expect(phase.beatFrom).toBeGreaterThan(phase.start);
        expect(phase.beatTo).toBeGreaterThan(phase.beatFrom);
        expect(phase.pass).toBeGreaterThan(phase.beatTo);
        expect(phase.end).toBeGreaterThan(phase.pass);
        cursor = phase.end;
      }
      expect(timeline.phases[0]!.start).toBeGreaterThan(0);
      expect(timeline.exitStart).toBeCloseTo(cursor, 12);
      expect(timeline.exitStart).toBeLessThan(1);
      // Neighbours share their boundary: no gap in which no chapter holds the stage.
      timeline.phases.forEach((phase, index) => {
        if (index > 0) expect(phase.start).toBeCloseTo(timeline.phases[index - 1]!.end, 12);
      });
    }
  });

  it("budgets one beat per deliverable and more scroll for an emphasised stage", () => {
    expect(REAL.count).toBe(ROADMAP_PHASES.length);
    REAL.phases.forEach((phase, index) => expect(phase.beats).toBe(ROADMAP_PHASES[index]!.deliverables.length));
    const plain = createTimeline([{ beats: 2 }, { beats: 2 }]);
    const stressed = createTimeline([{ beats: 2 }, { beats: 2, emphasis: 1.5 }]);
    const span = (timeline: RoadmapTimeline, index: number) =>
      (timeline.phases[index]!.end - timeline.phases[index]!.start) * timeline.units;
    expect(span(plain, 0)).toBeCloseTo(span(plain, 1), 9);
    expect(span(stressed, 1)).toBeGreaterThan(span(stressed, 0) * 1.25);
    // Every beat gets the same share of scroll, however many a stage has.
    const mixed = createTimeline([{ beats: 6 }, { beats: 2 }]);
    const perBeat = (index: number) =>
      ((mixed.phases[index]!.beatTo - mixed.phases[index]!.beatFrom) * mixed.units) / mixed.phases[index]!.beats;
    expect(perBeat(0)).toBeCloseTo(TIMELINE_UNITS.beat, 9);
    expect(perBeat(1)).toBeCloseTo(TIMELINE_UNITS.beat, 9);
  });

  it("grows the runway when a milestone is appended and leaves the others in order", () => {
    const appended = timelineFromPhases([...ROADMAP_PHASES, { deliverables: ["one", "two", "three"] }]);
    expect(appended.count).toBe(REAL.count + 1);
    expect(appended.units).toBeGreaterThan(REAL.units);
    expect(runwayHeight(appended, "wide")).toBeGreaterThan(runwayHeight(REAL, "wide"));
    expect(runwayHeight(appended, "compact")).toBeGreaterThan(runwayHeight(REAL, "compact"));
    // The scroll distance of every existing stage is untouched: only its share of the longer runway shrinks.
    REAL.phases.forEach((phase, index) => {
      const grown = appended.phases[index]!;
      expect((grown.end - grown.start) * appended.units).toBeCloseTo((phase.end - phase.start) * REAL.units, 9);
    });
    expect(stopFromProgress(appended, focusProgress(appended, REAL.count))).toBe(REAL.count);
  });

  it("walks the stops in order: intro, every milestone, exit", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      const seen: number[] = [];
      for (const progress of sweep()) {
        const stop = stopFromProgress(timeline, progress);
        if (seen[seen.length - 1] !== stop) seen.push(stop);
      }
      expect(seen).toEqual([INTRO_STOP, ...Array.from({ length: timeline.count }, (_, index) => index), timeline.count]);
    }
  });

  it("survives an empty roadmap", () => {
    const empty = createTimeline([]);
    expect(empty.count).toBe(0);
    expect(stopFromProgress(empty, 0)).toBe(INTRO_STOP);
    expect(stopFromProgress(empty, 1)).toBe(0);
    expect(railPositionFromProgress(empty, 0.5)).toBe(0);
    expect(journeyFromProgress(empty, 0.2)).toBeLessThan(0);
  });

  it("keeps the journey continuous and never running backward", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      let previous = journeyFromProgress(timeline, 0);
      expect(previous).toBeCloseTo(-1, 9);
      for (const progress of sweep(4000)) {
        const journey = journeyFromProgress(timeline, progress);
        expect(journey).toBeGreaterThanOrEqual(previous - 1e-9);
        expect(journey - previous).toBeLessThan(0.05);
        previous = journey;
      }
      expect(previous).toBeCloseTo(timeline.count + 1, 9);
    }
  });
});

describe("exhibit story clock", () => {
  it("runs -1 on approach, one unit per deliverable, then out through the plane", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      timeline.phases.forEach((phase, index) => {
        expect(storyFromProgress(timeline, index, 0)).toBeCloseTo(-1, 9);
        expect(storyFromProgress(timeline, index, phase.beatFrom)).toBeCloseTo(0, 9);
        expect(storyFromProgress(timeline, index, (phase.beatFrom + phase.beatTo) / 2)).toBeCloseTo(phase.beats / 2, 9);
        expect(storyFromProgress(timeline, index, phase.beatTo)).toBeCloseTo(phase.beats, 9);
        expect(storyFromProgress(timeline, index, phase.pass)).toBeCloseTo(phase.beats + 1, 9);
        expect(storyFromProgress(timeline, index, 1)).toBeCloseTo(phase.beats + 2, 9);
      });
    }
  });

  it("is strictly tied to scroll: monotone, continuous and the same both ways", () => {
    for (const timeline of [REAL, synthetic(4)]) {
      timeline.phases.forEach((_, index) => {
        const forward = sweep(3000).map((progress) => storyFromProgress(timeline, index, progress));
        for (let step = 1; step < forward.length; step++) {
          expect(forward[step]!).toBeGreaterThanOrEqual(forward[step - 1]! - 1e-9);
          expect(forward[step]! - forward[step - 1]!).toBeLessThan(0.06);
        }
        const backward = sweep(3000).reverse().map((progress) => storyFromProgress(timeline, index, progress));
        expect(backward.reverse()).toEqual(forward);
      });
    }
  });

  it("starts an exhibit's approach only once the camera is through the one before it", () => {
    REAL.phases.forEach((phase, index) => {
      if (index === 0) return;
      const before = REAL.phases[index - 1]!;
      expect(storyFromProgress(REAL, index, before.pass)).toBeCloseTo(-1, 9);
      expect(storyFromProgress(REAL, index, before.pass + 1e-4)).toBeGreaterThan(-1);
      expect(storyFromProgress(REAL, index, phase.start)).toBeLessThan(0);
    });
  });

  it("lights the deliverables one by one and keeps them lit", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      timeline.phases.forEach((phase, index) => {
        expect(beatsShown(timeline, index, phase.start)).toBe(0);
        expect(beatsShown(timeline, index, phase.beatFrom - 1e-6)).toBe(0);
        expect(beatsShown(timeline, index, phase.beatFrom)).toBe(1);
        for (let beat = 0; beat < phase.beats; beat++) {
          const middle = phase.beatFrom + ((phase.beatTo - phase.beatFrom) * (beat + 0.5)) / phase.beats;
          expect(beatsShown(timeline, index, middle)).toBe(beat + 1);
        }
        expect(beatsShown(timeline, index, phase.beatTo)).toBe(phase.beats);
        expect(beatsShown(timeline, index, phase.end)).toBe(phase.beats);
      });
      expect(beatsShown(timeline, timeline.count, 1)).toBe(0);
      expect(beatsShown(timeline, INTRO_STOP, 0)).toBe(0);
    }
  });

  it("plays each beat ahead of the scroll and rests it complete, without ever starting the next one early", () => {
    for (const beats of [1, 2, 3, 6]) {
      for (let beat = 0; beat < beats; beat++) {
        // Complete where a jump lands, and held there until the next deliverable takes over.
        expect(exhibitClock(beat + FOCUS_BEAT, beats)).toBeCloseTo(beat + 1, 9);
        expect(exhibitClock(beat + (FOCUS_BEAT + 1) / 2, beats)).toBe(beat + 1);
        expect(exhibitClock(beat, beats)).toBe(beat);
        expect(exhibitClock(beat + FOCUS_BEAT / 2, beats)).toBeCloseTo(beat + 0.5, 9);
      }
      // Approach and departure are untouched, and the clock never runs backward or jumps.
      for (const story of [-1, -0.4, 0, beats, beats + 0.5, beats + 2]) expect(exhibitClock(story, beats)).toBe(story);
      const played = sweep(4000).map((t) => exhibitClock(-1 + t * (beats + 3), beats));
      for (let step = 1; step < played.length; step++) {
        expect(played[step]!).toBeGreaterThanOrEqual(played[step - 1]!);
        expect(played[step]! - played[step - 1]!).toBeLessThan(((beats + 3) / 4000 / FOCUS_BEAT) * 1.001);
      }
    }
  });
});

describe("milestone jumps and the rail", () => {
  it("lands every jump inside its own chapter with the first deliverable lit", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      expect(focusProgress(timeline, INTRO_STOP)).toBe(0);
      timeline.phases.forEach((phase, index) => {
        const focus = focusProgress(timeline, index);
        expect(stopFromProgress(timeline, focus)).toBe(index);
        expect(beatsShown(timeline, index, focus)).toBe(1);
        expect(storyFromProgress(timeline, index, focus)).toBeCloseTo(FOCUS_BEAT, 9);
        // The exhibit has finished its first deliverable there, and has not begun the second.
        expect(exhibitClock(storyFromProgress(timeline, index, focus), phase.beats)).toBeCloseTo(1, 9);
        expect(focus).toBeLessThan(phase.beatTo);
      });
      const frontier = focusProgress(timeline, timeline.count);
      expect(stopFromProgress(timeline, frontier)).toBe(timeline.count);
      expect(frontier).toBeLessThan(1);
    }
  });

  it("meets each rail tick exactly where its jump lands and fills evenly between", () => {
    for (const timeline of [REAL, ...SIZES.map(synthetic)]) {
      expect(railPositionFromProgress(timeline, 0)).toBe(0);
      for (let index = 0; index < timeline.count; index++) {
        expect(railPositionFromProgress(timeline, focusProgress(timeline, index))).toBeCloseTo(index, 9);
      }
      expect(railPositionFromProgress(timeline, 1)).toBe(timeline.count - 1);
      let previous = 0;
      for (const progress of sweep()) {
        const position = railPositionFromProgress(timeline, progress);
        expect(position).toBeGreaterThanOrEqual(previous - 1e-9);
        expect(position).toBeLessThanOrEqual(timeline.count - 1 + 1e-9);
        previous = position;
      }
    }
  });

  it("measures the intro and the exit as their own 0..1 spans", () => {
    expect(introFromProgress(REAL, 0)).toBe(0);
    expect(introFromProgress(REAL, REAL.phases[0]!.start)).toBeCloseTo(1, 9);
    expect(introFromProgress(REAL, 0.9)).toBe(1);
    expect(exitFromProgress(REAL, REAL.exitStart)).toBe(0);
    expect(exitFromProgress(REAL, 1)).toBe(1);
    expect(exitFromProgress(REAL, REAL.exitStart / 2)).toBe(0);
  });
});
