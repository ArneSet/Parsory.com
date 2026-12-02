import { describe, expect, it } from "vitest";
import { actCounter, actFocusProgress, actFromProgress, headlineLines, splitInlineCode, STORY_ACTS } from "../acts";
import { LAYER_STARTS } from "../choreography";

describe("story acts", () => {
  it("has one act per perception layer, in order", () => {
    expect(STORY_ACTS.map((act) => act.layer.id)).toEqual(["perceive", "parse", "structure", "extract", "understand"]);
  });

  it("carries the five editorial headlines and minimal counters", () => {
    expect(STORY_ACTS.map((act) => act.headline)).toEqual([
      "See what survives without JavaScript.",
      "Allow search bots. Guard your data.",
      "Turn div soup into clear hierarchy.",
      "Give agents verified facts, not guesses.",
      "Ship a clean manifest in one click.",
    ]);
    expect(STORY_ACTS.map(actCounter)).toEqual([
      "01 — Perceive",
      "02 — Parse",
      "03 — Structure",
      "04 — Extract",
      "05 — Understand",
    ]);
  });

  it("says each act in exactly one short sentence", () => {
    for (const act of STORY_ACTS) {
      expect(act.sentence).toMatch(/\.$/);
      expect(act.sentence.slice(0, -1)).not.toMatch(/[.!?]\s/);
      expect(act.sentence.length).toBeLessThanOrEqual(110);
    }
  });

  it("places every stat line inside 0..1 with from <= to", () => {
    for (const { stat } of STORY_ACTS) {
      const [from, to] = stat.line;
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeLessThanOrEqual(1);
      expect(from).toBeLessThanOrEqual(to);
      expect(stat.from.value && stat.from.label && stat.to.value && stat.to.label).toBeTruthy();
    }
  });

  it("breaks headlines only between sentences", () => {
    expect(headlineLines("Allow search bots. Guard your data.")).toEqual(["Allow search bots.", "Guard your data."]);
    expect(headlineLines("Turn div soup into clear hierarchy.")).toEqual(["Turn div soup into clear hierarchy."]);
  });

  it("switches acts exactly at the shared choreography thresholds", () => {
    expect(actFromProgress(0)).toBe(0);
    LAYER_STARTS.forEach((start, index) => {
      if (index === 0) return;
      expect(actFromProgress(start - 1e-6)).toBe(index - 1);
      expect(actFromProgress(start)).toBe(index);
    });
    expect(actFromProgress(1)).toBe(4);
    expect(actFromProgress(1.5)).toBe(4);
    expect(actFromProgress(-0.2)).toBe(0);
  });

  it("lands every act jump inside its own act", () => {
    for (const act of [0, 1, 2, 3, 4] as const) {
      expect(actFromProgress(actFocusProgress(act))).toBe(act);
    }
  });
});

describe("splitInlineCode", () => {
  it("separates backtick-marked code from prose", () => {
    expect(splitInlineCode("on `/llms.txt`, so agents")).toEqual([
      { code: false, text: "on " },
      { code: true, text: "/llms.txt" },
      { code: false, text: ", so agents" },
    ]);
  });

  it("handles leading code and plain text", () => {
    expect(splitInlineCode("`<main>` first")).toEqual([
      { code: true, text: "<main>" },
      { code: false, text: " first" },
    ]);
    expect(splitInlineCode("no code")).toEqual([{ code: false, text: "no code" }]);
  });
});
