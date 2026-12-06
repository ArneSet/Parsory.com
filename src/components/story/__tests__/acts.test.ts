import { describe, expect, it } from "vitest";
import {
  actCounter,
  actFocusProgress,
  actFromProgress,
  headlineLines,
  headlineSegments,
  movementOfAct,
  RAIL_LENGTH,
  RAIL_METRICS,
  railFraction,
  railTickOffset,
  splitInlineCode,
  STORY_ACTS,
  STORY_MOVEMENTS,
  type StoryActContent,
} from "../acts";
import { ACT_STARTS, STORY_ACT_COUNT, STORY_LAYER_COUNT } from "../choreography";
import { SENSORY_STORY_LAYERS } from "../layers";
import type { StoryAct } from "../types";

const ACTS: ReadonlyArray<StoryActContent> = STORY_ACTS;
const ALL_ACTS = [0, 1, 2, 3, 4, 5, 6, 7] as const satisfies readonly StoryAct[];

describe("story acts", () => {
  it("tells eight acts: five on the glass plates, three on the open stage", () => {
    expect(ACTS).toHaveLength(STORY_ACT_COUNT);
    expect(ACTS.map((act) => act.id)).toEqual([
      "perceive", "protocols", "structure", "extract", "diagnose", "compile", "deploy", "ambient",
    ]);
    expect(ACTS.map((act) => act.index)).toEqual(["01", "02", "03", "04", "05", "06", "07", "08"]);
  });

  it("gives each audit act its own plate, in stack order, and no plate to the stage acts", () => {
    expect(SENSORY_STORY_LAYERS).toHaveLength(STORY_LAYER_COUNT);
    ACTS.forEach((act, index) => {
      if (index < STORY_LAYER_COUNT) {
        expect(act.layer).toBe(SENSORY_STORY_LAYERS[index]);
        expect([act.index, act.name, act.accent]).toEqual([act.layer?.index, act.layer?.name, act.layer?.accent]);
      } else {
        expect(act.layer).toBeUndefined();
      }
    });
  });

  it("splits the acts into two movements with nothing left over", () => {
    expect(STORY_MOVEMENTS.map((movement) => [movement.label, movement.first, movement.last])).toEqual([
      ["Audit", 0, 4],
      ["Deploy", 5, 7],
    ]);
    for (const act of ALL_ACTS) {
      const movement = movementOfAct(act);
      expect(ACTS[act]?.movement).toBe(movement.id);
      expect(STORY_MOVEMENTS.filter((candidate) => act >= candidate.first && act <= candidate.last)).toEqual([movement]);
    }
  });

  it("carries the eight editorial headlines and minimal counters", () => {
    expect(ACTS.map((act) => act.headline)).toEqual([
      "See what survives without JavaScript.",
      "Speak every open agent protocol.",
      "Turn div soup into structure.",
      "Extract facts agents can quote.",
      "Know why agents skip you.",
      "Compile a Headless Kit for any host.",
      "Open the second door.",
      "Built for the post-browser era.",
    ]);
    expect(ACTS.map(actCounter)).toEqual([
      "01 — Perceive",
      "02 — Protocols",
      "03 — Structure",
      "04 — Extract",
      "05 — Diagnose",
      "06 — Compile",
      "07 — Deploy",
      "08 — Ambient",
    ]);
  });

  it("tells the arc with the measured figures of each act", () => {
    expect(ACTS.map(({ stat }) => `${stat.from.value} -> ${stat.to.value}`)).toEqual([
      "17% -> 100%",
      "1/6 -> 6/6",
      "28% -> 96%",
      "0 -> 4",
      "34/100 -> 96/100",
      "0 -> 10",
      "0 -> 4",
      "Browser-only -> Ambient-ready",
    ]);
  });

  it("says each act in exactly one short sentence", () => {
    for (const act of ACTS) {
      expect(act.sentence).toMatch(/\.$/);
      expect(act.sentence.slice(0, -1)).not.toMatch(/[.!?]\s/);
      // What the reader sees: the backticks around inline code are markup.
      expect(act.sentence.replaceAll("`", "").length).toBeLessThanOrEqual(120);
    }
  });

  it("never sells the category Parsory left behind", () => {
    for (const act of ACTS) {
      const copy = [act.headline, act.sentence, act.stat.from.label, act.stat.to.label, act.layer?.tagline, act.layer?.summary].join(" ");
      expect(copy).not.toMatch(/scanner|fix-pack|physical intelligence|spatial intelligence/i);
    }
    expect(ACTS[6]?.sentence).toContain("/api/surface/<domain>/mcp");
  });

  it("places every stat line inside 0..1 with from <= to", () => {
    for (const { stat } of ACTS) {
      const [from, to] = stat.line;
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeLessThanOrEqual(1);
      expect(from).toBeLessThanOrEqual(to);
      expect(stat.from.value && stat.to.value).toBeTruthy();
      // A figure says what it counts on both ends, or (a word stat) on neither.
      expect(Boolean(stat.from.label)).toBe(Boolean(stat.to.label));
    }
  });

  it("breaks headlines only between sentences", () => {
    expect(headlineLines("Allow search bots. Guard your data.")).toEqual(["Allow search bots.", "Guard your data."]);
    expect(headlineLines("Turn div soup into structure.")).toEqual(["Turn div soup into structure."]);
  });

  it("keeps the space between sentences in the rendered DOM text", () => {
    expect(headlineSegments("Allow search bots. Guard your data.")).toEqual(["Allow search bots. ", "Guard your data."]);
    expect(headlineSegments("One.  Two!\nThree?")).toEqual(["One. ", "Two! ", "Three?"]);
    for (const act of ACTS) {
      // What a crawler or screen reader gets when it concatenates the line blocks.
      expect(headlineSegments(act.headline).join("")).toBe(act.headline);
      expect(headlineSegments(act.headline).join("")).not.toMatch(/[.!?]\S/);
    }
  });

  it("switches acts exactly at the shared choreography thresholds", () => {
    expect(actFromProgress(0)).toBe(0);
    ACT_STARTS.forEach((start, index) => {
      if (index === 0) return;
      expect(actFromProgress(start - 1e-6)).toBe(index - 1);
      expect(actFromProgress(start)).toBe(index);
    });
    expect(actFromProgress(1)).toBe(STORY_ACT_COUNT - 1);
    expect(actFromProgress(1.5)).toBe(STORY_ACT_COUNT - 1);
    expect(actFromProgress(-0.2)).toBe(0);
  });

  it("lands every act jump inside its own act", () => {
    for (const act of ALL_ACTS) {
      expect(actFromProgress(actFocusProgress(act))).toBe(act);
    }
  });
});

describe("grouped scrubber rail", () => {
  it("spaces the ticks evenly inside a movement and sets the second movement apart", () => {
    const offsets = ALL_ACTS.map(railTickOffset);
    offsets.forEach((offset, index) => {
      if (index === 0) return expect(offset).toBe(0);
      const step = offset - (offsets[index - 1] ?? 0);
      const startsMovement = STORY_MOVEMENTS.some((movement) => movement.first === index);
      expect(step).toBeCloseTo(RAIL_METRICS.tick + (startsMovement ? RAIL_METRICS.movementGap : 0), 10);
    });
    expect(RAIL_LENGTH).toBe(offsets[offsets.length - 1]);
  });

  it("meets every tick exactly where its act settles", () => {
    for (const act of ALL_ACTS) {
      expect(railFraction(act)).toBeCloseTo(railTickOffset(act) / RAIL_LENGTH, 10);
    }
    expect(railFraction(0)).toBe(0);
    expect(railFraction(STORY_ACT_COUNT - 1)).toBe(1);
  });

  it("fills monotonically and never leaves 0..1", () => {
    let previous = -Infinity;
    for (let position = -1; position <= STORY_ACT_COUNT; position += 0.01) {
      const fraction = railFraction(position);
      expect(fraction).toBeGreaterThanOrEqual(0);
      expect(fraction).toBeLessThanOrEqual(1);
      expect(fraction).toBeGreaterThanOrEqual(previous);
      previous = fraction;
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
