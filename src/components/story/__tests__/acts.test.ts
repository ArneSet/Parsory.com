import { describe, expect, it } from "vitest";
import { actFocusProgress, actFromProgress, splitInlineCode, STORY_ACTS } from "../acts";
import { LAYER_STARTS } from "../choreography";

describe("story acts", () => {
  it("has one act per perception layer, in order", () => {
    expect(STORY_ACTS.map((act) => act.layer.id)).toEqual(["perceive", "parse", "structure", "extract", "understand"]);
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
