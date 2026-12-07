import { describe, expect, it } from "vitest";
import {
  ACT_FOCUS_PROGRESS,
  ACT_STARTS,
  actIndexFromProgress,
  actPositionFromProgress,
  AUDIT_CLOCK_SPAN,
  auditClockFromProgress,
  beamReachFromProgress,
  breakthroughFromProgress,
  chapterFillFromProgress,
  COMPACT_END,
  coreWakeFromProgress,
  DEPLOY_STATION_Y,
  EXPLODE_END,
  explodeFromProgress,
  flareFromProgress,
  focusPositionFromProgress,
  horizonFromProgress,
  inCue,
  KIT_DROP_END,
  KIT_DROP_START,
  KIT_STATION_Y,
  KIT_VERIFY_END,
  KIT_VERIFY_START,
  kitDropFromProgress,
  kitPrintFromProgress,
  kitVerifiedFromProgress,
  LAYER_FOCUS_PROGRESS,
  LAYER_STARTS,
  layerIndexFromProgress,
  MOVEMENT_BREAK,
  stackCollapseFromProgress,
  stackGatherFromProgress,
  stackLayerY,
  stackPresenceFromProgress,
  STAGE_CUES,
  STAGE_FLOOR_Y,
  stageFromProgress,
  stationYFromProgress,
  STORY_ACT_COUNT,
  STORY_LAYER_COUNT,
  surfaceArriveFromProgress,
} from "../choreography";

const samples = (steps: number) => Array.from({ length: steps + 1 }, (_, i) => i / steps);
const PLATES = [0, 1, 2, 3, 4] as const;
/** Height of a glass plate with its bevels. */
const PLATE_THICKNESS = 0.155;

describe("plates and acts", () => {
  it("keeps the stack at five plates while the story runs eight acts", () => {
    expect(STORY_LAYER_COUNT).toBe(5);
    expect(STORY_ACT_COUNT).toBe(8);
    expect(LAYER_STARTS).toHaveLength(STORY_LAYER_COUNT);
    expect(LAYER_FOCUS_PROGRESS).toHaveLength(STORY_LAYER_COUNT);
    expect(ACT_STARTS).toHaveLength(STORY_ACT_COUNT);
    expect(ACT_FOCUS_PROGRESS).toHaveLength(STORY_ACT_COUNT);
  });

  it("lights one plate per audit act: the plates' timeline is the first five acts", () => {
    expect([...LAYER_STARTS]).toEqual(ACT_STARTS.slice(0, STORY_LAYER_COUNT));
    expect([...LAYER_FOCUS_PROGRESS]).toEqual(ACT_FOCUS_PROGRESS.slice(0, STORY_LAYER_COUNT));
    expect(MOVEMENT_BREAK).toBe(ACT_STARTS[STORY_LAYER_COUNT]);
  });

  it("gives every act the same share of the runway (the first a little more)", () => {
    const spans = ACT_STARTS.map((start, index) => (ACT_STARTS[index + 1] ?? 1) - start);
    for (const span of spans.slice(1, -1)) expect(span).toBeCloseTo(0.125, 10);
    expect(spans[0]).toBeGreaterThan(0.125);
    expect(spans.reduce((sum, span) => sum + span, 0)).toBeCloseTo(1, 10);
  });
});

describe("layerIndexFromProgress", () => {
  it("starts on plate 01 at progress 0 (no initial 01/02 desync)", () => {
    expect(layerIndexFromProgress(0)).toBe(0);
  });

  it("switches exactly at each plate's start and keeps the baseplate through Movement II", () => {
    LAYER_STARTS.forEach((start, index) => {
      expect(layerIndexFromProgress(start)).toBe(index);
      if (index > 0) expect(layerIndexFromProgress(start - 1e-6)).toBe(index - 1);
    });
    for (const progress of [MOVEMENT_BREAK, 0.8, 1]) expect(layerIndexFromProgress(progress)).toBe(STORY_LAYER_COUNT - 1);
  });

  it("puts every focus point inside its own plate's act", () => {
    LAYER_FOCUS_PROGRESS.forEach((focus, index) => {
      expect(layerIndexFromProgress(focus)).toBe(index);
    });
  });
});

describe("actIndexFromProgress", () => {
  it("switches exactly at each act start and ends on act 08", () => {
    ACT_STARTS.forEach((start, index) => {
      expect(actIndexFromProgress(start)).toBe(index);
      if (index > 0) expect(actIndexFromProgress(start - 1e-6)).toBe(index - 1);
    });
    expect(actIndexFromProgress(1)).toBe(STORY_ACT_COUNT - 1);
  });

  it("agrees with the plates for the whole audit", () => {
    for (const progress of samples(2000)) {
      if (progress < MOVEMENT_BREAK) expect(actIndexFromProgress(progress)).toBe(layerIndexFromProgress(progress));
    }
  });

  it("puts every focus point inside its own act", () => {
    ACT_FOCUS_PROGRESS.forEach((focus, index) => {
      expect(actIndexFromProgress(focus)).toBe(index);
    });
  });
});

describe.each([
  { name: "focusPositionFromProgress", position: focusPositionFromProgress, points: LAYER_FOCUS_PROGRESS as readonly number[] },
  { name: "actPositionFromProgress", position: actPositionFromProgress, points: ACT_FOCUS_PROGRESS as readonly number[] },
])("$name", ({ position, points }) => {
  const last = points.length - 1;

  it("rests exactly on each stop at its focus point", () => {
    points.forEach((focus, index) => {
      expect(position(focus)).toBeCloseTo(index, 10);
    });
  });

  it("is clamped to its range and monotonic", () => {
    let previous = -Infinity;
    for (const progress of samples(2000)) {
      const value = position(progress);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(last);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });

  it("never jumps between neighbouring scroll positions (no camera snap)", () => {
    let maxDelta = 0;
    let previous = position(0);
    for (const progress of samples(4000)) {
      const value = position(progress);
      maxDelta = Math.max(maxDelta, Math.abs(value - previous));
      previous = value;
    }
    // A smootherstep segment of width 0.1-0.125 peaks at ~1.875/width per unit progress.
    expect(maxDelta).toBeLessThan(0.006);
  });
});

describe("explodeFromProgress", () => {
  it("holds the compact slab, then opens fully by EXPLODE_END", () => {
    expect(explodeFromProgress(0)).toBe(0);
    expect(explodeFromProgress(COMPACT_END)).toBe(0);
    expect(explodeFromProgress(EXPLODE_END)).toBe(1);
    expect(explodeFromProgress(1)).toBe(1);
  });

  it("is monotonic", () => {
    let previous = -Infinity;
    for (const progress of samples(1000)) {
      const value = explodeFromProgress(progress);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });
});

describe("chapterFillFromProgress", () => {
  it("fills each scrubber segment from its start to the next act start", () => {
    ACT_STARTS.forEach((start, index) => {
      const end = ACT_STARTS[index + 1] ?? 1;
      expect(chapterFillFromProgress(start, index)).toBe(0);
      expect(chapterFillFromProgress(end, index)).toBe(1);
      expect(chapterFillFromProgress((start + end) / 2, index)).toBeCloseTo(0.5, 10);
    });
  });

  it("clamps outside the segment", () => {
    expect(chapterFillFromProgress(0, 3)).toBe(0);
    expect(chapterFillFromProgress(1, 0)).toBe(1);
  });
});

describe("the stack through the audit and the break", () => {
  it("never lets one plate pass through another", () => {
    for (const progress of samples(2000)) {
      for (const index of PLATES.slice(0, -1)) {
        const gap = stackLayerY(index, progress) - stackLayerY(index + 1, progress);
        expect(gap, `plates ${index}/${index + 1} @ ${progress}`).toBeGreaterThan(PLATE_THICKNESS);
      }
    }
  });

  it("opens from the compact slab and folds back into the same slab", () => {
    const slab = PLATES.map((index) => stackLayerY(index, 0));
    expect(slab).toEqual([0.5, 0.25, 0, -0.25, -0.5]);
    PLATES.forEach((index) => expect(stackLayerY(index, 0.7)).toBeCloseTo(slab[index] ?? 0, 10));
  });

  it("keeps the plates evenly spaced for acts 01 to 04", () => {
    for (const focus of LAYER_FOCUS_PROGRESS.slice(1, 4)) {
      expect(stackGatherFromProgress(focus)).toBe(0);
      const gaps = PLATES.slice(0, -1).map((index) => stackLayerY(index, focus) - stackLayerY(index + 1, focus));
      for (const gap of gaps) expect(gap).toBeCloseTo(0.97, 10);
    }
  });

  it("clears a hall over the baseplate for the verdict and leaves the baseplate where it was", () => {
    const verdict = LAYER_FOCUS_PROGRESS[4];
    expect(stackGatherFromProgress(verdict)).toBe(1);
    expect(stackCollapseFromProgress(verdict)).toBe(0);
    expect(stackLayerY(3, verdict) - stackLayerY(4, verdict)).toBeGreaterThan(2.6);
    expect(stackLayerY(4, verdict)).toBeCloseTo(stackLayerY(4, LAYER_FOCUS_PROGRESS[3]), 10);
  });

  it("starts gathering only as act 04 hands over, and starts folding only after the verdict has settled", () => {
    expect(stackGatherFromProgress(LAYER_FOCUS_PROGRESS[3])).toBe(0);
    expect(stackGatherFromProgress(LAYER_STARTS[4])).toBeGreaterThan(0);
    expect(stackCollapseFromProgress(LAYER_FOCUS_PROGRESS[4] + 0.02)).toBe(0);
    expect(stackCollapseFromProgress(ACT_FOCUS_PROGRESS[5])).toBe(1);
  });

  it("is on stage for the whole audit and gone once act 06 has settled", () => {
    for (const progress of samples(1000)) {
      if (progress <= MOVEMENT_BREAK) expect(stackPresenceFromProgress(progress)).toBe(1);
    }
    expect(stackPresenceFromProgress(ACT_FOCUS_PROGRESS[5])).toBe(0);
  });

  it("runs the audit's own clock to 1 exactly as the break begins", () => {
    expect(auditClockFromProgress(0)).toBe(0);
    expect(auditClockFromProgress(AUDIT_CLOCK_SPAN / 2)).toBeCloseTo(0.5, 10);
    expect(auditClockFromProgress(AUDIT_CLOCK_SPAN)).toBe(1);
    expect(auditClockFromProgress(1)).toBe(1);
  });
});

describe("the break and the stations", () => {
  it("rests the camera on the stack, the kit and the hosted surface at their acts' focus points", () => {
    for (const focus of LAYER_FOCUS_PROGRESS) expect(stationYFromProgress(focus)).toBeCloseTo(0, 10);
    expect(stationYFromProgress(ACT_FOCUS_PROGRESS[5])).toBe(KIT_STATION_Y);
    expect(stationYFromProgress(ACT_FOCUS_PROGRESS[6])).toBe(DEPLOY_STATION_Y);
    expect(stationYFromProgress(ACT_FOCUS_PROGRESS[7])).toBe(DEPLOY_STATION_Y);
    expect(STAGE_FLOOR_Y).toBeLessThan(DEPLOY_STATION_Y);
  });

  it("only ever descends, and never jumps", () => {
    let previous = stationYFromProgress(0);
    let maxStep = 0;
    for (const progress of samples(4000)) {
      const y = stationYFromProgress(progress);
      expect(y).toBeLessThanOrEqual(previous + 1e-12);
      maxStep = Math.max(maxStep, previous - y);
      previous = y;
    }
    expect(maxStep).toBeLessThan(0.1);
  });

  it("leaves the stack while act 05 hands over to act 06", () => {
    expect(stationYFromProgress(0.6)).toBeCloseTo(0, 10);
    const atHandover = stationYFromProgress(MOVEMENT_BREAK);
    expect(atHandover).toBeLessThan(0);
    expect(atHandover).toBeGreaterThan(KIT_STATION_Y);
  });

  it("fires the beam before the camera follows it, and blooms while the camera is on its way", () => {
    expect(beamReachFromProgress(0.585)).toBe(0);
    expect(beamReachFromProgress(0.6)).toBeGreaterThan(0);
    expect(stationYFromProgress(0.6)).toBeCloseTo(0, 10);
    const peak = samples(4000).reduce((best, progress) => (flareFromProgress(progress) > flareFromProgress(best) ? progress : best), 0);
    expect(stationYFromProgress(peak)).toBeLessThan(0);
    expect(stationYFromProgress(peak)).toBeGreaterThan(KIT_STATION_Y);
    expect(breakthroughFromProgress(peak)).toBeGreaterThan(0.3);
    expect(breakthroughFromProgress(peak)).toBeLessThan(0.7);
    // No bloom left over any settled act.
    for (const focus of ACT_FOCUS_PROGRESS) expect(flareFromProgress(focus)).toBeLessThan(0.002);
  });

  it("opens the stage only for Movement II", () => {
    for (const focus of LAYER_FOCUS_PROGRESS) {
      expect(stageFromProgress(focus)).toBe(0);
      expect(breakthroughFromProgress(focus)).toBe(0);
    }
    for (const focus of ACT_FOCUS_PROGRESS.slice(5)) {
      expect(stageFromProgress(focus)).toBe(1);
      expect(breakthroughFromProgress(focus)).toBe(1);
    }
  });

  it("prints the kit only once the camera has all but arrived, then scrubs SHA-256 verification purely with scroll", () => {
    expect(kitPrintFromProgress(MOVEMENT_BREAK)).toBe(0);
    for (const progress of samples(2000)) {
      // Nothing prints while the camera is still more than a third of the way from the kit.
      if (kitPrintFromProgress(progress) > 0) expect(stationYFromProgress(progress)).toBeLessThan(KIT_STATION_Y * 0.66);
    }
    expect(kitPrintFromProgress(KIT_VERIFY_START)).toBe(1);
    expect(kitVerifiedFromProgress(KIT_VERIFY_START)).toBe(0);
    // At act 06 focus the verification pass is visibly mid-sweep, waiting for further scroll.
    expect(kitPrintFromProgress(ACT_FOCUS_PROGRESS[5])).toBe(1);
    expect(kitDropFromProgress(ACT_FOCUS_PROGRESS[5])).toBe(0);
    expect(kitVerifiedFromProgress(ACT_FOCUS_PROGRESS[5])).toBeGreaterThan(0.2);
    expect(kitVerifiedFromProgress(ACT_FOCUS_PROGRESS[5])).toBeLessThan(0.6);
    // Verification completes cleanly before the first file folds into the beam.
    expect(KIT_VERIFY_END).toBeLessThan(KIT_DROP_START);
    expect(kitVerifiedFromProgress(KIT_VERIFY_END)).toBe(1);
  });

  it("never lets a file leave unverified, and rides the stream slowly down alongside the camera into the core", () => {
    expect(kitDropFromProgress(KIT_DROP_START)).toBe(0);
    expect(kitVerifiedFromProgress(KIT_DROP_START)).toBe(1);
    expect(KIT_DROP_END - KIT_DROP_START).toBeGreaterThanOrEqual(0.065);
    // Every file stays verified across the entire drop.
    for (const progress of samples(2000)) {
      if (kitDropFromProgress(progress) > 0) expect(kitVerifiedFromProgress(progress), `@ ${progress}`).toBe(1);
    }
    // Camera is still on the kit when file 1 begins folding, and files remain visible mid-descent.
    expect(stationYFromProgress(KIT_DROP_START)).toBe(KIT_STATION_Y);
    const midDescent = (KIT_DROP_START + KIT_DROP_END) / 2;
    expect(kitDropFromProgress(midDescent)).toBeGreaterThan(0.25);
    expect(kitDropFromProgress(midDescent)).toBeLessThan(0.75);
    expect(stationYFromProgress(midDescent)).toBeLessThan(KIT_STATION_Y - 1);
    expect(stationYFromProgress(midDescent)).toBeGreaterThan(DEPLOY_STATION_Y + 1);
    // The last file absorbs into the core just as the core ignites.
    expect(kitDropFromProgress(KIT_DROP_END)).toBe(1);
    expect(KIT_DROP_END).toBeLessThanOrEqual(ACT_FOCUS_PROGRESS[6]);
  });

  it("brings the hosted surface in only once the camera has all but landed, around a core that is already there", () => {
    for (const progress of samples(2000)) {
      const arrive = surfaceArriveFromProgress(progress);
      if (arrive > 0) expect(stationYFromProgress(progress) - DEPLOY_STATION_Y, `@ ${progress}`).toBeLessThan(1.5);
      expect(coreWakeFromProgress(progress)).toBeGreaterThanOrEqual(arrive);
      // No horizon behind the kit: it rises with the hosted surface.
      expect(horizonFromProgress(progress)).toBeLessThanOrEqual(coreWakeFromProgress(progress));
    }
    expect(coreWakeFromProgress(ACT_FOCUS_PROGRESS[5])).toBe(0);
    expect(horizonFromProgress(ACT_FOCUS_PROGRESS[5])).toBe(0);
    for (const focus of ACT_FOCUS_PROGRESS.slice(6)) {
      expect(surfaceArriveFromProgress(focus)).toBe(1);
      expect(horizonFromProgress(focus)).toBe(1);
    }
  });

  it("ignites the hosted surface as it arrives and brings the pane in exactly with act 08", () => {
    const [igniteFrom] = STAGE_CUES.ignite;
    expect(surfaceArriveFromProgress(igniteFrom)).toBeGreaterThan(0);
    expect(inCue(ACT_FOCUS_PROGRESS[5], STAGE_CUES.ignite)).toBe(false);
    expect(inCue(ACT_FOCUS_PROGRESS[6], STAGE_CUES.ignite)).toBe(true);
    expect(inCue(1, STAGE_CUES.ignite)).toBe(true);
    expect(STAGE_CUES.ambient[0]).toBe(ACT_STARTS[7]);
    expect(inCue(ACT_FOCUS_PROGRESS[6], STAGE_CUES.ambient)).toBe(false);
    expect(inCue(ACT_STARTS[7] - 1e-6, STAGE_CUES.ambient)).toBe(false);
    expect(inCue(ACT_FOCUS_PROGRESS[7], STAGE_CUES.ambient)).toBe(true);
    expect(inCue(1, STAGE_CUES.ambient)).toBe(true);
  });
});
