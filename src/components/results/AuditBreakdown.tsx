"use client";

import { useId, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ListChecks, Wrench, XCircle } from "lucide-react";
import { PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { CheckStatus, ScanCheck } from "@/types/scan";

type Filter = "all" | "fix" | "passed";

const STATUS_META: Record<CheckStatus, { label: string; color: string; ink: string; Icon: typeof CheckCircle2 }> = {
  pass: { label: "Passed", color: "#34D399", ink: "#34D399", Icon: CheckCircle2 },
  warn: { label: "Warning", color: "#FF8A3D", ink: "#FFB27A", Icon: AlertTriangle },
  fail: { label: "Failed", color: "#F43F5E", ink: "#FB7185", Icon: XCircle },
};

/** Collapsible, filterable breakdown of the deterministic checks behind the score. */
export function AuditBreakdown({ checks }: { checks: ScanCheck[] | null }) {
  const listId = useId();
  const [expanded, setExpanded] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  const all = checks ?? [];
  const passed = all.filter((check) => check.status === "pass");
  const needsFix = all.filter((check) => check.status !== "pass");
  const earned = all.reduce((sum, check) => sum + check.score, 0);
  const possible = all.reduce((sum, check) => sum + check.maxScore, 0);
  const visible = filter === "fix" ? needsFix : filter === "passed" ? passed : all;

  const filters: Array<{ id: Filter; label: string; count: number }> = [
    { id: "all", label: "All", count: all.length },
    { id: "fix", label: "Needs Fix", count: needsFix.length },
    { id: "passed", label: "Passed", count: passed.length },
  ];

  return (
    <section aria-labelledby="audit-title" className={cn(PANEL_CLASS, "p-5 sm:p-6")}>
      <h2 id="audit-title">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((open) => !open)}
          className="group flex w-full items-start justify-between gap-4 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
        >
          <span className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03]"
            >
              <ListChecks className="h-4 w-4 text-[#A9A1FF]" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-[15px] font-semibold text-[#E6E9F5]">
                {all.length}-Check Deterministic Audit Breakdown
              </span>
              <span className="parsory-tabular mt-1 block text-xs text-[#9BA3B3]">
                {passed.length}/{all.length} passed &middot; {earned}/{possible} points &middot; transparent scoring formula
              </span>
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn("mt-1 h-4 w-4 shrink-0 text-[#9BA3B3] transition-transform duration-300 group-hover:text-[#E6E9F5]", expanded && "rotate-180")}
          />
        </button>
      </h2>

      {expanded && (
        <div id={listId} className="mt-5">
          <div role="group" aria-label="Filter checks" className="flex flex-wrap gap-2">
            {filters.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(item.id)}
                  className={cn(
                    "parsory-tabular inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium outline-none transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70",
                    active
                      ? "border-[#6A5CFF]/60 bg-[#6A5CFF]/20 text-white shadow-[0_0_18px_-6px_rgba(106,92,255,0.9)]"
                      : "border-white/[0.08] bg-white/[0.02] text-[#9BA3B3] hover:border-white/15 hover:text-[#E6E9F5]",
                  )}
                >
                  {item.label}
                  <span className={cn("font-mono text-[10px]", active ? "text-white/80" : "text-[#9BA3B3]")}>({item.count})</span>
                </button>
              );
            })}
          </div>

          {visible.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-white/[0.1] px-4 py-6 text-center text-sm text-[#9BA3B3]">
              {filter === "fix" ? "Nothing to fix: every check passed." : "No checks in this view."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0B0B12]/60">
              {visible.map((check) => {
                const meta = STATUS_META[check.status];
                const ratio = check.maxScore > 0 ? check.score / check.maxScore : 0;
                return (
                  <li key={check.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6">
                    <div className="flex min-w-0 gap-3">
                      <meta.Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" style={{ color: meta.color }} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h3 className="text-sm font-semibold text-[#E6E9F5]">{check.label}</h3>
                          <span className="rounded-md border border-white/[0.1] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#9BA3B3]">
                            {check.category}
                          </span>
                          <span className="sr-only">{meta.label}</span>
                        </div>
                        <p className="mt-1 break-words text-xs leading-relaxed text-[#9BA3B3]">{check.summary}</p>
                        {check.status !== "pass" && check.fixHint && (
                          <p className="mt-2.5 flex gap-2 break-words rounded-lg border-l-2 border-[#A855F7] bg-[#A855F7]/[0.08] py-1.5 pl-2.5 pr-3 text-xs leading-relaxed text-[#D8C2FF]">
                            <Wrench aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C4A1FF]" />
                            <span className="min-w-0">
                              <span className="font-semibold text-[#E6E9F5]">Fix: </span>
                              {check.fixHint}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pl-7 sm:flex-col sm:items-end sm:justify-start sm:gap-2 sm:pl-0">
                      <span
                        className="parsory-tabular rounded-lg border px-2 py-0.5 font-mono text-xs font-semibold"
                        style={{ color: meta.ink, borderColor: `${meta.color}4D`, backgroundColor: `${meta.color}14` }}
                      >
                        {check.score}
                        <span className="text-[10px] opacity-70">/{check.maxScore}</span>
                      </span>
                      <span aria-hidden="true" className="relative h-1 w-16 overflow-hidden rounded-full" style={{ backgroundColor: `${meta.color}24` }}>
                        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${ratio * 100}%`, backgroundColor: meta.color }} />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
