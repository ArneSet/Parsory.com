import type { Metadata } from "next";
import { RoadmapExperience } from "@/components/roadmap/RoadmapExperience";

export const metadata: Metadata = {
  title: "Roadmap (2026 → 2028) — The Bridge to the Agentic OS",
  description:
    "What Parsory ships today in v1.0 (Dual-Fetch compiler, open agent-web protocols, 10-file Headless Kit, hosted live MCP surfaces) and what follows through 2028.",
  alternates: { canonical: "/roadmap" },
};

/**
 * Server shell: the metadata above stays a server export, and every phase is
 * rendered into the HTML. The scroll-driven stage and the WebGL horizon
 * hydrate on top (components/roadmap/RoadmapExperience.tsx).
 */
export default function RoadmapPage() {
  return <RoadmapExperience />;
}
