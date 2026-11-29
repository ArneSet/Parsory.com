"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, FolderTree } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { DomTreeNode } from "@/types/scan";

interface DomTreeExplorerProps {
  tree: DomTreeNode | null;
}

function TreeBranch({
  node,
  depth,
  selectedPath,
  onSelect,
  path,
}: {
  node: DomTreeNode;
  depth: number;
  selectedPath: string;
  onSelect: (path: string, node: DomTreeNode) => void;
  path: string;
}) {
  const [expanded, setExpanded] = useState(depth < 3);
  const hasChildren = node.children.length > 0;
  const isSelected = selectedPath === path;

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          onSelect(path, node);
          if (hasChildren) setExpanded((prev) => !prev);
        }}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg py-1.5 pr-2.5 text-left font-mono text-xs transition-colors",
          isSelected
            ? "bg-[#6A5CFF] text-white"
            : "text-[#E6E9F5]/90 hover:bg-[#1A1A2E]",
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {hasChildren ? (
            expanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-80" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
            )
          ) : (
            <span className="inline-block w-3.5 shrink-0" />
          )}
          <span className="truncate">{node.selector}</span>
        </span>
        <span
          className={cn(
            "shrink-0 text-[10px]",
            isSelected ? "text-white/85" : "text-[#9BA3B3]",
          )}
        >
          {node.nodeCount}n
        </span>
      </button>

      {hasChildren && expanded && (
        <div className="mt-0.5 space-y-0.5">
          {node.children.map((child, idx) => (
            <TreeBranch
              key={`${path}-${child.selector}-${idx}`}
              node={child}
              depth={depth + 1}
              selectedPath={selectedPath}
              onSelect={onSelect}
              path={`${path}.${idx}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function DomTreeExplorer({ tree }: DomTreeExplorerProps) {
  const [selectedPath, setSelectedPath] = useState("0");
  const [selectedNode, setSelectedNode] = useState<DomTreeNode | null>(tree);

  if (!tree) {
    return (
      <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5 text-sm text-[#9BA3B3]">
        DOM tree data unavailable for this scan.
      </div>
    );
  }

  const active = selectedNode ?? tree;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderTree className="h-4 w-4 text-[#6A5CFF]" />
          <h3 className="font-display text-sm font-semibold text-[#E6E9F5]">
            DOM / Structure Map
          </h3>
        </div>
        <span className="font-mono text-[11px] text-[#9BA3B3]">
          {tree.nodeCount.toLocaleString()} nodes
        </span>
      </div>

      <div className="max-h-[340px] flex-1 overflow-y-auto rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12] p-2">
        <TreeBranch
          node={tree}
          depth={0}
          selectedPath={selectedPath}
          onSelect={(path, node) => {
            setSelectedPath(path);
            setSelectedNode(node);
          }}
          path="0"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12] px-3 py-2 font-mono text-[11px] text-[#9BA3B3]">
        <span>
          role: <strong className="text-[#E6E9F5]">{active.role}</strong>
        </span>
        <span>
          nodes: <strong className="text-[#E6E9F5]">{active.nodeCount}</strong>
        </span>
        <span>
          ~tokens:{" "}
          <strong className="text-[#34D399]">
            {active.tokenEstimate.toLocaleString()}
          </strong>
        </span>
      </div>
    </div>
  );
}
