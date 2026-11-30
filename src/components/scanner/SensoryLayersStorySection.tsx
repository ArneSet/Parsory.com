import { SensoryStoryStage } from "@/components/scanner/sensory-story/SensoryStoryStage";

/**
 * ============================================================================
 * PHASE 2 SLOT — 5-Layer Sensory Scroll-Story
 * ============================================================================
 * Perceive -> Parse -> Structure -> Extract -> Understand.
 *
 * - Desktop (>= 768px wide, >= 600px tall), motion allowed, WebGL2: a GSAP
 *   ScrollTrigger-pinned, full-viewport cinema stage with the live R3F glass
 *   stack (src/components/three/SensoryStackCanvas.tsx), the section heading
 *   in its top chrome and a chapter scrubber rail along the bottom.
 * - Otherwise: a static, scroll-free stage with the projected vector stack.
 *
 * The heading lives inside each stage so it stays on screen while pinned.
 * This module stays directive-free so SENSORY_STORY_LAYERS remains importable
 * from server components. Zero backend/API coupling.
 */

export { SENSORY_STORY_LAYERS } from "@/components/scanner/sensory-story/layers";
export type { SensoryStoryLayer } from "@/components/scanner/sensory-story/layers";

export function SensoryLayersStorySection() {
  return (
    <section
      id="sensory-layers"
      data-phase2-slot="sensory-scroll-story"
      aria-labelledby="sensory-layers-heading"
      className="relative overflow-x-clip border-t border-white/[0.05]"
    >
      <SensoryStoryStage />
    </section>
  );
}
