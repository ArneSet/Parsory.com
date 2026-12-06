/**
 * The framing the WebGL horizon and its CSS fallback share, so the static
 * first paint and the live canvas line up. Lengths are fractions of the
 * stage height unless they say otherwise.
 */
export const HORIZON_FRAME = {
  /** The horizon line, measured from the top of the stage. */
  horizon: 0.455,
  /** From this stage width the optical axis moves right, clear of the left-aligned copy. */
  axisShiftFromPx: 768,
  /** How far right of centre the axis then sits: a fraction of the width, capped in pixels. */
  axisShift: 0.2,
  axisShiftMaxPx: 272,
  /** From this stage width the copy has a column of its own and the plain beside it is in view. */
  wideLayoutPx: 1024,
  /** Orbital arc: its centre right of the axis and below the horizon, and its radius. */
  arc: { centreRight: 0.08, centreBelow: 0.86, radius: 1.17 },
} as const;

/** The North Star sits where the arc crosses the optical axis: this far above the horizon. */
export const NORTH_STAR_RISE =
  Math.sqrt(HORIZON_FRAME.arc.radius ** 2 - HORIZON_FRAME.arc.centreRight ** 2) - HORIZON_FRAME.arc.centreBelow;

/**
 * Pixels the optical axis sits right of centre on a stage of this width. The
 * breakpoint is the viewport's (as in CSS), the fraction is of the stage.
 */
export function horizonAxisShiftPx(stageWidth: number, viewportWidth: number = stageWidth): number {
  if (viewportWidth < HORIZON_FRAME.axisShiftFromPx) return 0;
  return Math.min(HORIZON_FRAME.axisShift * stageWidth, HORIZON_FRAME.axisShiftMaxPx);
}
