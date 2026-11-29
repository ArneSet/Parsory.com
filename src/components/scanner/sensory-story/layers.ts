import { Cpu, Eye, FileCode2, Layers, Sparkles } from "lucide-react";

/**
 * The five machine-perception layers, top of the glass stack (01) to the
 * ember baseplate (05). Directive-free on purpose: importable from server
 * components, client components and the WebGL scene alike.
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
    summary:
      "Most AI crawlers never run your JavaScript. Parsory diffs raw HTTP against the hydrated Chromium DOM.",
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
    summary:
      "robots.txt rules for GPTBot, ClaudeBot & co., plus /llms.txt and sitemaps, decide which agents get in.",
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
    summary:
      "Semantic landmarks let agents find canonical meaning fast instead of burning tokens on div-soup.",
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
    summary:
      "JSON-LD, OpenGraph and pricing entities let answer engines cite facts instead of hallucinating.",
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
    summary:
      "Everything fuses into agent-ready JSON, a deployable /llms.txt and a one-click Fix-Pack ZIP.",
    signal: "JSON + llms.txt + Fix-Pack",
  },
] as const;

export type SensoryStoryLayer = (typeof SENSORY_STORY_LAYERS)[number];
export type SensoryLayerId = SensoryStoryLayer["id"];

/**
 * Lightens an accent toward white so small text keeps WCAG AA contrast on
 * obsidian (raw Electric Indigo measures ~4.1:1).
 */
export function accentInk(hex: string, amount = 0.38): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = (value >> shift) & 0xff;
    return Math.round(c + (255 - c) * amount)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}
