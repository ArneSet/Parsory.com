import { SensoryScrollStory } from "@/components/story/SensoryScrollStory";

/**
 * ============================================================================
 * PHASE 2 SLOT — 5-Layer Sensory Scroll-Story
 * ============================================================================
 * Perceive -> Parse -> Structure -> Extract -> Understand.
 *
 * A full-bleed sticky stage on a 550vh runway (src/components/story):
 * Lenis smooth scrolling on desktop, one scrubbed GSAP ScrollTrigger driving
 * a frameless editorial overlay and the scene mounted through
 * PerceptionWebGLScene (contract: src/components/story/types.ts).
 *
 * Directive-free so SENSORY_STORY_LAYERS stays importable from server
 * components. Zero backend/API coupling.
 */

export { SENSORY_STORY_LAYERS } from "@/components/story/layers";
export type { SensoryStoryLayer } from "@/components/story/layers";

export function SensoryLayersStorySection() {
  return (
    <section
      id="sensory-layers"
      data-phase2-slot="sensory-scroll-story"
      aria-labelledby="sensory-layers-heading"
      className="relative border-t border-white/[0.07] bg-[#06060A]"
    >
      <SensoryScrollStory />
    </section>
  );
}
