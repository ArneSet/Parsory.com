import type { BrandIconName } from "@/components/brand/BrandIcon";

/**
 * The five glass plates of the audit stack, top (01) to the ember baseplate
 * (05): what Parsory measures about a website before it compiles anything.
 * They are Movement I of the scroll story; Movement II (Compile, Deploy,
 * Ambient) plays in the open space below the stack and has no plates of its
 * own, see acts.ts.
 *
 * Directive-free on purpose: importable from server components, client
 * components and the WebGL scene alike. In `summary`, backticks mark inline
 * code (rendered in JetBrains Mono, see acts.ts).
 */
export const SENSORY_STORY_LAYERS = [
  {
    index: "01",
    id: "perceive",
    name: "Perceive",
    accent: "#6A5CFF",
    icon: "perception",
    tagline: "Raw HTTP vs. headless Chromium",
    summary:
      "Parsory fetches the raw HTTP response and the hydrated Chromium DOM side by side, then measures how much of your copy exists without a browser.",
    signal: "SSR retention · WAF friction",
  },
  {
    index: "02",
    id: "protocols",
    name: "Protocols",
    accent: "#8B5CF6",
    icon: "signal",
    tagline: "The open agent-web protocol suite",
    summary:
      "AI crawler rules, `Content-Signal`, `/llms.txt`, RFC 8288 `Link` headers, the RFC 9727 API Catalog and an MCP Server Card tell agents what they may read and call.",
    signal: "Content-Signal · Link · MCP Server Card",
  },
  {
    index: "03",
    id: "structure",
    name: "Structure",
    accent: "#A855F7",
    icon: "structure",
    tagline: "Semantic landmarks instead of div soup",
    summary:
      "Semantic DOM landmarks such as `<main>`, `<nav>` and `<article>` turn layout markup into a structure a machine can navigate.",
    signal: "Landmarks · headings · token efficiency",
  },
  {
    index: "04",
    id: "extract",
    name: "Extract",
    accent: "#C060D8",
    icon: "database",
    tagline: "A Schema.org @graph of verified facts",
    summary:
      "A Schema.org `@graph` links Organization, WebSite, Product and a verified Offer price, so agents quote facts instead of guessing them.",
    signal: "@graph · entities · Offer prices",
  },
  {
    index: "05",
    id: "diagnose",
    name: "Diagnose",
    accent: "#FF8A3D",
    icon: "spark",
    tagline: "A deterministic 3-pillar verdict",
    summary:
      "Perception, Structure and Operability are scored by deterministic checks, so every blind spot that makes agents skip or misquote a site is traceable.",
    signal: "Perception · Structure · Operability",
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
