import { describe, expect, it } from "vitest";
import { FIX_PACK_FILES } from "@/components/results/fix-pack";
import { getScoreTier, SCORE_TIERS } from "@/components/score/score-tier";
import { HUD_CARD, SURFACE_ENDPOINT } from "@/components/three/sensory/outputCardTexture";
import { DOMAIN_SURFACE_MCP_TOOLS } from "@/lib/surface/compiler";
import { STORY_ACTS } from "../acts";
import { DIAGNOSIS, labelDefs, PILLARS } from "../productArtifacts";
import { AGENTS, KIT_CALLOUTS, KIT_FILE_COUNT } from "../stageLayout";

/*
 * The scroll story is the product pitch: every file it names, every tool it
 * counts and every verdict it shows has to be something Parsory really
 * ships. These tie the 3D artifacts to the product's own sources of truth.
 */
describe("the story only shows what the product ships", () => {
  it("scores the example verdict on Parsory's own tiers, and tells the same figures in copy and in 3D", () => {
    expect(DIAGNOSIS.tier).toBe(getScoreTier(DIAGNOSIS.score).label);
    expect(getScoreTier(DIAGNOSIS.potential)).toBe(SCORE_TIERS[0]);
    expect(STORY_ACTS[4].stat.from.value).toBe(`${DIAGNOSIS.score}/100`);
    expect(STORY_ACTS[4].stat.to.value).toBe(`${DIAGNOSIS.potential}/100`);
    for (const isMobile of [false, true]) {
      const verdict = labelDefs(isMobile).filter((def) => def.act === 4 && def.spec.text === `${DIAGNOSIS.score}/100`);
      expect(verdict).toHaveLength(1);
      expect(verdict[0]?.spec.suffix).toMatchObject({ kind: "text", text: DIAGNOSIS.tier });
    }
  });

  it("diagnoses the three pillars the report scores, each on its 0-100 scale", () => {
    expect(PILLARS.map((pillar) => pillar.name)).toEqual(["Perception", "Structure", "Operability"]);
    for (const { name, score } of PILLARS) {
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
      expect(STORY_ACTS[4].sentence).toContain(name);
    }
    // Act 03 quotes the Structure pillar of the same example audit.
    expect(STORY_ACTS[2].stat.from.value).toBe(`${PILLARS[1].score}%`);
  });

  it("names real Headless Kit files in act 06, each on its own place in the kit, and counts all of them", () => {
    expect(KIT_FILE_COUNT).toBe(FIX_PACK_FILES.length);
    for (const [card, spec] of KIT_CALLOUTS) expect(spec.text).toBe(FIX_PACK_FILES[card]);
    for (const isMobile of [false, true]) {
      const pills = labelDefs(isMobile)
        .filter((def) => def.act === 5)
        .map((def) => def.spec.text);
      expect(pills).toEqual(KIT_CALLOUTS.map(([, spec]) => spec.text));
    }
    expect(STORY_ACTS[5].stat.to.value).toBe(String(FIX_PACK_FILES.length));
  });

  it("serves the hosted surface's real MCP tools in act 07 and counts all of them", () => {
    const live: string[] = DOMAIN_SURFACE_MCP_TOOLS.map((tool) => tool.name);
    expect([...SURFACE_ENDPOINT.tools]).toEqual(live);
    expect(STORY_ACTS[6].stat.to.value).toBe(String(live.length));
    for (const isMobile of [false, true]) {
      const pills = labelDefs(isMobile)
        .filter((def) => def.act === 6)
        .map((def) => def.spec.text);
      for (const agent of AGENTS) {
        expect(pills).toContain(agent);
        expect(STORY_ACTS[6].sentence).toContain(agent);
      }
    }
  });

  it("projects a card in act 08 that one real tool call returns", () => {
    const live: string[] = DOMAIN_SURFACE_MCP_TOOLS.map((tool) => tool.name);
    expect(live).toContain(HUD_CARD.tool);
    // The pane stands alone: act 08 carries no callouts of its own.
    for (const isMobile of [false, true]) {
      expect(labelDefs(isMobile).filter((def) => def.act === 7)).toHaveLength(0);
    }
  });
});
