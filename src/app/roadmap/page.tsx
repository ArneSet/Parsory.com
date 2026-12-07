import type { Metadata } from "next";
import { RoadmapExperience } from "@/components/roadmap/RoadmapExperience";

export const metadata: Metadata = {
  title: "Roadmap (2026 → 2028+) — From Headless Surface Compiler to the Post-Browser Era",
  description:
    "What Parsory ships today in v1.0 (Dual-Fetch compiler, open agent-web protocols, 10-file Headless Kit, hosted live MCP surfaces) and the road ahead: deep crawl and drift governance, custom domains and telemetry, agency infrastructure, the action and permission layer, and agentic commerce by 2028+.",
  alternates: { canonical: "/roadmap" },
};

/**
 * Server shell: the metadata above stays a server export, and every chapter
 * of the roadmap (each milestone's version, horizon, status, arc, thesis and
 * deliverables) is rendered into the HTML. The scroll-driven expedition and
 * its WebGL world hydrate on top (components/roadmap/RoadmapExperience.tsx).
 */
export default function RoadmapPage() {
  return <RoadmapExperience />;
}
