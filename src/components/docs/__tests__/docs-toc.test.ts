import { describe, expect, it } from "vitest";
import { pickActiveSection } from "../DocsToc";

const sections = [
  { id: "overview", top: -900 },
  { id: "authentication", top: -200 },
  { id: "create-scan", top: 150 },
  { id: "get-scan", top: 620 },
  { id: "errors", top: 1400 },
];

describe("pickActiveSection", () => {
  it("returns the last section whose top crossed the reading line", () => {
    expect(pickActiveSection(sections, 270, false)).toBe("create-scan");
    expect(pickActiveSection(sections, 100, false)).toBe("authentication");
  });

  it("keeps the first section before anything crosses the line", () => {
    expect(pickActiveSection([{ id: "a", top: 500 }, { id: "b", top: 900 }], 270, false)).toBe("a");
  });

  it("hands the marker to the last section at the bottom of the page", () => {
    expect(pickActiveSection(sections, 270, true)).toBe("errors");
  });

  it("always yields exactly one id, or null without sections", () => {
    expect(pickActiveSection([], 270, false)).toBeNull();
    for (const line of [-1000, 0, 270, 5000]) {
      expect(typeof pickActiveSection(sections, line, false)).toBe("string");
    }
  });
});
