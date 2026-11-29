import { SensoryStoryStage } from "@/components/scanner/sensory-story/SensoryStoryStage";

/**
 * ============================================================================
 * PHASE 2 SLOT — 5-Layer Sensory Scroll-Story
 * ============================================================================
 * Perceive -> Parse -> Structure -> Extract -> Understand.
 *
 * - Desktop (>= 768px wide, >= 560px tall), motion allowed, WebGL2: a GSAP
 *   ScrollTrigger-pinned stage with the live R3F glass stack
 *   (src/components/three/SensoryStackCanvas.tsx) + synced narrative rail.
 * - Otherwise: a static, scroll-free stage on /brand/art/scanner-hero.svg.
 *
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
      className="relative overflow-x-clip"
    >
      <header className="mx-auto flex w-full max-w-7xl flex-col justify-between gap-5 px-4 pt-20 sm:px-6 md:flex-row md:items-end md:pt-28">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.24em] text-[#C79BFA]">
            <span aria-hidden="true" className="h-px w-8 bg-gradient-to-r from-transparent to-[#A855F7]" />
            5-Layer Perception Stack
          </p>
          <h2
            id="sensory-layers-heading"
            className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-[2.6rem] sm:leading-[1.08]"
          >
            Why classic websites are blind to AI agents.
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-[#9BA3B3] md:text-[15px]">
          Parsory decomposes every page into five measurable machine-perception
          layers &mdash; turning visual chaos into structured, agent-ready
          signals.
        </p>
      </header>

      <SensoryStoryStage />
    </section>
  );
}
