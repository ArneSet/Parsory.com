import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Guardrails for everything the roadmap ships: the page, the scroll shell,
 * the WebGL world and its shaders. Tags drawn inside the canvas are public
 * copy too, so the sources themselves are read here, not just the data.
 */

const ROOT = path.resolve(__dirname, "../../../..");

function sourcesUnder(relative: string): string[] {
  const absolute = path.join(ROOT, relative);
  if (statSync(absolute).isFile()) return [absolute];
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "__tests__") return [];
    const child = path.join(relative, entry.name);
    return entry.isDirectory() ? sourcesUnder(child) : /\.tsx?$/.test(entry.name) ? [path.join(ROOT, child)] : [];
  });
}

const FILES = [
  "src/app/roadmap/page.tsx",
  "src/components/roadmap",
  "src/components/three/RoadmapHorizonCanvas.tsx",
  "src/components/three/roadmap",
  "src/components/three/shaders/expeditionKit.ts",
  "src/components/three/shaders/expeditionAtmosphere.ts",
].flatMap(sourcesUnder);
const SOURCES = FILES.map((file) => ({ name: path.relative(ROOT, file).replace(/\\/g, "/"), text: readFileSync(file, "utf8") }));
const sourceOf = (name: string) => SOURCES.find((source) => source.name === name)?.text ?? "";

describe("roadmap sources", () => {
  it("cover the page, the shell, the world and its exhibits", () => {
    const names = SOURCES.map((source) => source.name);
    for (const expected of [
      "src/app/roadmap/page.tsx",
      "src/components/roadmap/phases.ts",
      "src/components/roadmap/timeline.ts",
      "src/components/roadmap/route.ts",
      "src/components/roadmap/RoadmapExperience.tsx",
      "src/components/roadmap/RoadmapFallbackArt.tsx",
      "src/components/three/RoadmapHorizonCanvas.tsx",
      "src/components/three/roadmap/world.ts",
      "src/components/three/roadmap/exhibits/index.ts",
    ]) {
      expect(names, expected).toContain(expected);
    }
  });

  it("carry no emoji or pictographs, in copy, tags or comments", () => {
    for (const { name, text } of SOURCES) {
      expect(text.match(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u)?.[0], name).toBeUndefined();
    }
  });

  it("never use the retired names, internal vocabulary, a cliche label or an unbacked price", () => {
    for (const { name, text } of SOURCES) {
      expect(text, name).not.toMatch(/agent[- ]ready scanner|fix[- ]pack/i);
      expect(text, name).not.toMatch(/physical intelligence|spatial intelligence/i);
      expect(text, name).not.toMatch(/north star/i);
      expect(text, name).not.toMatch(/\bv4\.\d|49\s?€|€\s?49/);
    }
  });

  it("import nothing beyond the packages the project already ships", () => {
    const allowed = /^(react|next\/(dynamic|link)|next|three|@react-three\/fiber|gsap|gsap\/ScrollTrigger|lucide-react)$/;
    for (const { name, text } of SOURCES) {
      for (const [, specifier = ""] of text.matchAll(/from\s+"([^"]+)"/g)) {
        if (specifier.startsWith("@/") || specifier.startsWith(".")) continue;
        expect(specifier, `${name} imports ${specifier}`).toMatch(allowed);
      }
    }
  });

  it("load nothing from the network at run time: no models, images or remote fonts", () => {
    for (const { name, text } of SOURCES) {
      expect(text, name).not.toMatch(/\.(glb|gltf|hdr|exr|obj|fbx|png|jpe?g|webp|mp4|woff2?)\b/i);
      expect(text, name).not.toMatch(/https?:\/\/(?!parsory\.com)/);
      expect(text, name).not.toMatch(/GLTFLoader|TextureLoader|FontLoader|useGLTF|useTexture/);
    }
  });
});

describe("roadmap page", () => {
  const page = sourceOf("src/app/roadmap/page.tsx");

  it("stays a server component that exports its metadata, dated 2026 to 2028+", () => {
    expect(page).not.toMatch(/["']use client["']/);
    expect(page).toMatch(/export const metadata: Metadata = \{/);
    expect(page).toContain("Roadmap (2026 → 2028+)");
    expect(page).toContain('alternates: { canonical: "/roadmap" }');
    expect(page).toMatch(/return <RoadmapExperience \/>/);
  });
});

describe("roadmap shell", () => {
  const shell = sourceOf("src/components/roadmap/RoadmapExperience.tsx");
  const canvas = sourceOf("src/components/three/RoadmapHorizonCanvas.tsx");
  const world = sourceOf("src/components/three/roadmap/world.ts");

  it("sizes the runway, the rail and the counters from the phase list, never from a literal count", () => {
    expect(shell).toContain("const TIMELINE = timelineFromPhases(ROADMAP_PHASES);");
    expect(shell).toContain("const COUNT = ROADMAP_PHASES.length;");
    expect(shell).toMatch(/runwayHeight\(TIMELINE, "compact"\)/);
    expect(shell).toMatch(/runwayHeight\(TIMELINE, "wide"\)/);
    expect(shell).toMatch(/gridTemplateColumns: `repeat\(\$\{COUNT\}, minmax\(0, 1fr\)\)`/);
    for (const text of [shell, canvas, world]) {
      expect(text).not.toMatch(/repeat\(\s*[56]\s*,|length\s*===?\s*[56]\b|<\s*[56]\s*;\s*\w+\+\+|\[0, 1, 2, 3, 4/);
      expect(text).not.toMatch(/\b(five|six) (phases|stages|milestones|exhibits|stations)\b/i);
    }
  });

  it("builds the world from the phases and the timeline it is handed", () => {
    expect(canvas).toMatch(/createExpeditionWorld\(\{ phases, timeline, lite, stacked \}\)/);
    expect(world).toMatch(/resolveExhibit\(phase\.exhibit\)/);
    expect(world).toMatch(/createRoute\(timeline, exhibits\.map/);
  });

  it("keeps the scene on the scroll clock: no timers anywhere in the world or its canvas", () => {
    expect(canvas).toMatch(/useHydrated/);
    expect(canvas).not.toMatch(/setInterval|setTimeout/);
    expect(world).not.toMatch(/setInterval|setTimeout|Date\.now|performance\.now/);
  });

  it("degrades without WebGL or with reduced motion, and cleans up after itself", () => {
    expect(canvas).toContain("REDUCED_MOTION_QUERY");
    expect(canvas).toContain("webglcontextlost");
    expect(canvas).toContain("SceneErrorBoundary");
    expect(canvas).toMatch(/model\.prewarm\(gl, scene, camera\)/);
    expect(canvas).toMatch(/model\.dispose\(\)/);
    expect(shell).toMatch(/dynamic\(\s*\(\) => import\("@\/components\/three\/RoadmapHorizonCanvas"\)/);
    expect(shell).toContain("{ ssr: false }");
    expect(shell).toContain("<RoadmapFallbackArt");
  });

  it("ends on the two exits the page hands off to", () => {
    expect(shell).toContain("ROADMAP_COPY.exit.primary.href");
    expect(shell).toContain("ROADMAP_COPY.exit.secondary.href");
  });
});
