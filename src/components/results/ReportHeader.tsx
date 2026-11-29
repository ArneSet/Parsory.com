"use client";

import Link from "next/link";
import { Bell, BellRing, Check, Download, ExternalLink, Globe, RefreshCw, Share2 } from "lucide-react";
import {
  GHOST_BUTTON,
  PRIMARY_BUTTON,
  PRIMARY_BUTTON_SHINE,
  SECONDARY_BUTTON,
} from "@/components/ui/buttons";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { cn } from "@/lib/utils/cn";
import { formatDuration } from "@/lib/utils/url";
import { FILTER_MODES, type ScanResult } from "@/types/scan";
import { FIX_PACK_FILES } from "./fix-pack";

interface ReportHeaderProps {
  scan: ScanResult;
  downloadingFixPack: boolean;
  monitoring: boolean;
  monitored: boolean;
  rescanning: boolean;
  shareCopied: boolean;
  onDownloadFixPack: () => void;
  onMonitor: () => void;
  onShare: () => void;
  onRescan: () => void;
}

/**
 * Report identity on the left; conversion-first actions on the right:
 * luminous Fix-Pack primary, glass "Monitor Weekly", ghost Share / Rescan.
 */
export function ReportHeader({
  scan,
  downloadingFixPack,
  monitoring,
  monitored,
  rescanning,
  shareCopied,
  onDownloadFixPack,
  onMonitor,
  onShare,
  onRescan,
}: ReportHeaderProps) {
  const modeLabel = FILTER_MODES.find((mode) => mode.id === scan.filterMode)?.label ?? "Full Analysis";
  const domainHref = `/domain/${encodeURIComponent(scan.normalizedDomain)}`;

  return (
    <header className={cn(PANEL_CLASS, "p-4 sm:p-5 lg:px-6")}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
          <span
            aria-hidden="true"
            className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#6A5CFF]/35 bg-[linear-gradient(160deg,rgba(106,92,255,0.22),rgba(11,11,18,0.9))] text-[#A9A1FF] shadow-[0_0_26px_-8px_rgba(106,92,255,0.9),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <Globe className="h-5 w-5" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0F0F1A] bg-[#34D399]" />
          </span>

          <div className="min-w-0">
            <p className={EYEBROW_CLASS}>
              Agent perception report <span className="text-[#9BA3B3]/50">&middot;</span> {modeLabel}
            </p>
            <h1 className="mt-1 flex min-w-0 items-center gap-2">
              <a
                href={scan.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 truncate font-mono text-[15px] font-semibold text-[#E6E9F5] outline-none transition-colors hover:text-[#C4A1FF] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 sm:text-lg"
              >
                {scan.targetUrl}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#9BA3B3]" />
            </h1>
            <p className="parsory-tabular mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[#9BA3B3]">
              <span>
                Scanned <RelativeTime iso={scan.completedAt ?? scan.createdAt} />
              </span>
              <span aria-hidden="true" className="text-[#9BA3B3]/40">&bull;</span>
              <span>{formatDuration(scan.durationMs)}</span>
              <span aria-hidden="true" className="text-[#9BA3B3]/40">&bull;</span>
              <span>{(scan.nodeCount ?? 0).toLocaleString("en-US")} nodes</span>
              <span aria-hidden="true" className="text-[#9BA3B3]/40">&bull;</span>
              <Link
                href={domainHref}
                className="min-w-0 truncate text-[#C4A1FF] outline-none hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
              >
                /domain/{scan.normalizedDomain}
              </Link>
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:flex-nowrap lg:justify-end">
          <button
            type="button"
            disabled={downloadingFixPack}
            onClick={onDownloadFixPack}
            aria-describedby="fix-pack-files-hint"
            className={cn(PRIMARY_BUTTON, "h-11 px-4 text-sm sm:px-5")}
          >
            <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
            {downloadingFixPack ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/brand/ui/loader-lite.svg" alt="" aria-hidden="true" width={16} height={16} className="relative h-4 w-4" />
            ) : (
              <Download aria-hidden="true" className="relative h-4 w-4" />
            )}
            <span className="relative whitespace-nowrap">
              {downloadingFixPack ? "Building ZIP…" : "Generate Full Fix-Pack (ZIP)"}
            </span>
            <span className="relative rounded-full border border-white/25 bg-white/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-white/90">
              {FIX_PACK_FILES.length} Files
            </span>
          </button>
          <span id="fix-pack-files-hint" className="sr-only">
            {`Bundles ${FIX_PACK_FILES.join(", ")}.`}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={monitoring}
              onClick={onMonitor}
              className={cn(
                SECONDARY_BUTTON,
                "h-11 flex-1 px-4 text-sm sm:flex-none",
                monitored && "border-[#34D399]/40 bg-[#34D399]/[0.08] hover:border-[#34D399]/55 hover:bg-[#34D399]/[0.12]",
              )}
            >
              {monitored ? (
                <BellRing aria-hidden="true" className="h-4 w-4 text-[#34D399]" />
              ) : (
                <Bell aria-hidden="true" className="h-4 w-4 text-[#FF8A3D] drop-shadow-[0_0_6px_rgba(255,138,61,0.7)]" />
              )}
              <span className="whitespace-nowrap">
                {monitoring ? "Saving…" : monitored ? "Monitoring Weekly" : "Monitor Weekly"}
              </span>
            </button>

            <button
              type="button"
              onClick={onShare}
              className={cn(
                GHOST_BUTTON,
                "h-11 px-3.5 text-sm",
                shareCopied && "border-[#34D399]/40 text-[#34D399] hover:text-[#34D399]",
              )}
            >
              {shareCopied ? (
                <Check aria-hidden="true" className="h-4 w-4 text-[#34D399]" strokeWidth={2.75} />
              ) : (
                <Share2 aria-hidden="true" className="h-4 w-4" />
              )}
              <span className="whitespace-nowrap">{shareCopied ? "Link copied" : "Share"}</span>
            </button>
            <span className="sr-only" aria-live="polite">
              {shareCopied ? "Report link copied to clipboard" : ""}
            </span>

            <button
              type="button"
              disabled={rescanning}
              onClick={onRescan}
              aria-label="Rescan this URL"
              title="Run a fresh scan"
              className={cn(GHOST_BUTTON, "h-11 w-11 shrink-0")}
            >
              <RefreshCw aria-hidden="true" className={cn("h-4 w-4", rescanning && "animate-spin motion-reduce:animate-none")} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
