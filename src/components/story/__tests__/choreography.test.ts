import { describe, expect, it } from "vitest";
import {
  chapterFillFromProgress,
  COMPACT_END,
  EXPLODE_END,
  explodeFromProgress,
  focusPositionFromProgress,
  LAYER_FOCUS_PROGRESS,
  LAYER_STARTS,
  layerIndexFromProgress,
  STORY_LAYER_COUNT,
} from "../choreography";

const samples = (steps: number) => Array.from({ length: steps + 1 }, (_, i) => i / steps);

describe("layerIndexFromProgress", () => {
  it("starts on chapter 01 at progress 0 (no initial 01/02 desync)", () => {
    expect(layerIndexFromProgress(0)).toBe(0);
  });

  it("switches exactly at each chapter start and ends on 05", () => {
    LAYER_STARTS.forEach((start, index) => {
      expect(layerIndexFromProgress(start)).toBe(index);
      if (index > 0) expect(layerIndexFromProgress(start - 1e-6)).toBe(index - 1);
    });
    expect(layerIndexFromProgress(1)).toBe(STORY_LAYER_COUNT - 1);
  });

  it("puts every focus point inside its own chapter", () => {
    LAYER_FOCUS_PROGRESS.forEach((focus, index) => {
      expect(layerIndexFromProgress(focus)).toBe(index);
    });
  });
});

describe("focusPositionFromProgress", () => {
  it("rests exactly on each chapter at its focus point", () => {
    LAYER_FOCUS_PROGRESS.forEach((focus, index) => {
      expect(focusPositionFromProgress(focus)).toBeCloseTo(index, 10);
    });
  });

  it("is clamped to 0..4 and monotonic", () => {
    let previous = -Infinity;
    for (const progress of samples(2000)) {
      const position = focusPositionFromProgress(progress);
      expect(position).toBeGreaterThanOrEqual(0);
      expect(position).toBeLessThanOrEqual(STORY_LAYER_COUNT - 1);
      expect(position).toBeGreaterThanOrEqual(previous);
      previous = position;
    }
  });

  it("never jumps between neighbouring scroll positions (no camera snap)", () => {
    const steps = 4000;
    let maxDelta = 0;
    let previous = focusPositionFromProgress(0);
    for (const progress of samples(steps)) {
      const position = focusPositionFromProgress(progress);
      maxDelta = Math.max(maxDelta, Math.abs(position - previous));
      previous = position;
    }
    // A smootherstep segment of width 0.16-0.2 peaks at ~1.875/width per unit progress.
    expect(maxDelta).toBeLessThan(0.005);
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
  it("fills each scrubber segment from its start to the next chapter start", () => {
    LAYER_STARTS.forEach((start, index) => {
      const end = LAYER_STARTS[index + 1] ?? 1;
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
