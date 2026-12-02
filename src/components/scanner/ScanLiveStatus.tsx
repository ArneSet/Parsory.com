"use client";

import { cn } from "@/lib/utils/cn";
import type { ScanStatus } from "@/types/scan";

/*
 * Plain engineering labels for the worker's pipeline statuses. Deliberately
 * not the 5-layer story names (Perceive -> Understand): this strip reports
 * what the sandbox is doing right now.
 */
const STATUS_COPY: Record<ScanStatus, { step: number; label: string }> = {
  queued: { step: 0, label: "Queued in sandbox" },
  parse: { step: 1, label: "Fetching raw HTTP + robots.txt" },
  perceive: { step: 2, label: "Rendering hydrated DOM in Chromium" },
  analyze: { step: 3, label: "Scoring 10 checks" },
  signalize: { step: 4, label: "Writing JSON + llms.txt" },
  completed: { step: 4, label: "Report ready — opening" },
  failed: { step: 0, label: "Scan failed" },
};

interface ScanLiveStatusProps {
  status: ScanStatus | null;
  /** Latest worker message, shown after the stage label. */
  message?: string | null;
  /** 0..100 from the stream; omitted -> indeterminate sweep. */
  progress?: number | null;
  className?: string;
}

/** Compact one-line live status for an in-flight scan, with a hairline progress rail. */
export function ScanLiveStatus({ status, message, progress, className }: ScanLiveStatusProps) {
  const copy = STATUS_COPY[status ?? "queued"];
  const hasProgress = typeof progress === "number" && progress > 0;
  const percent = hasProgress ? Math.max(0, Math.min(100, Math.round(progress))) : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "relative overflow-hidden rounded-xl border border-white/[0.07] bg-[#0B0B12] px-3.5 py-2.5 text-left",
        className,
      )}
    >
      <div className="flex items-center gap-3 text-[13px]">
        <span aria-hidden="true" className="parsory-spinner h-3.5 w-3.5 shrink-0 text-[#A9A1FF]" />
        <span className="shrink-0 font-mono text-[12px] tabular-nums text-[#7D8597]">
          {String(copy.step).padStart(2, "0")}/04
        </span>
        <span className="shrink-0 font-medium text-[#E6E9F5]">{copy.label}</span>
        {message && (
          <span className="hidden min-w-0 truncate text-[#7D8597] sm:inline">{message}</span>
        )}
        <span className="ml-auto shrink-0 font-mono text-[12px] tabular-nums text-[#9BA3B3]">
          {hasProgress ? `${percent}%` : "…"}
        </span>
      </div>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-white/[0.05]">
        {hasProgress ? (
          <div
            className="h-full bg-[linear-gradient(90deg,#6A5CFF,#F5F6FA)] transition-[width] duration-500 ease-out"
            style={{ width: `${percent}%` }}
          />
        ) : (
          <div className="parsory-indeterminate h-full w-1/3 bg-[linear-gradient(90deg,transparent,#6A5CFF,transparent)]" />
        )}
      </div>
    </div>
  );
}
