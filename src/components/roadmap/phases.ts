/**
 * The public roadmap as data: one entry per milestone, in travel order.
 * Directive-free, so the server page, the scroll shell, the timeline, the
 * camera route, the rail and the WebGL expedition all read the same list and
 * size themselves from its length.
 *
 * Shipping a milestone is flipping its `status` to "live"; adding one is
 * appending an entry (with an exhibit module of its own if it deserves one,
 * see components/three/roadmap/exhibits). Nothing else needs to change.
 *
 * v1.0 lists what is in production today and matches /pricing: nothing that
 * already ships may be dated into a later phase. Backticks mark inline code.
 */

export type RoadmapStatus = "live" | "next" | "planned" | "horizon";

export interface RoadmapPhase {
  /** Stable anchor id, e.g. "v1-0". */
  id: string;
  version: string;
  /** When it lands, as the page prints it. */
  horizon: string;
  status: RoadmapStatus;
  statusLabel: string;
  /** One word of the master arc. */
  arc: string;
  /** The arc keyword as the chapter spells it out. */
  arcDetail: string;
  title: string;
  thesis: string;
  /** What ships. Each one is a beat of the phase's exhibit, in this order. */
  deliverables: readonly string[];
  /** The exhibit's light, and its second light where it has one. */
  accent: string;
  accentAlt?: string;
  /** Key into the exhibit registry; an unknown key gets the generic waypoint. */
  exhibit: string;
  /** Scroll-time multiplier for a phase that needs more room (default 1). */
  emphasis?: number;
}

export const ROADMAP_PHASES: readonly RoadmapPhase[] = [
  {
    id: "v1-0",
    version: "v1.0",
    horizon: "Dec 2026",
    status: "live",
    statusLabel: "Shipping now",
    arc: "Perceive",
    arcDetail: "Perceive & Compile",
    title: "The Headless Surface Compiler",
    thesis:
      "Live today. Compile any site into a callable agent surface — your human storefront stays untouched.",
    deliverables: [
      "Dual-Fetch engine: raw HTTP vs. headless Chromium exposes JS blind spots",
      "3-Pillar score across Perception, Structure and Operability",
      "Open protocols: `Content-Signal`, RFC 8288 `Link`, MCP Server Card, RFC 9727 & Agent Skills",
      "10-file SHA-256 Headless Kit (`llms.txt`, `mcp-server-starter.ts`, `MANIFEST.sha256`)",
      "Hosted MCP at `/api/surface/<domain>/mcp` with weekly Pro drift rescans",
      "Generative-UI Buyer Lens, Pro Remote MCP (`POST /api/mcp`) & CI (`POST /api/v1/scan`)",
    ],
    accent: "#34D399",
    exhibit: "compiler-core",
  },
  {
    id: "v1-1",
    version: "v1.1",
    horizon: "Q1 2027",
    status: "next",
    statusLabel: "Next",
    arc: "Guard",
    arcDetail: "Guard & Expand",
    title: "Deep Crawl, Benchmarks & Drift Governance",
    thesis:
      "From one page to your whole site — benchmarked against rivals and guarded on every deploy.",
    deliverables: [
      "Deep crawl of up to 25 key routes (`/pricing`, `/docs`, `/features`, `/products`)",
      "Deploy-drift alerts (email, Slack and webhook) with automated regression diffs",
      "GitHub CI gate (`parsory-check`) blocking PRs that break agent perception",
      "Side-by-side competitor perception benchmarking",
    ],
    accent: "#6A5CFF",
    exhibit: "deep-crawl",
  },
  {
    id: "v1-2",
    version: "v1.2",
    horizon: "Q2 2027",
    status: "planned",
    statusLabel: "Planned",
    arc: "Own",
    arcDetail: "Own & Measure",
    title: "Your Domain, Your Telemetry, Your Stack",
    thesis:
      "Run under your own hostname, watch real agents call you live, and stay synced with your store.",
    deliverables: [
      "Custom CNAME hosting under `mcp.yourdomain.com`",
      "Live citation and tool-call telemetry across Claude, ChatGPT, Perplexity and Copilot",
      "Native Shopify, WooCommerce, Shopware and Webflow catalog sync",
    ],
    accent: "#A855F7",
    exhibit: "sovereign-gateway",
  },
  {
    id: "v2-0",
    version: "v2.0",
    horizon: "H2 2027",
    status: "planned",
    statusLabel: "Planned",
    arc: "Scale",
    arcDetail: "Scale",
    title: "Business & Agency Infrastructure",
    thesis:
      "Built for agencies and multi-brand teams: isolated workspaces, shared control, dedicated EU nodes.",
    deliverables: [
      "Multi-brand workspaces (25+ domains, custom B2B scale)",
      "Role-based team API keys and shared governance",
      "White-label agent-readiness & compliance reports for clients",
      "Dedicated EU multi-region edge clusters",
    ],
    accent: "#D96B96",
    exhibit: "constellation",
  },
  {
    id: "v2-5",
    version: "v2.5",
    horizon: "H1 2028",
    status: "planned",
    statusLabel: "Planned",
    arc: "Operate",
    arcDetail: "Operate",
    title: "The Action & Permission Layer",
    thesis:
      "From read-only to live action. Agents operate your backend inside rules you sign and approve.",
    deliverables: [
      "Schema-validated MCP actions: availability checks, booking, lead qualification, support lookup & checkout handoff",
      "OAuth 2.1 permissions, signed requests & human-in-the-loop approvals",
      "Live OpenAPI, GraphQL and webhook sync for real-time inventory & pricing",
    ],
    accent: "#F59E0B",
    accentAlt: "#FB7185",
    exhibit: "permission-gate",
  },
  {
    id: "v3-0",
    version: "v3.0",
    horizon: "2028+",
    status: "horizon",
    statusLabel: "Horizon",
    arc: "Transact",
    arcDetail: "Transact",
    title: "The Post-Browser Era & Agentic Commerce Bridge",
    thesis:
      "When people ask an assistant instead of opening tabs, agents pick services they can perceive, operate and pay.",
    deliverables: [
      "Verified commerce protocols (`x402`, `UCP`, `ACP`) for machine-assisted transactions",
      "Smart-glasses, voice and ambient OS ready via Generative-UI surface descriptors",
    ],
    accent: "#FF8A3D",
    accentAlt: "#FFC871",
    exhibit: "post-browser",
    emphasis: 1.5,
  },
];

export const ROADMAP_PHASE_COUNT = ROADMAP_PHASES.length;

/** DOM id of a phase's chapter: the target of the milestone rail and of deep links. */
export function roadmapPhaseAnchor(phase: Pick<RoadmapPhase, "id">): string {
  return `roadmap-${phase.id}`;
}

/** Index of the phase a deep link (`#roadmap-v1-1`) points at, or -1. */
export function phaseIndexFromHash(hash: string, phases: readonly RoadmapPhase[] = ROADMAP_PHASES): number {
  const anchor = hash.replace(/^#/, "");
  return anchor ? phases.findIndex((phase) => roadmapPhaseAnchor(phase) === anchor) : -1;
}

/** Index of the furthest milestone already in production (-1 while nothing ships). */
export function liveFrontierIndex(phases: readonly RoadmapPhase[] = ROADMAP_PHASES): number {
  let frontier = -1;
  phases.forEach((phase, index) => {
    if (phase.status === "live") frontier = index;
  });
  return frontier;
}

/** The years the roadmap spans, read off its first and last horizons ("2026 → 2028+"). */
export function roadmapSpan(phases: readonly RoadmapPhase[] = ROADMAP_PHASES): string {
  const year = (phase: RoadmapPhase | undefined) => phase?.horizon.match(/\d{4}\+?/)?.[0] ?? "";
  const from = year(phases[0]);
  const to = year(phases[phases.length - 1]);
  return from && to && from !== to ? `${from} → ${to}` : from || to;
}

/** The master arc, one keyword per milestone. */
export const ROADMAP_ARC: readonly string[] = ROADMAP_PHASES.map((phase) => phase.arc);

const FIRST_PHASE = ROADMAP_PHASES[0];
const LAST_PHASE = ROADMAP_PHASES[ROADMAP_PHASES.length - 1];

/** Everything the page prints that is not a milestone. */
export const ROADMAP_COPY = {
  eyebrow: `Product roadmap · ${roadmapSpan()}`,
  headline: "The road from perception to transaction.",
  lede: `Parsory ships today as ${FIRST_PHASE ? FIRST_PHASE.title.replace(/^The /, "the ") : "a compiler"}. Every stage ahead widens that bridge — without ever rebuilding your website.`,
  hint: "Scroll to travel the road",
  exit: {
    eyebrow: `Beyond ${LAST_PHASE?.version ?? "v3.0"}`,
    headline: "Built for what comes next.",
    body: "Every new agent protocol, ambient OS and machine-callable surface extends from here. Start with v1.0 today.",
    primary: { label: "Analyze a domain", href: "/" },
    secondary: { label: "View pricing", href: "/pricing" },
  },
} as const;
