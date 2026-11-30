import {
  clamp01,
  STORY_LAYER_COUNT,
} from "@/components/scanner/sensory-story/choreography";
import { PLATE } from "@/components/three/sensory/stackLayout";

/**
 * Mutable per-frame state. The scene director writes it once per frame at
 * useFrame priority -1; every stack component reads it in its own useFrame.
 * Nothing here ever touches React state, so scrolling costs zero renders.
 */
export interface StackFrame {
  time: number;
  /** Smoothed scroll progress (0..1) the whole scene is derived from. */
  progress: number;
  /** 0 = compact website slab, 1 = five suspended strata. */
  explode: number;
  activeIndex: number;
  /** Continuous camera/chapter position 0..4 (eased between focus points). */
  focusPosition: number;
  /** Damped 0..1 focus per layer — drives elevation and Fresnel intensity. */
  focus: number[];
  /** Current Y of each stratum (shared by the beam so it spans the stack). */
  layerY: number[];
  /** 0..1 focal laser intensity; ignites when 05 Understand takes focus. */
  beam: number;
  /** 0..1 reveal of the act-05 { JSON } / llms.txt output cards. */
  outputs: number;
  /** Plate-local X of the optical scanline. */
  sweep: number;
  /** 0..1 fade-in after the canvas mounts. */
  intro: number;
}

export function createStackFrame(): StackFrame {
  return {
    time: 0,
    progress: 0,
    explode: 0,
    activeIndex: 0,
    focusPosition: 0,
    focus: Array.from({ length: STORY_LAYER_COUNT }, (_, i) => (i === 0 ? 1 : 0)),
    layerY: Array.from({ length: STORY_LAYER_COUNT }, () => 0),
    beam: 0,
    outputs: 0,
    sweep: -PLATE.halfX - 0.4,
    intro: 0,
  };
}

/** Frame-rate independent exponential smoothing. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/** Value + velocity of a critically damped spring. */
export interface Spring {
  value: number;
  velocity: number;
}

export function createSpring(value = 0): Spring {
  return { value, velocity: 0 };
}

/**
 * Critically damped spring step (Game Programming Gems 4 "SmoothDamp"):
 * no overshoot, and velocity stays continuous when the target starts or
 * stops moving — camera moves ease in and out on their own.
 */
export function stepSpring(spring: Spring, target: number, smoothTime: number, dt: number): number {
  const omega = 2 / Math.max(smoothTime, 1e-4);
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = spring.value - target;
  const temp = (spring.velocity + omega * change) * dt;
  spring.velocity = (spring.velocity - omega * temp) * decay;
  spring.value = target + (change + temp) * decay;
  return spring.value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const SWEEP_SPAN = PLATE.halfX + 0.4;

/** The scanline crosses a plate every ~4.2s, then wraps. */
export function sweepAt(time: number): number {
  const phase = (time * 0.24) % 1;
  return -SWEEP_SPAN + phase * SWEEP_SPAN * 2;
}
