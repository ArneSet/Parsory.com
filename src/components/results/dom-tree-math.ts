import type { DomTreeNode } from "@/types/scan";

/**
 * Token totals that can never contradict their children. The scanner
 * estimates every node independently (ceil(text / 4)), so a parent can come
 * out *smaller* than the sum of its children (html 1,000 vs head 17 + body
 * 990), which showed up as "1.7% + 99% = 100.7%". A node's effective total is
 * max(own estimate, sum of its children's effective totals); shares computed
 * against the root's effective total therefore always nest and add up.
 */
export function computeEffectiveTokens(root: DomTreeNode | null): WeakMap<DomTreeNode, number> {
  const totals = new WeakMap<DomTreeNode, number>();
  if (!root) return totals;

  // Iterative post-order: deep, generated DOMs must not blow the call stack.
  const stack: Array<{ node: DomTreeNode; visited: boolean }> = [{ node: root, visited: false }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) break;
    const { node, visited } = entry;
    if (!visited) {
      stack.push({ node, visited: true });
      for (const child of node.children) stack.push({ node: child, visited: false });
      continue;
    }
    const own = Number.isFinite(node.tokenEstimate) ? Math.max(0, node.tokenEstimate) : 0;
    let childSum = 0;
    for (const child of node.children) childSum += totals.get(child) ?? 0;
    totals.set(node, Math.max(own, childSum));
  }
  return totals;
}
