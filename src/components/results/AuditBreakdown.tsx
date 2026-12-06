"use client";

import { useId, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Lock, Wrench, XCircle } from "lucide-react";
import { PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { CheckCategory, CheckStatus, PaidTier, ScanCheck } from "@/types/scan";
import { TONE_COLORS } from "./report-model";

type Filter = "all" | "fix" | "passed";

const STATUS_META: Record<CheckStatus, { label: string; tone: "pass" | "warn" | "fail"; Icon: typeof CheckCircle2 }> = {
  pass: { label: "Passed", tone: "pass", Icon: CheckCircle2 },
  warn: { label: "Warning", tone: "warn", Icon: AlertTriangle },
  fail: { label: "Failed", tone: "fail", Icon: XCircle },
};

interface AuditBreakdownProps {
  checks: ScanCheck[] | null;
  /** Narrow the audit to these categories (e.g. the DOM & Structure lens). */
  categories?: readonly CheckCategory[] | null;
  title?: string;
  freePreviewFixId?: string | null;
  onUnlock?: (tier: PaidTier) => void;
  className?: string;
}

function CheckRow({
  check,
  isSampleFix,
  onUnlock,
}: {
  check: ScanCheck;
  isSampleFix: boolean;
  onUnlock?: (tier: PaidTier) => void;
}) {
  const detailId = useId();
  const [open, setOpen] = useState(false);
  const meta = STATUS_META[check.status];
  const tone = TONE_COLORS[meta.tone];
  const ratio = check.maxScore > 0 ? check.score / check.maxScore : 0;

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={() => setOpen((value) => !value)}
        className="group grid min-h-12 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-white/[0.025] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80"
      >
        <meta.Icon aria-hidden="true" className="h-4 w-4 shrink-0" style={{ color: tone.accent }} />
        <span className="min-w-0">
          <span className="line-clamp-2 text-[13px] font-medium leading-snug text-[#E6E9F5] sm:line-clamp-1">{check.label}</span>
          <span className="mt-0.5 block text-xs capitalize text-[#7D8597]">
            {check.category}
            <span className="sr-only">, {meta.label}</span>
          </span>
        </span>
        <span className="flex items-center gap-3">
          <span aria-hidden="true" className="hidden h-1 w-14 overflow-hidden rounded-full bg-white/[0.07] sm:block">
            <span className="block h-full rounded-full" style={{ width: `${ratio * 100}%`, backgroundColor: tone.accent }} />
          </span>
          <span className="parsory-tabular w-12 text-right font-mono text-xs font-semibold" style={{ color: tone.ink }}>
            {check.score}
            <span className="text-[10px] font-normal text-[#7D8597]">/{check.maxScore}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn("h-4 w-4 shrink-0 text-[#7D8597] transition-transform duration-200 group-hover:text-[#C9CEDB]", open && "rotate-180")}
          />
        </span>
      </button>
      <div id={detailId} hidden={!open} className="px-4 pb-3.5 pl-11">
        <p className="break-words text-xs leading-relaxed text-[#9BA3B3]">{check.summary}</p>
        {check.status !== "pass" && check.fixLocked ? (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0B0B12] px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-2 text-[#9BA3B3]">
              <Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#A9A1FF]" />
              Remediation playbook &amp; drop-in patch locked in Free Tier.
            </span>
            {onUnlock && (
              <button
                type="button"
                onClick={() => onUnlock("audit_pass")}
                className="inline-flex min-h-11 items-center font-medium text-[#C4BDFF] underline decoration-[#6A5CFF]/50 underline-offset-4 outline-none transition hover:text-[#F5F6FA] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-0"
              >
                Headless Kit Pass &middot; 8.99 €
              </button>
            )}
          </div>
        ) : check.status !== "pass" && check.fixHint ? (
          <div className="mt-2 border-l-2 border-[#6A5CFF]/60 py-0.5 pl-2.5 text-xs leading-relaxed text-[#C9CEDB]">
            {isSampleFix && (
              <span className="mb-1 inline-flex items-center rounded border border-[#34D399]/30 bg-[#34D399]/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#34D399]">
                Free sample fix &middot; Top blocker
              </span>
            )}
            <p className="flex gap-2 break-words">
              <Wrench aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A9A1FF]" />
              <span className="min-w-0">
                <span className="font-medium text-[#E6E9F5]">Fix: </span>
                {check.fixHint}
              </span>
            </p>
          </div>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The deterministic checks behind the score as scannable one-line rows:
 * status, check, category and points. Each row expands to its summary and
 * fix hint; filters narrow to what needs fixing.
 */
export function AuditBreakdown({
  checks,
  categories = null,
  title,
  freePreviewFixId = null,
  onUnlock,
  className,
}: AuditBreakdownProps) {
  const [filter, setFilter] = useState<Filter>("all");

  const all = (checks ?? []).filter((check) => !categories || categories.includes(check.category));
  const passed = all.filter((check) => check.status === "pass");
  const needsFix = all.filter((check) => check.status !== "pass");
  const earned = all.reduce((sum, check) => sum + check.score, 0);
  const possible = all.reduce((sum, check) => sum + check.maxScore, 0);
  const visible = filter === "fix" ? needsFix : filter === "passed" ? passed : all;

  const filters: Array<{ id: Filter; label: string; count: number }> = [
    { id: "all", label: "All", count: all.length },
    { id: "fix", label: "Needs fix", count: needsFix.length },
    { id: "passed", label: "Passed", count: passed.length },
  ];

  return (
    <section aria-labelledby="audit-title" className={cn(PANEL_CLASS, "overflow-hidden", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 pb-3 pt-4">
        <div className="min-w-0">
          <h2 id="audit-title" className="text-[15px] font-semibold text-[#E6E9F5]">
            {title ?? `${all.length}-check deterministic audit`}
          </h2>
          <p className="parsory-tabular mt-0.5 text-xs text-[#9BA3B3]">
            {passed.length}/{all.length} passed &middot; {earned}/{possible} pts
          </p>
        </div>
        <div role="group" aria-label="Filter checks" className="flex flex-wrap gap-1">
          {filters.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.id)}
                className={cn(
                  "parsory-tabular inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-8",
                  active
                    ? "border-white/[0.14] bg-[#1C1D2B] text-[#F5F6FA]"
                    : "border-white/[0.07] text-[#9BA3B3] hover:border-white/[0.14] hover:text-[#E6E9F5]",
                )}
              >
                {item.label}
                <span className="font-mono text-[10px] text-[#7D8597]">{item.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="border-t border-white/[0.06] px-5 py-6 text-center text-sm text-[#9BA3B3]">
          {filter === "fix" ? "Nothing to fix: every check in this view passed." : "No checks in this view."}
        </p>
      ) : (
        <ul className="divide-y divide-white/[0.05] border-t border-white/[0.06]">
          {visible.map((check) => (
            <CheckRow
              key={check.id}
              check={check}
              isSampleFix={Boolean(freePreviewFixId && check.id === freePreviewFixId)}
              onUnlock={onUnlock}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
