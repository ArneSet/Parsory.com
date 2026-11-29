import { Cpu, Eye, FileCode2, Layers, Sparkles } from "lucide-react";

/**
 * ============================================================================
 * PHASE 2 DROP-IN MOUNT POINT (Claude Fable 5.2)
 * ============================================================================
 * Replace the visual body of <SensoryLayersStorySection /> with the interactive
 * React Three Fiber (@react-three/fiber) + GSAP ScrollTrigger 5-Layer Glass Stack
 * Scroll-Story (Perceive -> Parse -> Structure -> Extract -> Understand) transitioning
 * from Electric Indigo (#6A5CFF) -> Aurora Purple (#A855F7) -> Ember Amber (#FF8A3D)
 * with custom Fresnel edge-glow shader + mobile fallback.
 *
 * Contract: This component has ZERO backend/API coupling and can be upgraded in-place.
 */

export const SENSORY_STORY_LAYERS = [
  {
    index: "01",
    id: "perceive",
    name: "Perceive",
    accent: "#6A5CFF",
    icon: Eye,
    tagline: "Raw HTTP vs. Hydrated Reality",
    description:
      "Most AI crawlers never execute client-side JavaScript bundles. Parsory captures both raw HTML and sandboxed Chromium DOM to expose blank-shell CSR blind spots.",
    signal: "SSR Retention & WAF Friction",
  },
  {
    index: "02",
    id: "parse",
    name: "Parse",
    accent: "#7C5CFF",
    icon: FileCode2,
    tagline: "Crawler Rules & Discovery Contracts",
    description:
      "Evaluates robots.txt directives for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, and Google-Extended alongside /llms.txt, sitemaps, and MCP manifests.",
    signal: "AI Policy & /llms.txt",
  },
  {
    index: "03",
    id: "structure",
    name: "Structure",
    accent: "#A855F7",
    icon: Layers,
    tagline: "Semantic Landmarks Over Div-Soup",
    description:
      "Maps your document outline (<main>, <article>, <section>, H1–H3) and strips layout noise so retrieval agents locate canonical meaning without burning context tokens.",
    signal: "DOM / Structure Map",
  },
  {
    index: "04",
    id: "extract",
    name: "Extract",
    accent: "#D96B96",
    icon: Cpu,
    tagline: "Deterministic Entities & Schema.org",
    description:
      "Parses application/ld+json graphs, OpenGraph metadata, pricing offers, and product entities so LLM answer engines cite facts accurately instead of hallucinating.",
    signal: "Entities & Metadata Integrity",
  },
  {
    index: "05",
    id: "understand",
    name: "Understand",
    accent: "#FF8A3D",
    icon: Sparkles,
    tagline: "Machine-Readable Signals & Fix-Pack",
    description:
      "Synthesizes clean agent JSON, a ready-to-deploy /llms.txt index, and a downloadable Fix-Pack ZIP containing tailored patches and an AI-IDE repair prompt.",
    signal: "JSON + llms.txt + Fix-Pack",
  },
] as const;

export function SensoryLayersStorySection() {
  return (
    <section
      id="sensory-layers"
      data-phase2-slot="sensory-scroll-story"
      className="mx-auto max-w-6xl px-4 py-20 sm:px-6"
    >
      <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#A855F7]">
            5-Layer Perception Stack
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#E6E9F5] sm:text-4xl">
            Why classic websites are blind to AI agents.
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-[#9BA3B3]">
          Parsory decomposes every page into five measurable machine-perception
          layers &mdash; turning visual chaos into structured, agent-ready
          signals.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-5">
        {SENSORY_STORY_LAYERS.map((layer) => {
          const Icon = layer.icon;
          return (
            <div
              key={layer.id}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5 transition-colors hover:border-[#6A5CFF]/50"
            >
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={{ backgroundColor: layer.accent }}
              />

              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(155,163,179,0.16)] bg-[#0B0B12]"
                    style={{ color: layer.accent }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#9BA3B3]">
                    {layer.index}
                  </span>
                </div>

                <h3 className="mt-4 font-display text-lg font-semibold text-[#E6E9F5]">
                  {layer.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-[#E6E9F5]/80">
                  {layer.tagline}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-[#9BA3B3]">
                  {layer.description}
                </p>
              </div>

              <div className="mt-5 border-t border-[rgba(155,163,179,0.12)] pt-3">
                <span className="font-mono text-[11px] text-[#9BA3B3]">
                  {layer.signal}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
