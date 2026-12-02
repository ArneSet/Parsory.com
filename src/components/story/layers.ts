import type { BrandIconName } from "@/components/brand/BrandIcon";

/**
 * The five machine-perception layers, top of the glass stack (01) to the
 * ember baseplate (05). Directive-free on purpose: importable from server
 * components, client components and the WebGL scene alike. In `summary`,
 * backticks mark inline code (rendered in JetBrains Mono, see acts.ts).
 */
export const SENSORY_STORY_LAYERS = [
  {
    index: "01",
    id: "perceive",
    name: "Perceive",
    accent: "#6A5CFF",
    icon: "perception",
    tagline: "Raw HTTP vs. hydrated reality",
    summary:
      "Parsory fetches the raw HTML and the hydrated Chromium DOM side by side, then measures how much of your copy survives without a browser.",
    signal: "SSR retention · WAF friction",
  },
  {
    index: "02",
    id: "parse",
    name: "Parse",
    accent: "#8B5CF6",
    icon: "code",
    tagline: "Crawler rules and discovery files",
    summary:
      "`robots.txt` decides which agents get in. Parsory resolves the rules for GPTBot, ClaudeBot, PerplexityBot and Google-Extended, then checks `/llms.txt` and `sitemap.xml`.",
    signal: "AI crawler policy · /llms.txt",
  },
  {
    index: "03",
    id: "structure",
    name: "Structure",
    accent: "#A855F7",
    icon: "structure",
    tagline: "Semantic landmarks over div soup",
    summary:
      "`<main>`, `<article>` and a clean H1–H3 outline let retrieval agents find canonical content without spending tokens on layout markup.",
    signal: "Landmark ratio · heading outline",
  },
  {
    index: "04",
    id: "extract",
    name: "Extract",
    accent: "#D96B96",
    icon: "database",
    tagline: "Entities and Schema.org graphs",
    summary:
      "JSON-LD, OpenGraph and pricing offers give answer engines facts to cite — organization, product and price — instead of guesses.",
    signal: "Entities · metadata integrity",
  },
  {
    index: "05",
    id: "understand",
    name: "Understand",
    accent: "#FF8A3D",
    icon: "spark",
    tagline: "Agent-ready output and Fix-Pack",
    summary:
      "Everything resolves into machine-readable JSON, a deployable `/llms.txt` and a Fix-Pack ZIP with drop-in patches for your codebase.",
    signal: "JSON · llms.txt · Fix-Pack",
  },
] as const satisfies ReadonlyArray<{
  index: string;
  id: string;
  name: string;
  accent: string;
  icon: BrandIconName;
  tagline: string;
  summary: string;
  signal: string;
}>;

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
