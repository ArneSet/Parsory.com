import { describe, expect, it } from "vitest";
import { HORIZON_FRAME, horizonAxisShiftPx, NORTH_STAR_RISE } from "../horizon";

describe("roadmap horizon framing", () => {
  it("keeps the North Star in the sky: above the horizon, below the top of the stage", () => {
    expect(NORTH_STAR_RISE).toBeGreaterThan(0.1);
    expect(NORTH_STAR_RISE).toBeLessThan(HORIZON_FRAME.horizon - 0.05);
  });

  it("puts the North Star on the orbital arc", () => {
    const { centreRight, centreBelow, radius } = HORIZON_FRAME.arc;
    expect(Math.hypot(centreRight, NORTH_STAR_RISE + centreBelow)).toBeCloseTo(radius, 6);
  });

  it("centres the optical axis on phones and moves it right of the copy from tablet widths", () => {
    expect(horizonAxisShiftPx(390)).toBe(0);
    expect(horizonAxisShiftPx(767)).toBe(0);
    expect(horizonAxisShiftPx(1024)).toBeCloseTo(1024 * HORIZON_FRAME.axisShift, 6);
  });

  it("caps the shift so the axis never follows an ultra-wide viewport away from the page", () => {
    for (const width of [1440, 1920, 2560, 3840]) {
      expect(horizonAxisShiftPx(width)).toBe(HORIZON_FRAME.axisShiftMaxPx);
    }
  });

  it("uses the viewport for the breakpoint and the stage for the distance", () => {
    // A classic scrollbar makes the stage narrower than the viewport that CSS breakpoints see.
    expect(horizonAxisShiftPx(753, 768)).toBeCloseTo(753 * HORIZON_FRAME.axisShift, 6);
    expect(horizonAxisShiftPx(753, 767)).toBe(0);
  });
});
