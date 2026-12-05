import { describe, expect, it } from "vitest";
import {
  actCounter,
  actFocusProgress,
  actFromProgress,
  headlineLines,
  headlineSegments,
  splitInlineCode,
  STORY_ACTS,
} from "../acts";
import { LAYER_STARTS } from "../choreography";

describe("story acts", () => {
  it("has one act per layer, from perception to deployment", () => {
    expect(STORY_ACTS.map((act) => act.layer.id)).toEqual(["perceive", "protocols", "structure", "compile", "deploy"]);
  });

  it("carries the five editorial headlines and minimal counters", () => {
    expect(STORY_ACTS.map((act) => act.headline)).toEqual([
      "See what survives without JavaScript.",
      "Speak every open agent protocol.",
      "Turn div soup into verified facts.",
      "Compile a Headless Kit for any host.",
      "One click. A live MCP server.",
    ]);
    expect(STORY_ACTS.map(actCounter)).toEqual([
      "01 — Perceive",
      "02 — Protocols",
      "03 — Structure",
      "04 — Compile",
      "05 — Deploy",
    ]);
  });

  it("tells the arc with the measured figures of each layer", () => {
    expect(STORY_ACTS.map(({ stat }) => `${stat.from.value} -> ${stat.to.value}`)).toEqual([
      "17% -> 100%",
      "1/6 -> 6/6",
      "0 -> 4",
      "0 -> 10",
      "0 -> 4",
    ]);
  });

  it("says each act in exactly one short sentence", () => {
    for (const act of STORY_ACTS) {
      expect(act.sentence).toMatch(/\.$/);
      expect(act.sentence.slice(0, -1)).not.toMatch(/[.!?]\s/);
      expect(act.sentence.length).toBeLessThanOrEqual(110);
    }
  });

  it("never sells the category Parsory left behind", () => {
    for (const act of STORY_ACTS) {
      const copy = [act.headline, act.sentence, act.stat.from.label, act.stat.to.label, act.layer.tagline, act.layer.summary].join(" ");
      expect(copy).not.toMatch(/scanner|agent-ready|fix-pack/i);
    }
    expect(STORY_ACTS[4].sentence).toContain("/api/surface/<domain>/mcp");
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
    expect(headlineLines("Turn div soup into verified facts.")).toEqual(["Turn div soup into verified facts."]);
  });

  it("keeps the space between sentences in the rendered DOM text", () => {
    expect(headlineSegments("Allow search bots. Guard your data.")).toEqual(["Allow search bots. ", "Guard your data."]);
    expect(headlineSegments("One.  Two!\nThree?")).toEqual(["One. ", "Two! ", "Three?"]);
    for (const act of STORY_ACTS) {
      // What a crawler or screen reader gets when it concatenates the line blocks.
      expect(headlineSegments(act.headline).join("")).toBe(act.headline);
      expect(headlineSegments(act.headline).join("")).not.toMatch(/[.!?]\S/);
    }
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
