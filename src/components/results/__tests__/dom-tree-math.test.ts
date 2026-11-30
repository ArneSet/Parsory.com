import { describe, expect, it } from "vitest";
import type { DomTreeNode } from "@/types/scan";
import { computeEffectiveTokens } from "../dom-tree-math";
import { formatPercent } from "../report-model";

function node(tag: string, tokenEstimate: number, children: DomTreeNode[] = []): DomTreeNode {
  return { tag, selector: tag, role: "generic", nodeCount: 1, tokenEstimate, children };
}

describe("computeEffectiveTokens", () => {
  it("lifts a parent to the sum of its children so shares add up", () => {
    const head = node("head", 17);
    const body = node("body", 990);
    const html = node("html", 1000, [head, body]);
    const totals = computeEffectiveTokens(html);

    const root = totals.get(html) ?? 0;
    expect(root).toBe(1007);
    const headShare = (totals.get(head) ?? 0) / root;
    const bodyShare = (totals.get(body) ?? 0) / root;
    expect(formatPercent(headShare)).toBe("1.7%");
    expect(formatPercent(bodyShare)).toBe("98.3%");
    expect(headShare + bodyShare).toBeCloseTo(1, 10);
  });

  it("keeps a parent's own estimate when it exceeds its children", () => {
    const main = node("main", 40);
    const body = node("body", 120, [main]);
    const totals = computeEffectiveTokens(body);
    expect(totals.get(body)).toBe(120);
    expect(totals.get(main)).toBe(40);
  });

  it("handles deep trees iteratively and ignores bad estimates", () => {
    let leaf = node("span", 5);
    const deepest = leaf;
    for (let i = 0; i < 20_000; i++) leaf = node("div", Number.NaN, [leaf]);
    const totals = computeEffectiveTokens(leaf);
    expect(totals.get(leaf)).toBe(5);
    expect(totals.get(deepest)).toBe(5);
    expect(computeEffectiveTokens(null).has(deepest)).toBe(false);
  });
});
