import type { BrandIconName } from "@/components/brand/BrandIcon";

/**
 * The five layers of the headless surface compiler, top of the glass stack
 * (01) to the ember baseplate (05): one uninterrupted path from the raw HTTP
 * response to a live hosted MCP surface. Directive-free on purpose:
 * importable from server components, client components and the WebGL scene
 * alike. In `summary`, backticks mark inline code (rendered in JetBrains
 * Mono, see acts.ts).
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
    tagline: "Landmarks, @graph and verified offers",
    summary:
      "Semantic DOM landmarks, a Schema.org `@graph` and verified Offer prices turn layout markup into entities an agent can quote.",
    signal: "Landmarks · @graph · Offer prices",
  },
  {
    index: "04",
    id: "compile",
    name: "Compile",
    accent: "#D96B96",
    icon: "layers",
    tagline: "A 10-file Headless Kit for any host",
    summary:
      "Ten SHA-256 verified drop-in files, from `llms.txt` and `mcp-server-starter.ts` to `markdown-middleware.ts` and `MANIFEST.sha256`, with zero CDN lock-in.",
    signal: "10 files · SHA-256 · host-agnostic",
  },
  {
    index: "05",
    id: "deploy",
    name: "Deploy",
    accent: "#FF8A3D",
    icon: "spark",
    tagline: "A live hosted MCP surface",
    summary:
      "One click publishes `/api/surface/<domain>/mcp`: four live tools that Claude, ChatGPT, Copilot and ambient optical HUDs call without touching your storefront.",
    signal: "Hosted MCP · 4 tools · Generative UI",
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
