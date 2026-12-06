/**
 * The public roadmap, v1.0 to v3.0. Directive-free: the server page, the
 * client experience and the WebGL horizon all read the same five phases.
 *
 * v1.0 lists what is in production today and matches /pricing; nothing that
 * already ships may be dated into a later phase. Backticks mark inline code.
 */

export type RoadmapStatus = "live" | "next" | "planned" | "vision";

export interface RoadmapPhase {
  /** Stable anchor id, e.g. "v1-0". */
  id: string;
  version: string;
  horizon: string;
  status: RoadmapStatus;
  statusLabel: string;
  title: string;
  thesis: string;
  deliverables: readonly string[];
  /** Tint of the phase's stratum on the horizon. */
  accent: string;
}

export const ROADMAP_PHASES: readonly RoadmapPhase[] = [
  {
    id: "v1-0",
    version: "v1.0",
    horizon: "Dec 2026",
    status: "live",
    statusLabel: "Shipping now",
    title: "The Headless Surface Compiler",
    thesis:
      "Compile any website into a surface AI agents can perceive, trust and call, with a live hosted MCP endpoint in seconds and the human storefront left untouched.",
    deliverables: [
      "Dual-Fetch engine: raw HTTP against sandboxed headless Chromium, exposing the JavaScript blind spots header checkers miss",
      "3-Pillar scoring across Perception, Structure and Operability, every point traceable to a deterministic check",
      "Open Agent-Web Protocol Suite: `Content-Signal`, RFC 8288 `Link`, MCP Server Card, RFC 9727 API Catalog and Agent Skills",
      "10-file host-agnostic Headless Kit, SHA-256 verified, from `llms.txt` and `mcp-server-starter.ts` to `MANIFEST.sha256`",
      "Instant hosted live domain MCP surfaces at `/api/surface/<domain>/mcp`",
      "Generative-UI Buyer Lens: how ambient assistants present your product, before and after",
      "Pro Remote MCP (`POST /api/mcp`) and CI/CD API (`POST /api/v1/scan`)",
    ],
    accent: "#34D399",
  },
  {
    id: "v1-1",
    version: "v1.1",
    horizon: "Q1 2027",
    status: "next",
    statusLabel: "Next",
    title: "Proof, Benchmarks and Drift Governance",
    thesis:
      "Turn one compile into continuous evidence: a public case study, your surface measured against competitors, and an alert the moment a deploy breaks it.",
    deliverables: [
      "Live SocialNoob.com before → after case study, published with its full reports",
      "Multi-domain competitor benchmarking",
      "Deploy-drift alerts for every monitored domain",
      "Automated regression diffs between compiles",
    ],
    accent: "#6A5CFF",
  },
  {
    id: "v1-2",
    version: "v1.2",
    horizon: "Q2 2027",
    status: "planned",
    statusLabel: "Planned",
    title: "Your Domain, Your Telemetry, Your Stack",
    thesis:
      "Mount the hosted surface on your own hostname, see which agents cite and retrieve you in real time, and connect commerce stacks natively.",
    deliverables: [
      "Custom domain CNAME mounting: serve the hosted surface from `mcp.yourdomain.com`",
      "Real-time agent citation and retrieval telemetry",
      "Native Shopify, WooCommerce and Shopware adapters",
    ],
    accent: "#A855F7",
  },
  {
    id: "v2-0",
    version: "v2.0",
    horizon: "H2 2027",
    status: "planned",
    statusLabel: "Planned",
    title: "Business and Agency Tier",
    thesis:
      "The same compiler for teams that run many domains: shared keys, client-ready reporting and infrastructure of their own.",
    deliverables: [
      "25+ domains per workspace",
      "Team API keys",
      "White-label compliance reports",
      "Dedicated EU multi-region cluster",
    ],
    accent: "#D96B96",
  },
  {
    id: "v3-0",
    version: "v3.0",
    horizon: "2028",
    status: "vision",
    statusLabel: "North Star",
    title: "The Ambient OS and Agentic Commerce Bridge",
    thesis:
      "When buyers ask an assistant instead of opening a browser, a service that agents cannot perceive, operate and transact with is not chosen. Parsory becomes the independent bridge between existing web applications and agentic commerce.",
    deliverables: [
      "Verified action descriptors for `x402`, `UCP` and `ACP`",
      "Cross-ecosystem smart-glasses compatibility",
    ],
    accent: "#FF8A3D",
  },
];

export const ROADMAP_PHASE_COUNT = ROADMAP_PHASES.length;

/** DOM id of a phase's card, the target of the milestone selector and of deep links. */
export function roadmapPhaseAnchor(phase: Pick<RoadmapPhase, "id">): string {
  return `roadmap-${phase.id}`;
}

/** Clamps any number to a valid phase index. */
export function clampPhaseIndex(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(ROADMAP_PHASE_COUNT - 1, Math.max(0, Math.round(index)));
}
