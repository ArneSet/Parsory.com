"use client";

import { AlertTriangle, ArrowRight, FileArchive } from "lucide-react";
import { PRIMARY_BUTTON, PRIMARY_BUTTON_SHINE } from "@/components/ui/buttons";
import { cn } from "@/lib/utils/cn";
import type { ScanCheck } from "@/types/scan";
import { FIX_PACK_FILES } from "./fix-pack";

interface PerceptionBlockersProps {
  blockers: ScanCheck[];
  isAuthenticated: boolean;
  downloading: boolean;
  onUnlock: () => void;
}

/**
 * Ember-rimmed callout for the costliest failing checks, closed by an inline
 * Fix-Pack conversion bar.
 */
export function PerceptionBlockers({ blockers, isAuthenticated, downloading, onUnlock }: PerceptionBlockersProps) {
  const pointsAtStake = blockers.reduce((sum, check) => sum + Math.max(0, check.maxScore - check.score), 0);
  const plural = blockers.length === 1 ? "" : "s";

  return (
    <section
      aria-labelledby="perception-blockers-title"
      className="relative isolate min-w-0 overflow-hidden rounded-3xl border border-[#FF8A3D]/30 bg-[#110E17]/85 p-5 shadow-[0_0_0_1px_rgba(255,138,61,0.06),0_30px_80px_-44px_rgba(255,138,61,0.6)] backdrop-blur-xl sm:p-6"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(55%_90%_at_0%_0%,rgba(255,138,61,0.16),transparent_62%),radial-gradient(40%_80%_at_100%_100%,rgba(244,63,94,0.08),transparent_65%)]" />
        <div className="parsory-noise absolute inset-0" />
      </div>
      <div aria-hidden="true" className="absolute inset-x-10 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,138,61,0.75),transparent)]" />

      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FF8A3D]/40 bg-[#FF8A3D]/[0.12] text-[#FF8A3D] shadow-[0_0_22px_-6px_rgba(255,138,61,0.9)]"
          >
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 id="perception-blockers-title" className="font-display text-[15px] font-semibold text-[#E6E9F5]">
              Top {blockers.length} Perception Blocker{plural}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#9BA3B3]">
              The failing checks that cost this page the most agent-readability points.
            </p>
          </div>
        </div>
        <span className="parsory-tabular shrink-0 rounded-full border border-[#FF8A3D]/35 bg-[#FF8A3D]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#FFB27A]">
          &minus;{pointsAtStake} pts at stake
        </span>
      </div>

      <ol className="mt-5 grid gap-3 md:grid-cols-3">
        {blockers.map((check, index) => {
          const failed = check.status === "fail";
          const tone = failed ? "#F43F5E" : "#FF8A3D";
          const ink = failed ? "#FB7185" : "#FFB27A";
          return (
            <li
              key={check.id}
              className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0B0B12]/65 p-4"
            >
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5" style={{ background: `linear-gradient(90deg, ${tone}, transparent)` }} />
              <div className="flex items-center justify-between gap-2">
                <span className="parsory-tabular font-mono text-[10px] uppercase tracking-[0.2em] text-[#9BA3B3]">
                  {String(index + 1).padStart(2, "0")} &middot; {check.category}
                </span>
                <span
                  className="rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: ink, borderColor: `${tone}55`, backgroundColor: `${tone}14` }}
                >
                  {failed ? "Fail" : "Warn"}
                </span>
              </div>
              <h3 className="mt-2.5 text-sm font-semibold leading-snug text-[#E6E9F5]">{check.label}</h3>
              <p className="parsory-tabular mt-2 flex items-baseline gap-2 font-mono">
                <span className="text-lg font-semibold" style={{ color: ink }}>
                  {check.score}
                  <span className="text-xs text-[#9BA3B3]">/{check.maxScore}</span>
                </span>
                <span className="text-[11px] text-[#9BA3B3]">&minus;{Math.max(0, check.maxScore - check.score)} pts</span>
              </p>
              <p className="mt-2 break-words text-xs leading-relaxed text-[#9BA3B3]">{check.summary}</p>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[linear-gradient(120deg,rgba(106,92,255,0.12),rgba(11,11,18,0.75)_45%,rgba(168,85,247,0.08))] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#6A5CFF]/40 bg-[#6A5CFF]/15 text-[#A9A1FF]"
          >
            <FileArchive className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#E6E9F5]">Auto-generate all {FIX_PACK_FILES.length} repair files</p>
            <ul aria-label="Files in the Fix-Pack" className="mt-2 flex flex-wrap gap-1.5">
              {FIX_PACK_FILES.map((file) => (
                <li
                  key={file}
                  className="rounded-md border border-white/[0.08] bg-[#0B0B12]/70 px-1.5 py-0.5 font-mono text-[10px] text-[#C4A1FF]"
                >
                  {file}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <button
          type="button"
          onClick={onUnlock}
          disabled={downloading}
          className={cn(PRIMARY_BUTTON, "h-11 shrink-0 px-5 text-sm")}
        >
          <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
          <span className="relative whitespace-nowrap">
            {downloading ? "Building ZIP…" : isAuthenticated ? "Download Fix-Pack ZIP" : "Unlock Fix-Pack ZIP"}
          </span>
          <ArrowRight aria-hidden="true" className="relative h-4 w-4 transition-transform duration-300 group-hover/btn:translate-x-0.5" />
        </button>
      </div>
    </section>
  );
}
