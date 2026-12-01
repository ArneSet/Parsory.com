"use client";

import { ScanFocusSlider } from "@/components/scanner/ScanFocusSlider";
import { cn } from "@/lib/utils/cn";
import type { FilterMode } from "@/types/scan";
import { REPORT_LENSES } from "./report-model";

const LENS_LABEL_ID = "report-lens-label";

interface ReportLensBarProps {
  lens: FilterMode;
  onChange: (lens: FilterMode) => void;
  /** The focus the scan was launched with (the lens it opened on). */
  scanFocus: FilterMode;
  className?: string;
}

/**
 * The hero's Scan Focus slider, reused as the report's workbench lens. It
 * only refocuses what is already loaded: no request, no navigation.
 */
export function ReportLensBar({ lens, onChange, scanFocus, className }: ReportLensBarProps) {
  const current = REPORT_LENSES[lens];
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-[#101018] p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6",
        className,
      )}
    >
      <div className="min-w-0 px-1">
        <p id={LENS_LABEL_ID} className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#7D8597]">
          Workbench lens
          {lens !== scanFocus && (
            <span className="normal-case tracking-normal text-[#5F6678]"> &middot; scanned as {REPORT_LENSES[scanFocus].label}</span>
          )}
        </p>
        <p aria-live="polite" className="mt-1 text-xs leading-relaxed text-[#9BA3B3]">
          <span className="font-medium text-[#E6E9F5]">{current.label}.</span> {current.summary}
        </p>
      </div>
      <ScanFocusSlider
        value={lens}
        onChange={onChange}
        ariaLabelledBy={LENS_LABEL_ID}
        size="sm"
        className="shrink-0 lg:w-auto"
      />
    </div>
  );
}
