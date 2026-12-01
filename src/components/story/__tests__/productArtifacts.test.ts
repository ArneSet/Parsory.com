import { describe, expect, it } from "vitest";
import { resolveOverlaps, stepVisibility, type ScreenRect } from "../productArtifacts";

function rect(sx: number, sy: number, sw = 120, sh = 26): ScreenRect {
  return { sx, sy, sw, sh, pixelsPerUnit: 100, placedY: 0, targetUp: 0, targetRight: 0 };
}

function overlap(a: ScreenRect, b: ScreenRect): boolean {
  const ax = a.sx + a.targetRight * a.pixelsPerUnit;
  const bx = b.sx + b.targetRight * b.pixelsPerUnit;
  return Math.abs(ax - bx) < (a.sw + b.sw) / 2 && Math.abs(a.placedY - b.placedY) < (a.sh + b.sh) / 2;
}

describe("stepVisibility", () => {
  it("never shows two acts at once, however fast the acts change", () => {
    const visibility = [0, 0, 0, 0, 0];
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let act = 0;
    for (let frame = 0; frame < 5000; frame++) {
      if (random() < 0.08) act = Math.floor(random() * 5);
      stepVisibility(visibility, act, 1 / 60);
      expect(visibility.filter((value) => value > 0).length).toBeLessThanOrEqual(1);
    }
  });

  it("hands over to the new act once the old one has faded out", () => {
    const visibility = [1, 0, 0, 0, 0];
    stepVisibility(visibility, 1, 0.1);
    expect(visibility[0]).toBeGreaterThan(0);
    expect(visibility[1]).toBe(0);
    for (let i = 0; i < 30; i++) stepVisibility(visibility, 1, 1 / 60);
    expect(visibility[0]).toBe(0);
    expect(visibility[1]).toBeGreaterThan(0);
  });
});

describe("resolveOverlaps", () => {
  it("separates labels that collide, moving them up only", () => {
    const labels = [rect(0, 0), rect(40, 10), rect(-30, -5), rect(300, 0)];
    const before = labels.map((label) => label.sy);
    resolveOverlaps(labels, 720);
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        expect(overlap(labels[i]!, labels[j]!)).toBe(false);
      }
    }
    for (const label of labels) {
      expect(label.targetUp).toBeGreaterThanOrEqual(0);
      expect(before).toContain(label.sy);
    }
  });

  it("leaves labels that already stand apart untouched", () => {
    const labels = [rect(-300, 0), rect(0, 0), rect(300, 0)];
    resolveOverlaps(labels, 720);
    expect(labels.every((label) => label.targetUp === 0 && label.targetRight === 0)).toBe(true);
  });

  it("pulls a label back inside the canvas edge", () => {
    const [label] = [rect(180, 0, 120)];
    resolveOverlaps([label!], 200);
    // Right edge 240 px would cross the 190 px limit (200 - 10 px margin).
    expect(label!.targetRight * label!.pixelsPerUnit).toBeCloseTo(-50);
  });
});
