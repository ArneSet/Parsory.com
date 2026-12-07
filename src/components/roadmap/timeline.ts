/**
 * The roadmap's scroll timeline, derived from the phase list alone: how much
 * of the runway each milestone gets, where its deliverables play, and when
 * the camera passes through its exhibit. Pure and directive-free, so the
 * scroll shell, the camera route, the WebGL world and the tests share it.
 *
 * Progress runs 0..1 over the pinned runway:
 *
 *   intro    the road ahead, seen from above
 *   phase i  arrive -> one beat per deliverable -> depart through the exhibit
 *   exit     the open frontier beyond the last milestone
 *
 * Nothing here knows how many phases there are: every length, threshold and
 * rail position follows from the list, so appending a milestone lengthens the
 * runway and re-spaces the rest.
 */

/** The stop before the first milestone. Milestones are 0..count-1; the exit is `count`. */
export const INTRO_STOP = -1;

/** Scroll budget, in units of one stage height. */
export const TIMELINE_UNITS = {
  /** The establishing shot. */
  intro: 0.65,
  /** Flying up to an exhibit. */
  arrive: 0.34,
  /** One deliverable coming to light (enough scroll room to read & absorb each beat). */
  beat: 0.34,
  /** Leaving through the exhibit. */
  depart: 0.26,
  /** The frontier past the last milestone. */
  exit: 0.95,
} as const;

/** How far into a phase's departure the camera crosses the exhibit's plane. */
export const PASS_AT = 0.72;
/** Beat position a milestone jump lands on: its first deliverable has just finished coming to light (see exhibitClock). */
export const FOCUS_BEAT = 0.85;
/** Where in the exit a jump to the frontier lands. */
export const EXIT_FOCUS = 0.7;
/** Stage heights of scroll per timeline unit: the side-by-side layout, and the stacked one. */
export const UNIT_HEIGHT = { wide: 100, compact: 84 } as const;

export interface TimelineInput {
  /** Number of deliverables: one beat each. */
  beats: number;
  /** Scroll-time multiplier for the arrival and the beats (default 1). */
  emphasis?: number;
}

export interface PhaseWindow {
  /** Progress at which the phase's chapter takes over. */
  start: number;
  /** Progress at which its exhibit is framed and the first beat begins. */
  beatFrom: number;
  /** Progress at which its last beat completes. */
  beatTo: number;
  /** Progress at which the camera crosses the exhibit's plane. */
  pass: number;
  /** Progress at which the next chapter (or the exit) takes over. */
  end: number;
  beats: number;
}

export interface RoadmapTimeline {
  /** Number of milestones. */
  count: number;
  /** Total scroll budget, in stage heights. */
  units: number;
  phases: readonly PhaseWindow[];
  /** Progress at which the exit takes over. */
  exitStart: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function createTimeline(inputs: readonly TimelineInput[]): RoadmapTimeline {
  const spans = inputs.map(({ beats, emphasis = 1 }) => {
    const count = Math.max(1, Math.round(beats));
    const stretch = Math.max(0.5, emphasis);
    return {
      beats: count,
      arrive: TIMELINE_UNITS.arrive * stretch,
      play: TIMELINE_UNITS.beat * count * stretch,
      depart: TIMELINE_UNITS.depart,
    };
  });
  const units =
    TIMELINE_UNITS.intro +
    spans.reduce((sum, span) => sum + span.arrive + span.play + span.depart, 0) +
    TIMELINE_UNITS.exit;

  let cursor = TIMELINE_UNITS.intro;
  const phases = spans.map((span): PhaseWindow => {
    const start = cursor / units;
    const beatFrom = (cursor + span.arrive) / units;
    const beatTo = (cursor + span.arrive + span.play) / units;
    cursor += span.arrive + span.play + span.depart;
    const end = cursor / units;
    return { start, beatFrom, beatTo, pass: beatTo + (end - beatTo) * PASS_AT, end, beats: span.beats };
  });
  return { count: phases.length, units, phases, exitStart: cursor / units };
}

/** The timeline of a phase list: one beat per deliverable. */
export function timelineFromPhases(
  phases: ReadonlyArray<{ deliverables: readonly unknown[]; emphasis?: number }>,
): RoadmapTimeline {
  return createTimeline(phases.map((phase) => ({ beats: phase.deliverables.length, emphasis: phase.emphasis })));
}

/** Which chapter holds the stage: INTRO_STOP, a milestone index, or `count` for the exit. */
export function stopFromProgress(timeline: RoadmapTimeline, progress: number): number {
  if (progress >= timeline.exitStart) return timeline.count;
  const first = timeline.phases[0];
  if (!first || progress < first.start) return INTRO_STOP;
  let stop = 0;
  for (let index = 1; index < timeline.count; index++) {
    if (progress >= (timeline.phases[index]?.start ?? Infinity)) stop = index;
  }
  return stop;
}

/**
 * Continuous position along the road in milestones: -1..0 across the intro,
 * i..i+1 across milestone i, count..count+1 across the exit.
 */
export function journeyFromProgress(timeline: RoadmapTimeline, progress: number): number {
  const p = clamp01(progress);
  const stop = stopFromProgress(timeline, p);
  if (stop === INTRO_STOP) {
    const introEnd = timeline.phases[0]?.start ?? timeline.exitStart;
    return introEnd > 0 ? p / introEnd - 1 : -1;
  }
  if (stop >= timeline.count) {
    const span = 1 - timeline.exitStart;
    return timeline.count + (span > 0 ? (p - timeline.exitStart) / span : 0);
  }
  const phase = timeline.phases[stop];
  return phase ? stop + (p - phase.start) / (phase.end - phase.start) : stop;
}

/**
 * An exhibit's own scroll-scrubbed clock:
 *
 *   -1 .. 0      the camera approaches (from the previous exhibit's plane)
 *    0 .. B      its B deliverables come to light, one unit each
 *    B .. B+1    the camera leaves, up to the exhibit's plane
 *   B+1 .. B+2   what lies behind the plane (the road to the next exhibit, or the exit)
 */
export function storyFromProgress(timeline: RoadmapTimeline, index: number, progress: number): number {
  const phase = timeline.phases[index];
  if (!phase) return -1;
  const beats = phase.beats;
  if (progress <= phase.beatFrom) {
    const from = timeline.phases[index - 1]?.pass ?? 0;
    return clamp01((progress - from) / (phase.beatFrom - from)) - 1;
  }
  if (progress <= phase.beatTo) return (beats * (progress - phase.beatFrom)) / (phase.beatTo - phase.beatFrom);
  if (progress <= phase.pass) return beats + (progress - phase.beatTo) / (phase.pass - phase.beatTo);
  const until = timeline.phases[index + 1]?.beatFrom ?? 1;
  return beats + 1 + clamp01((progress - phase.pass) / (until - phase.pass));
}

/**
 * The clock an exhibit plays on. A beat runs ahead of the scroll and then
 * rests: its deliverable has finished coming to light FOCUS_BEAT of the way
 * through, which is exactly where a jump to the milestone lands, and holds
 * until the next beat begins. Approach and departure run at scroll speed.
 */
export function exhibitClock(story: number, beats: number): number {
  if (story <= 0 || story >= beats) return story;
  const beat = Math.floor(story);
  return beat + Math.min(1, (story - beat) / FOCUS_BEAT);
}

/** How many of a milestone's deliverables have come to light (the last of them is the one in focus). */
export function beatsShown(timeline: RoadmapTimeline, index: number, progress: number): number {
  const phase = timeline.phases[index];
  if (!phase || progress < phase.beatFrom) return 0;
  if (progress >= phase.beatTo) return phase.beats;
  return Math.min(phase.beats, Math.floor(storyFromProgress(timeline, index, progress)) + 1);
}

/** 0..1 across the intro. */
export function introFromProgress(timeline: RoadmapTimeline, progress: number): number {
  const introEnd = timeline.phases[0]?.start ?? timeline.exitStart;
  return introEnd > 0 ? clamp01(progress / introEnd) : 1;
}

/** 0..1 across the exit. */
export function exitFromProgress(timeline: RoadmapTimeline, progress: number): number {
  const span = 1 - timeline.exitStart;
  return span > 0 ? clamp01((progress - timeline.exitStart) / span) : 0;
}

/** Progress a jump to a stop lands on: the top, a milestone with its first deliverable lit, or the frontier. */
export function focusProgress(timeline: RoadmapTimeline, stop: number): number {
  if (stop < 0) return 0;
  const phase = timeline.phases[stop];
  if (!phase) return timeline.exitStart + (1 - timeline.exitStart) * EXIT_FOCUS;
  return phase.beatFrom + ((phase.beatTo - phase.beatFrom) * FOCUS_BEAT) / phase.beats;
}

/**
 * Position along the milestone rail, 0..count-1: each milestone's tick is met
 * exactly where a jump to it lands, and the fill runs evenly between ticks.
 */
export function railPositionFromProgress(timeline: RoadmapTimeline, progress: number): number {
  if (timeline.count === 0) return 0;
  let position = 0;
  for (let index = 0; index < timeline.count; index++) {
    const here = focusProgress(timeline, index);
    if (progress < here) {
      if (index === 0) return 0;
      const before = focusProgress(timeline, index - 1);
      return index - 1 + (progress - before) / (here - before);
    }
    position = index;
  }
  return position;
}

/** Height of the runway in stage heights, including the one the stage itself occupies. */
export function runwayHeight(timeline: RoadmapTimeline, layout: keyof typeof UNIT_HEIGHT): number {
  return 100 + timeline.units * UNIT_HEIGHT[layout];
}
