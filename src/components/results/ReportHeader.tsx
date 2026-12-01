"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Bell, Check, Download, ExternalLink, RefreshCw, Share2, X } from "lucide-react";
import { GHOST_BUTTON, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { EYEBROW_CLASS, PANEL_CLASS } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { cn } from "@/lib/utils/cn";
import { formatDuration } from "@/lib/utils/url";
import type { ScanResult } from "@/types/scan";
import { FIX_PACK_FILES } from "./fix-pack";

export type ShareState = "idle" | "copied" | "error";

interface ReportHeaderProps {
  scan: ScanResult;
  downloadingFixPack: boolean;
  monitoring: boolean;
  monitored: boolean;
  rescanning: boolean;
  shareState: ShareState;
  onDownloadFixPack: () => void;
  onMonitor: () => void;
  onShare: () => void;
  onRescan: () => void;
  /** Rendered under a hairline at the bottom of the header (telemetry ribbon). */
  footer?: ReactNode;
}

/** "https://example.com/" -> "example.com", "https://x.dev/pricing" -> "x.dev/pricing". */
function displayUrl(targetUrl: string): string {
  return targetUrl.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
}

/**
 * Report identity on the left; one Mist primary (the Fix-Pack ZIP) on the
 * right, with quiet secondaries: Monitor weekly, Share and an icon Rescan.
 */
export function ReportHeader({
  scan,
  downloadingFixPack,
  monitoring,
  monitored,
  rescanning,
  shareState,
  onDownloadFixPack,
  onMonitor,
  onShare,
  onRescan,
  footer,
}: ReportHeaderProps) {
  const domainHref = `/domain/${encodeURIComponent(scan.normalizedDomain)}`;

  return (
    <header className={cn(PANEL_CLASS, "overflow-hidden")}>
      <div className="flex flex-col gap-5 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:px-6">
        <div className="min-w-0">
          <p className={EYEBROW_CLASS}>Agent perception report</p>
          <h1 className="mt-1.5 flex min-w-0 items-center gap-2">
            <a
              href={scan.targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 truncate font-display text-xl font-semibold tracking-[-0.02em] text-[#F3F4F8] outline-none transition-colors hover:text-white focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:text-[1.375rem]"
            >
              {displayUrl(scan.targetUrl)}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#7D8597]" />
          </h1>
          <p className="parsory-tabular mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[#9BA3B3]">
            <span>
              Scanned <RelativeTime iso={scan.completedAt ?? scan.createdAt} />
            </span>
            <span aria-hidden="true" className="text-[#5F6678]">&middot;</span>
            <span>{formatDuration(scan.durationMs)}</span>
            <span aria-hidden="true" className="text-[#5F6678]">&middot;</span>
            <span>{(scan.nodeCount ?? 0).toLocaleString("en-US")} nodes</span>
            {scan.isPublic && (
              <>
                <span aria-hidden="true" className="text-[#5F6678]">&middot;</span>
                <Link
                  href={domainHref}
                  className="min-w-0 truncate text-[#C9CEDB] underline decoration-white/20 underline-offset-2 outline-none hover:text-[#F3F4F8] hover:decoration-white/50 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                >
                  /domain/{scan.normalizedDomain}
                </Link>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:flex-nowrap lg:justify-end">
          <button
            type="button"
            disabled={downloadingFixPack}
            onClick={onDownloadFixPack}
            aria-describedby="fix-pack-files-hint"
            className={cn(PRIMARY_BUTTON, "h-11 px-4 text-sm sm:px-5")}
          >
            {downloadingFixPack ? (
              <span aria-hidden="true" className="parsory-spinner h-4 w-4" />
            ) : (
              <Download aria-hidden="true" className="h-4 w-4" />
            )}
            <span className="whitespace-nowrap">{downloadingFixPack ? "Building ZIP…" : "Download Fix-Pack ZIP"}</span>
            <span className="rounded-md border border-[#09090F]/15 bg-[#09090F]/[0.06] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-[#09090F]/70">
              {FIX_PACK_FILES.length} files
            </span>
          </button>
          <span id="fix-pack-files-hint" className="sr-only">
            {`Bundles ${FIX_PACK_FILES.join(", ")}.`}
          </span>

          <div className="flex items-center gap-2">
            {monitored ? (
              // Already monitored: the control becomes a way to manage it.
              <Link
                href="/dashboard?tab=projects"
                title="Manage monitored domains"
                className={cn(SECONDARY_BUTTON, "h-11 flex-1 px-4 text-sm sm:flex-none")}
              >
                <Check aria-hidden="true" className="h-4 w-4 text-[#34D399]" strokeWidth={2.5} />
                <span className="whitespace-nowrap">Monitoring weekly</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled={monitoring}
                onClick={onMonitor}
                className={cn(SECONDARY_BUTTON, "h-11 flex-1 px-4 text-sm sm:flex-none")}
              >
                <Bell aria-hidden="true" className="h-4 w-4 text-[#9BA3B3]" />
                <span className="whitespace-nowrap">{monitoring ? "Saving…" : "Monitor weekly"}</span>
              </button>
            )}

            <button type="button" onClick={onShare} className={cn(GHOST_BUTTON, "h-11 px-3.5 text-sm")}>
              {/* State colors live on the inner span: utility conflicts with the skin are not merged. */}
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap",
                  shareState === "copied" && "text-[#34D399]",
                  shareState === "error" && "text-[#FB7185]",
                )}
              >
                {shareState === "copied" ? (
                  <Check aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
                ) : shareState === "error" ? (
                  <X aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
                ) : (
                  <Share2 aria-hidden="true" className="h-4 w-4" />
                )}
                {shareState === "copied" ? "Link copied" : shareState === "error" ? "Copy failed" : "Share"}
              </span>
            </button>
            <span className="sr-only" aria-live="polite">
              {shareState === "copied" ? "Report link copied to clipboard" : shareState === "error" ? "Could not copy the report link" : ""}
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
      {footer && <div className="border-t border-white/[0.06]">{footer}</div>}
    </header>
  );
}
