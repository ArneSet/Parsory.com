import { SensoryScrollStory } from "@/components/story/SensoryScrollStory";

/**
 * ============================================================================
 * PHASE 2 SLOT — The compiler story: two movements, eight acts
 * ============================================================================
 * Movement I · Audit (five glass plates):
 *   Perceive -> Protocols -> Structure -> Extract -> Diagnose.
 * Movement II · Deploy (the open stage below the stack, no plates):
 *   Compile -> Deploy -> Ambient.
 *
 * A full-bleed sticky stage on an 820vh runway (src/components/story,
 * SensoryScrollStory): Lenis smooth scrolling on desktop, one GSAP
 * ScrollTrigger feeding a scrubbed scene clock and an un-scrubbed reader
 * clock, a frameless editorial overlay and the scene mounted through
 * PerceptionWebGLScene (contract: src/components/story/types.ts; act copy in
 * acts.ts). Reduced motion gets a static stage.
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
