import type { MutableRefObject } from "react";

/**
 * Shared contract between the scroll-story shell (Part 1: layout, Lenis,
 * GSAP ScrollTrigger, editorial overlay) and the WebGL pass (Part 2: the
 * scene inside PerceptionWebGLScene.tsx). The shell never reaches into the
 * scene, and the scene never touches layout or copy.
 */
export interface PerceptionWebGLSceneProps {
  /**
   * Continuous 0..1 progress through the story runway, scrubbed by GSAP
   * ScrollTrigger. Mutated every frame without React renders: read it inside
   * `useFrame`, never in render.
   */
  progressRef: MutableRefObject<number>;
  /** Optional zero-layout scroll sampler for touch devices: reads live window.scrollY on the WebGL vsync. */
  sampleProgressRef?: MutableRefObject<(() => number) | null>;
  /** True while the runway is on (or about to enter) screen; pause rendering when false. */
  isVisible: boolean;
  /** Narrow or touch layout: lighter scene, no pointer parallax, native scrolling. */
  isMobile: boolean;
}

/**
 * Index of the active story act, 01 to 08. Acts 0-4 are Movement I (Audit:
 * Perceive, Protocols, Structure, Extract, Diagnose), one per glass plate.
 * Acts 5-7 are Movement II (Deploy: Compile, Deploy, Ambient), staged in the
 * open space below the stack. The plates themselves stay five: see
 * STORY_LAYER_COUNT and STORY_ACT_COUNT in choreography.ts.
 */
export type StoryAct = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** The two movements of the story. */
export type StoryMovementId = "audit" | "deploy";
