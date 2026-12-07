import * as THREE from "three";
import { liveFrontierIndex, type RoadmapPhase } from "@/components/roadmap/phases";
import { createRoute, ROUTE, stationZ } from "@/components/roadmap/route";
import { exhibitClock, exitFromProgress, journeyFromProgress, storyFromProgress, type RoadmapTimeline } from "@/components/roadmap/timeline";
import { createEnvironment } from "./environment";
import { resolveExhibit } from "./exhibits";
import { createLabelAtlas } from "./labels";

/*
 * The expedition: the plain, the road and one exhibit per milestone, built
 * from the phase list and nothing else. Each frame it turns the scroll
 * progress into every exhibit's story clock; exhibits out of reach are
 * hidden, so only the one being travelled (and, briefly, the one just
 * behind the lens) is ever drawn.
 */

export interface WorldFrame {
  /** Scrubbed scroll progress, 0..1. */
  progress: number;
  time: number;
  delta: number;
  camera: THREE.PerspectiveCamera;
  /** Canvas size in CSS px, and the device pixel ratio in use. */
  width: number;
  height: number;
  pixelRatio: number;
  /** Distance per unit of exhibit radius at which an exhibit fills the free part of the frame. */
  fit: number;
  /** The part of the stage the copy leaves free, in CSS px from the top-left. */
  free: { x: number; y: number; width: number; height: number };
}

/** The flow clock idles at this rate (per second) and advances this much per milestone travelled. */
const FLOW_IDLE = 0.32;
const FLOW_PER_STAGE = 3.2;
/** How far beyond an exhibit's plane (plus its depth) the camera is when the exhibit is put away. */
const BEHIND_MARGIN = 0.6;
/** CSS px over which exhibit light fades once it strays beside the copy (wide) or down onto it (stacked). */
const GUARD_SOFT = { wide: 120, stacked: 64 } as const;
const FAR = 1e6;
/** Share of the exit from which the foot of the frame sinks into the page (done at its end). */
const VEIL_FROM = 0.76;

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function createExpeditionWorld(options: {
  phases: readonly RoadmapPhase[];
  timeline: RoadmapTimeline;
  /** Touch or narrow device: lighter scene, no reflections. */
  lite: boolean;
  /** Stacked layout: the exhibit is framed small above the copy. */
  stacked: boolean;
}) {
  const { phases, timeline, lite, stacked } = options;
  const root = new THREE.Group();
  const atlas = createLabelAtlas(lite);
  // The floor's reflection: every exhibit's twin, flipped about the plain.
  const mirror = new THREE.Group();
  mirror.scale.y = -1;
  mirror.position.y = 2 * ROUTE.floorY;

  const exhibits = phases.map((phase, index) => {
    const accent = new THREE.Color(phase.accent);
    const accentAlt = new THREE.Color(phase.accentAlt ?? phase.accent);
    const exhibit = resolveExhibit(phase.exhibit)({
      phase,
      index,
      last: index === phases.length - 1,
      beats: Math.max(1, phase.deliverables.length),
      live: phase.status === "live",
      lite,
      stacked,
      accent,
      accentAlt,
      atlas,
      floorY: ROUTE.floorY,
    });
    exhibit.root.position.z = stationZ(index);
    exhibit.root.visible = false;
    root.add(exhibit.root);
    if (exhibit.reflection) {
      exhibit.reflection.position.z = stationZ(index);
      exhibit.reflection.visible = false;
      mirror.add(exhibit.reflection);
    }
    return { exhibit, accent, accentAlt, live: phase.status === "live" };
  });
  let prewarmedRenderer: THREE.WebGLRenderer | null = null;
  atlas.paintWhenReady(() => {
    if (prewarmedRenderer) prewarmedRenderer.initTexture(atlas.texture);
  });

  const route = createRoute(timeline, exhibits.map(({ exhibit }) => exhibit.radius));
  const environment = createEnvironment({
    stations: exhibits.map(({ accent, live }, index) => ({ z: stationZ(index), tint: accent, live })),
    // Before anything ships the whole road is planned, from ahead of the first station on.
    frontierZ: stationZ(liveFrontierIndex(phases)),
    lite,
  });
  root.add(environment.root, mirror);

  const state = { flow: 0, journey: Number.NaN };
  const tint = new THREE.Color(phases[0]?.accent ?? "#6A5CFF");
  const guard = new THREE.Vector4(-FAR, -FAR, FAR, FAR);
  const energies = exhibits.map(() => 0);
  const lastIndex = exhibits.length - 1;

  function update(frame: WorldFrame) {
    const { progress, camera, free, pixelRatio } = frame;
    const journey = journeyFromProgress(timeline, progress);
    // Flows idle forward and run with the scroll, in whichever direction it goes.
    const travelled = Number.isNaN(state.journey) ? 0 : THREE.MathUtils.clamp(journey - state.journey, -0.25, 0.25);
    state.flow += frame.delta * FLOW_IDLE + travelled * FLOW_PER_STAGE;
    state.journey = journey;
    const exit = exitFromProgress(timeline, progress);
    // The words stand beside the exhibit (wide) or beneath it (stacked): only that side is guarded.
    if (stacked) guard.set(-FAR, (frame.height - (free.y + free.height)) * pixelRatio, FAR, FAR);
    else guard.set(free.x * pixelRatio, -FAR, (free.x + free.width + 8) * pixelRatio, FAR);
    const guardSoft = (stacked ? GUARD_SOFT.stacked : GUARD_SOFT.wide) * pixelRatio;

    exhibits.forEach(({ exhibit, live }, index) => {
      const span = timeline.phases[index];
      const approachFrom = timeline.phases[index - 1]?.pass ?? 0;
      const behind = camera.position.z < stationZ(index) - (exhibit.depth ?? 0) - BEHIND_MARGIN;
      const visible = progress >= approachFrom && !behind;
      exhibit.root.visible = visible;
      if (exhibit.reflection) exhibit.reflection.visible = visible;
      const beats = span?.beats ?? 1;
      // Each beat plays ahead of the scroll and then rests, so wherever a jump lands the deliverable stands complete.
      const story = exhibitClock(storyFromProgress(timeline, index, progress), beats);
      energies[index] = Math.max(live ? 0.3 : 0, clamp01(story / beats));
      if (!visible) return;
      exhibit.update({
        story,
        // It comes out of the haze as its approach begins (the first one is there from the start).
        level: index === 0 ? 1 : smooth(clamp01((story + 1) / 0.22)),
        time: frame.time,
        flow: state.flow,
        exit,
        camera,
        width: frame.width,
        height: frame.height,
        pixelRatio,
        guard,
        guardSoft,
      });
    });

    // The plain takes the light of the stage being travelled, and hands over to the next as the camera leaves.
    const at = THREE.MathUtils.clamp(journey, 0, Math.max(lastIndex, 0));
    const here = exhibits[Math.min(Math.floor(at), lastIndex)];
    const next = exhibits[Math.min(Math.floor(at) + 1, lastIndex)];
    if (here && next) tint.copy(here.accent).lerp(next.accent, smooth(clamp01((at - Math.floor(at) - 0.7) / 0.3)));
    const last = exhibits[lastIndex];
    if (last && exit > 0) tint.lerp(last.accentAlt, smooth(exit));

    environment.update({
      time: frame.time,
      camera,
      width: frame.width,
      height: frame.height,
      pixelRatio,
      tint,
      // The light ahead opens stage by stage and is at its widest on the frontier.
      dawn: clamp01(Math.pow(clamp01((journey + 1) / (exhibits.length + 1)), 1.7) * 0.8 + exit * 0.35),
      energies,
      clear: route.dwell(0, frame.fit),
      guard,
      guardSoft,
      veil: smooth(clamp01((exit - VEIL_FROM) / (1 - VEIL_FROM))),
    });
  }

  /**
   * Compiles every program and uploads the atlas up front. Exhibits stay
   * hidden until their approach, so without this their shaders would compile
   * on the frame they first appear, right as they come into view.
   */
  function prewarm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    prewarmedRenderer = renderer;
    renderer.initTexture(atlas.texture);
    void renderer.compileAsync(root, camera, scene).catch(() => undefined);
  }

  function dispose() {
    prewarmedRenderer = null;
    for (const { exhibit } of exhibits) exhibit.dispose();
    environment.dispose();
    atlas.dispose();
  }

  return { root, route, update, prewarm, dispose };
}

export type ExpeditionWorld = ReturnType<typeof createExpeditionWorld>;
