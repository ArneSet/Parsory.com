import type * as THREE from "three";
import type { RoadmapPhase } from "@/components/roadmap/phases";
import type { LabelAtlas } from "../labels";

/*
 * The contract between the expedition and its exhibits. One exhibit stands at
 * each milestone: a procedural sculpture, centred on its station and facing
 * back up the road (+z), that explains what the milestone unlocks. The camera
 * frames it, lets its deliverables play one beat at a time, then leaves
 * straight through its centre, so an exhibit keeps the axis clear.
 *
 * An exhibit is a pure function of its frame: the story clock is scrubbed by
 * the scroll, so everything it shows must rewind as cleanly as it plays.
 */

export interface ExhibitContext {
  phase: RoadmapPhase;
  /** Position of the milestone on the road. */
  index: number;
  /** Nothing stands beyond this milestone: the road past it is the expedition's exit. */
  last: boolean;
  /** One beat per deliverable. */
  beats: number;
  /** In production: the exhibit stands assembled and its beats energise it. */
  live: boolean;
  /** Touch or narrow device: spend less. */
  lite: boolean;
  /** The stacked layout frames the exhibit small above the copy: fewer, larger tags. */
  stacked: boolean;
  /** The exhibit's two lights, scene-linear. */
  accent: THREE.Color;
  accentAlt: THREE.Color;
  atlas: LabelAtlas;
  /** Height of the plain, in the exhibit's own space. */
  floorY: number;
}

export interface ExhibitFrame {
  /**
   * The exhibit's scroll-scrubbed clock: -1..0 on approach, one unit per
   * deliverable, then one for the departure and one for what lies behind it.
   * Each beat's unit plays over the first part of its scroll and then rests
   * (timeline.exhibitClock), so whatever finishes inside its beat stands
   * complete wherever a jump lands.
   */
  story: number;
  /** Master visibility, 0..1. */
  level: number;
  /** Seconds, for loops only. */
  time: number;
  /** A clock that idles forward and runs with the scroll, in either direction: drives flows. */
  flow: number;
  /** 0..1 across the expedition's exit (the road beyond the last milestone). */
  exit: number;
  camera: THREE.PerspectiveCamera;
  /** Canvas size in CSS px, and the device pixel ratio in use. */
  width: number;
  height: number;
  pixelRatio: number;
  /**
   * The copy guard: the region the words leave free, in device px from the
   * bottom-left (left, bottom, right, top), and how softly light fades outside it.
   */
  guard: THREE.Vector4;
  guardSoft: number;
}

export interface Exhibit {
  root: THREE.Object3D;
  /** The same sculpture again for the floor's reflection, if it has one. */
  reflection?: THREE.Object3D;
  /** Radius of the composition around the station's centre: the camera frames this. */
  radius: number;
  /** How far behind its plane the exhibit still has something to show (default: nothing). */
  depth?: number;
  update(frame: ExhibitFrame): void;
  dispose(): void;
}

export type ExhibitFactory = (context: ExhibitContext) => Exhibit;
