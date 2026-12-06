"use client";

import { ArrowRight, Lock } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { ScanCheck } from "@/types/scan";
import { FIX_PACK_FILES } from "./fix-pack";
import { pointsLost, TONE_COLORS } from "./report-model";

interface PerceptionBlockersProps {
  blockers: ScanCheck[];
  isAuthenticated: boolean;
  downloading: boolean;
  onGetFixPack: () => void;
  className?: string;
}

/**
 * "Top impact fixes": the costliest failing checks as one hairline strip of
 * up to three cells (score lost + the one-line fix). The full detail lives in
 * the audit below, collapsed, so nobody reads the same blockers twice.
 */
export function PerceptionBlockers({ blockers, isAuthenticated, downloading, onGetFixPack, className }: PerceptionBlockersProps) {
  if (blockers.length === 0) return null;
  const atStake = blockers.reduce((sum, check) => sum + pointsLost(check), 0);

  return (
    <section
      aria-labelledby="top-fixes-title"
      className={cn("overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101018]", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5">
        <h2 id="top-fixes-title" className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-medium text-[#E6E9F5]">
          Top impact fixes
          <span className="text-xs text-[#FF8A3D]">
            <span className="font-mono tabular-nums">&minus;{atStake}</span> pts at stake
          </span>
        </h2>
        <button
          type="button"
          onClick={onGetFixPack}
          disabled={downloading}
          aria-describedby="top-fixes-pack-hint"
          className="group inline-flex min-h-11 items-center gap-1.5 rounded-md text-xs font-medium text-[#C9CEDB] outline-none transition-colors hover:text-[#F5F6FA] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 disabled:opacity-60 sm:min-h-8"
        >
          {downloading ? "Building ZIP…" : isAuthenticated ? "Download the Headless Kit" : "Get the Headless Kit"}
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
        <span id="top-fixes-pack-hint" className="sr-only">
          {`${FIX_PACK_FILES.length}-file Headless Kit ZIP with ${FIX_PACK_FILES.join(", ")}.`}
        </span>
      </div>

      <ol className="grid gap-px border-t border-white/[0.06] bg-white/[0.06] md:grid-cols-3">
        {blockers.map((check, index) => {
          const tone = TONE_COLORS[check.status === "fail" ? "fail" : "warn"];
          return (
            <li key={check.id} className="flex min-w-0 flex-col bg-[#101018] px-5 py-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate capitalize text-[#7D8597]">
                  <span className="font-mono tabular-nums">{String(index + 1).padStart(2, "0")}</span> &middot; {check.category}
                </span>
                <span className="shrink-0 font-medium" style={{ color: tone.ink }}>
                  {check.status === "fail" ? "Fail" : "Warn"} &middot;{" "}
                  <span className="font-mono tabular-nums">&minus;{pointsLost(check)}</span>
                </span>
              </div>
              <h3 className="mt-2 text-[13px] font-medium leading-snug text-[#E6E9F5]">{check.label}</h3>
              {check.fixLocked ? (
                <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-[#7D8597]">
                  <Lock aria-hidden="true" className="mt-0.5 h-3 w-3 shrink-0 text-[#A9A1FF]" />
                  <span>
                    {check.summary.slice(0, 110)}
                    {check.summary.length > 110 ? "…" : ""}
                  </span>
                </p>
              ) : check.fixHint ? (
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#9BA3B3]" title={check.fixHint}>
                  {check.fixHint}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
