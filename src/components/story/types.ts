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
   * ScrollTrigger (`scrub: 1.2`). Mutated every frame without React renders:
   * read it inside `useFrame`, never in render.
   */
  progressRef: MutableRefObject<number>;
  /** True while the runway is on (or about to enter) screen; pause rendering when false. */
  isVisible: boolean;
  /** Narrow or touch layout: lighter scene, no pointer parallax, native scrolling. */
  isMobile: boolean;
}

/** Index of the active story act: Perceive, Protocols, Structure, Compile, Deploy. */
export type StoryAct = 0 | 1 | 2 | 3 | 4;
