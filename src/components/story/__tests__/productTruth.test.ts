import { describe, expect, it } from "vitest";
import { FIX_PACK_FILES } from "@/components/results/fix-pack";
import { HUD_CARD, SURFACE_ENDPOINT } from "@/components/three/sensory/outputCardTexture";
import { DOMAIN_SURFACE_MCP_TOOLS } from "@/lib/surface/compiler";
import { STORY_ACTS } from "../acts";
import { labelDefs } from "../productArtifacts";

/*
 * The scroll story is the product pitch: every file it names and every tool
 * it counts has to be something Parsory really ships. These tie the 3D
 * artifacts to the product's own sources of truth.
 */
describe("the story only shows what the product ships", () => {
  it("names real Headless Kit files in Act 04 and counts all of them", () => {
    const kit: readonly string[] = FIX_PACK_FILES;
    for (const isMobile of [false, true]) {
      const pills = labelDefs(isMobile)
        .filter((def) => def.act === 3)
        .map((def) => def.spec.text);
      expect(pills.length).toBeGreaterThan(0);
      for (const file of pills) expect(kit).toContain(file);
    }
    expect(STORY_ACTS[3].stat.to.value).toBe(String(FIX_PACK_FILES.length));
  });

  it("serves the hosted surface's real MCP tools in Act 05 and counts all of them", () => {
    const live: string[] = DOMAIN_SURFACE_MCP_TOOLS.map((tool) => tool.name);
    expect([...SURFACE_ENDPOINT.tools]).toEqual(live);
    expect(live).toContain(HUD_CARD.tool);
    expect(STORY_ACTS[4].stat.to.value).toBe(String(live.length));
  });
});
