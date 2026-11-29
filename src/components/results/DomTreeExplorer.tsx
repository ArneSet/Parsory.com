"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronRight, FolderTree, Info } from "lucide-react";
import { EYEBROW_CLASS, PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { DomTreeNode } from "@/types/scan";

const INDENT_PX = 16;
const ROW_INSET_PX = 6;
/** Expanded on first render so the map opens at html > body > main. */
const PRIMARY_TAGS = new Set(["html", "body", "main", "article"]);
/** Trees this small open fully: nothing to hide, and no empty well. */
const SHALLOW_NODE_LIMIT = 18;
/** At or below this many mapped nodes the map gets an explanatory note. */
const SPARSE_MAP_LIMIT = 6;

interface TreeRow {
  path: string;
  node: DomTreeNode;
  depth: number;
  parentPath: string | null;
  posInSet: number;
  setSize: number;
}

function walkTree(root: DomTreeNode, visit: (row: TreeRow) => boolean) {
  const step = (node: DomTreeNode, path: string, depth: number, parentPath: string | null, posInSet: number, setSize: number) => {
    const descend = visit({ path, node, depth, parentPath, posInSet, setSize });
    if (!descend) return;
    node.children.forEach((child, index) =>
      step(child, `${path}.${index}`, depth + 1, path, index + 1, node.children.length),
    );
  };
  step(root, "0", 0, null, 1, 1);
}

function indexTree(root: DomTreeNode | null): Map<string, TreeRow> {
  const index = new Map<string, TreeRow>();
  if (root) {
    walkTree(root, (row) => {
      index.set(row.path, row);
      return true;
    });
  }
  return index;
}

function initialExpanded(index: Map<string, TreeRow>): Set<string> {
  const expanded = new Set<string>();
  const shallow = index.size <= SHALLOW_NODE_LIMIT;
  for (const row of index.values()) {
    if (row.node.children.length === 0) continue;
    if (shallow || row.depth <= 1 || PRIMARY_TAGS.has(row.node.tag)) expanded.add(row.path);
  }
  return expanded;
}

function initialSelection(index: Map<string, TreeRow>): string {
  const rows = [...index.values()];
  return (
    rows.find((row) => row.node.tag === "main")?.path ??
    rows.find((row) => row.node.tag === "body")?.path ??
    "0"
  );
}

function formatShare(share: number): string {
  if (share <= 0) return "0%";
  const pct = share * 100;
  if (pct < 0.1) return "<0.1%";
  return pct < 10 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
}

function SelectorLabel({ selector, selected }: { selector: string; selected: boolean }) {
  const match = /^([a-z0-9-]+)(.*)$/i.exec(selector);
  const tag = match?.[1] ?? selector;
  const qualifier = match?.[2] ?? "";
  return (
    <span className="min-w-0 flex-1 truncate font-mono text-xs">
      <span className={selected ? "font-semibold text-white" : "text-[#E6E9F5]"}>{tag}</span>
      {qualifier && <span className={selected ? "text-white/80" : "text-[#C4A1FF]/90"}>{qualifier}</span>}
    </span>
  );
}

function StatCell({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
      <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#9BA3B3]">{label}</dt>
      <dd className="parsory-tabular mt-1 truncate font-mono text-[13px] font-semibold" style={{ color: tone ?? "#E6E9F5" }}>
        {value}
      </dd>
    </div>
  );
}

/**
 * Semantic DOM map as a keyboard-navigable ARIA tree with indent guide rails,
 * token-share micro bars and a Node Telemetry Inspector for the selection.
 */
export function DomTreeExplorer({ tree }: { tree: DomTreeNode | null }) {
  const index = useMemo(() => indexTree(tree), [tree]);
  const [expanded, setExpanded] = useState(() => initialExpanded(index));
  const [selectedPath, setSelectedPath] = useState(() => initialSelection(index));
  const rowRefs = useRef(new Map<string, HTMLLIElement>());

  const rows = useMemo(() => {
    const visible: TreeRow[] = [];
    if (tree) {
      walkTree(tree, (row) => {
        visible.push(row);
        return expanded.has(row.path);
      });
    }
    return visible;
  }, [tree, expanded]);

  if (!tree) {
    return (
      <section aria-labelledby="dom-map-title" className={cn(PANEL_CLASS, "h-full p-5 sm:p-6")}>
        <PanelHeader
          titleId="dom-map-title"
          icon={<FolderTree className="h-4 w-4 text-[#A9A1FF]" />}
          title="DOM / Structure Map"
          description="DOM tree data is unavailable for this scan."
        />
      </section>
    );
  }

  const selected = index.get(selectedPath) ?? index.get("0");
  const selectedNode = selected?.node ?? tree;
  const rootTokens = tree.tokenEstimate;
  const shareOf = (node: DomTreeNode) => (rootTokens > 0 ? node.tokenEstimate / rootTokens : 0);
  const maxDepth = Math.max(...[...index.values()].map((row) => row.depth)) + 1;
  const isSparse = index.size <= SPARSE_MAP_LIMIT;

  const toggle = (path: string, open: boolean) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (open) next.add(path);
      else next.delete(path);
      return next;
    });
    // Collapsing a branch that hides the selection moves selection up to it.
    if (!open && selectedPath.startsWith(`${path}.`)) setSelectedPath(path);
  };

  const focusRow = (path: string) => {
    setSelectedPath(path);
    rowRefs.current.get(path)?.focus();
  };

  const onRowKeyDown = (event: KeyboardEvent<HTMLLIElement>, rowIndex: number) => {
    const row = rows[rowIndex];
    if (!row) return;
    const hasChildren = row.node.children.length > 0;
    const isOpen = expanded.has(row.path);
    switch (event.key) {
      case "ArrowDown": {
        const next = rows[rowIndex + 1];
        if (next) focusRow(next.path);
        break;
      }
      case "ArrowUp": {
        const previous = rows[rowIndex - 1];
        if (previous) focusRow(previous.path);
        break;
      }
      case "Home": {
        const first = rows[0];
        if (first) focusRow(first.path);
        break;
      }
      case "End": {
        const last = rows[rows.length - 1];
        if (last) focusRow(last.path);
        break;
      }
      case "ArrowRight": {
        if (hasChildren && !isOpen) toggle(row.path, true);
        else if (hasChildren) {
          const child = rows[rowIndex + 1];
          if (child) focusRow(child.path);
        }
        break;
      }
      case "ArrowLeft": {
        if (hasChildren && isOpen) toggle(row.path, false);
        else if (row.parentPath) focusRow(row.parentPath);
        break;
      }
      case "Enter":
      case " ": {
        if (hasChildren) toggle(row.path, !isOpen);
        break;
      }
      default:
        return;
    }
    event.preventDefault();
  };

  const selectedShare = shareOf(selectedNode);
  const composition = selectedNode.children;

  return (
    <section aria-labelledby="dom-map-title" className={cn(PANEL_CLASS, "flex h-full flex-col p-5 sm:p-6")}>
      <PanelHeader
        titleId="dom-map-title"
        icon={<FolderTree className="h-4 w-4 text-[#A9A1FF]" />}
        title="DOM / Structure Map"
        description="The semantic skeleton agents navigate"
        actions={
          <span className="parsory-tabular rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#C9CEDB]">
            {tree.nodeCount.toLocaleString("en-US")} nodes
          </span>
        }
      />

      <div className="relative mt-4 flex max-h-[22rem] min-h-[13rem] flex-col overflow-auto rounded-2xl border border-white/[0.07] bg-[#0A0A11]/80 p-1.5 lg:max-h-none lg:min-h-[15rem] lg:flex-[1_1_0%]">
        <ul role="tree" aria-label="DOM structure map" className="relative">
          {rows.map((row, rowIndex) => {
            const hasChildren = row.node.children.length > 0;
            const isOpen = expanded.has(row.path);
            const isSelected = row.path === selectedPath;
            const share = shareOf(row.node);
            return (
              <li
                key={row.path}
                ref={(element) => {
                  if (element) rowRefs.current.set(row.path, element);
                  return () => {
                    rowRefs.current.delete(row.path);
                  };
                }}
                role="treeitem"
                aria-level={row.depth + 1}
                aria-setsize={row.setSize}
                aria-posinset={row.posInSet}
                aria-expanded={hasChildren ? isOpen : undefined}
                aria-selected={isSelected}
                aria-label={`${row.node.selector}, ${row.node.role}, ${row.node.nodeCount} nodes, about ${row.node.tokenEstimate} tokens`}
                tabIndex={isSelected ? 0 : -1}
                onKeyDown={(event) => onRowKeyDown(event, rowIndex)}
                onClick={() => setSelectedPath(row.path)}
                onDoubleClick={() => hasChildren && toggle(row.path, !isOpen)}
                className="group relative cursor-pointer outline-none"
              >
                {Array.from({ length: row.depth }, (_, level) => {
                  const active = selected !== undefined && level === selected.depth && row.path.startsWith(`${selectedPath}.`);
                  return (
                    <span
                      key={level}
                      aria-hidden="true"
                      className={cn("absolute inset-y-0 w-px", active ? "bg-[#6A5CFF]/80" : "bg-white/[0.08]")}
                      style={{ left: ROW_INSET_PX + level * INDENT_PX + 8 }}
                    />
                  );
                })}
                <div
                  className={cn(
                    "relative my-px flex h-8 items-center gap-1.5 rounded-lg pl-0.5 pr-2.5 transition-[background-color,box-shadow] duration-200 group-focus-visible:ring-2 group-focus-visible:ring-[#A855F7]/80",
                    isSelected
                      ? "bg-[linear-gradient(90deg,#6A5CFF,#7B5CFA)] shadow-[0_0_0_1px_rgba(169,161,255,0.35),0_0_24px_-6px_rgba(106,92,255,0.95)]"
                      : "hover:bg-white/[0.045]",
                  )}
                  style={{ marginLeft: ROW_INSET_PX + row.depth * INDENT_PX }}
                >
                  <span
                    aria-hidden="true"
                    onClick={(event) => {
                      if (!hasChildren) return;
                      event.stopPropagation();
                      toggle(row.path, !isOpen);
                    }}
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded",
                      isSelected ? "text-white" : "text-[#9BA3B3]",
                    )}
                  >
                    {hasChildren ? (
                      <ChevronRight className={cn("h-3.5 w-3.5 transition-transform duration-200", isOpen && "rotate-90")} />
                    ) : (
                      <span className={cn("h-1 w-1 rounded-full", isSelected ? "bg-white/80" : "bg-[#9BA3B3]/50")} />
                    )}
                  </span>
                  <SelectorLabel selector={row.node.selector} selected={isSelected} />
                  <span
                    aria-hidden="true"
                    title={`${formatShare(share)} of page tokens`}
                    className={cn("relative h-1 w-10 shrink-0 overflow-hidden rounded-full sm:w-12", isSelected ? "bg-white/25" : "bg-[#A855F7]/15")}
                  >
                    <span
                      className={cn("absolute inset-y-0 left-0 rounded-full", isSelected ? "bg-white" : "bg-[#A855F7]")}
                      style={{ width: `${Math.min(100, share * 100)}%` }}
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "parsory-tabular w-11 shrink-0 text-right font-mono text-[10px]",
                      isSelected ? "text-white/85" : "text-[#9BA3B3]",
                    )}
                  >
                    {row.node.nodeCount.toLocaleString("en-US")}n
                  </span>
                </div>
              </li>
            );
          })}
        </ul>

        {isSparse && <div aria-hidden="true" className="min-h-3 flex-1" />}
        {isSparse && (
          <div className="mx-1.5 mb-1.5 rounded-xl border border-dashed border-[#FF8A3D]/30 bg-[#FF8A3D]/[0.05] px-3 py-2.5 text-[11px] leading-relaxed text-[#9BA3B3]">
            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#FFB27A]">
              <Info aria-hidden="true" className="h-3.5 w-3.5" />
              Shallow structure map
            </p>
            <p className="mt-1">
              Parsory mapped {index.size} structural node{index.size === 1 ? "" : "s"} across {maxDepth} level
              {maxDepth === 1 ? "" : "s"}. Landmarks nested inside generic wrapper &lt;div&gt;s may not appear here;
              the Semantic Landmarks check below scores the full page.
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-white/[0.07] bg-[#0B0B12]/70 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className={EYEBROW_CLASS}>Node telemetry inspector</p>
          <code className="min-w-0 truncate rounded-md border border-[#6A5CFF]/30 bg-[#6A5CFF]/15 px-2 py-0.5 font-mono text-[11px] text-[#C4A1FF]">
            {selectedNode.selector}
          </code>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          <StatCell label="Role" value={selectedNode.role} />
          <StatCell label="Nodes" value={selectedNode.nodeCount.toLocaleString("en-US")} />
          <StatCell label="~Tokens" value={selectedNode.tokenEstimate.toLocaleString("en-US")} tone="#34D399" />
          <StatCell label="Page budget" value={formatShare(selectedShare)} tone="#C4A1FF" />
        </dl>
        <div className="mt-3">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#9BA3B3]">
            <span>Token share</span>
            <span className="parsory-tabular">
              {formatShare(selectedShare)} of {rootTokens.toLocaleString("en-US")} tokens
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#A855F7]/15">
            <span
              className="block h-full rounded-full bg-[linear-gradient(90deg,#6A5CFF,#A855F7)] shadow-[0_0_10px_rgba(168,85,247,0.7)]"
              style={{ width: `${Math.min(100, selectedShare * 100)}%` }}
            />
          </div>
        </div>
        {composition.length > 0 && (
          <div className="mt-3.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#9BA3B3]">Child composition</p>
            <ul className="mt-2 space-y-1.5">
              {composition.slice(0, 5).map((child, childIndex) => {
                const childShare = shareOf(child);
                return (
                  <li
                    key={`${child.selector}-${childIndex}`}
                    className="grid grid-cols-[minmax(0,1fr)_3.5rem_3rem] items-center gap-2 font-mono text-[11px]"
                  >
                    <span className="truncate text-[#E6E9F5]/85">{child.selector}</span>
                    <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-[#A855F7]/15">
                      <span className="block h-full rounded-full bg-[#A855F7]" style={{ width: `${Math.min(100, childShare * 100)}%` }} />
                    </span>
                    <span className="parsory-tabular text-right text-[#9BA3B3]">{formatShare(childShare)}</span>
                  </li>
                );
              })}
            </ul>
            {composition.length > 5 && (
              <p className="mt-1.5 font-mono text-[10px] text-[#9BA3B3]">+{composition.length - 5} more children</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
