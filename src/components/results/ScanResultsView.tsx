"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Globe,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { ApertureSpinner } from "@/components/brand/ApertureSpinner";
import { BadgeEmbedCard } from "@/components/results/BadgeEmbedCard";
import { DomTreeExplorer } from "@/components/results/DomTreeExplorer";
import { MachineOutputTabs } from "@/components/results/MachineOutputTabs";
import { PipelineProgressBar } from "@/components/scanner/PipelineProgressBar";
import { useAuthModal } from "@/hooks/useAuthModal";
import { useScanStream } from "@/hooks/useScanStream";
import { cn } from "@/lib/utils/cn";
import { formatDuration, formatRelativeTime } from "@/lib/utils/url";
import type { ScanResult } from "@/types/scan";

function getScoreBadge(score: number): {
  label: string;
  colorClass: string;
  barColor: string;
} {
  if (score >= 85) {
    return {
      label: "Excellent",
      colorClass: "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]",
      barColor: "#34D399",
    };
  }
  if (score >= 65) {
    return {
      label: "Good",
      colorClass: "border-[#6A5CFF]/40 bg-[#6A5CFF]/15 text-[#A855F7]",
      barColor: "#6A5CFF",
    };
  }
  if (score >= 45) {
    return {
      label: "Needs Signals",
      colorClass: "border-[#FF8A3D]/40 bg-[#FF8A3D]/15 text-[#FF8A3D]",
      barColor: "#FF8A3D",
    };
  }
  return {
    label: "Agent-Blind",
    colorClass: "border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#F43F5E]",
    barColor: "#F43F5E",
  };
}

export interface ScanResultsViewProps {
  initialScan: ScanResult;
}

export function ScanResultsView({ initialScan }: ScanResultsViewProps) {
  const router = useRouter();
  const { user, openAuthModal } = useAuthModal();
  const { scan: liveScan, streamEvent, currentStatus, isLive } = useScanStream({
    scanId: initialScan.id,
    initialScan,
  });

  const scan = liveScan ?? initialScan;

  const [shareCopied, setShareCopied] = useState(false);
  const [rescanning, setRescanning] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [monitoredMessage, setMonitoredMessage] = useState<string | null>(null);
  const [downloadingFixPack, setDownloadingFixPack] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [expandedChecks, setExpandedChecks] = useState(true);

  const triggerFixPackDownload = async () => {
    setActionError(null);
    setDownloadingFixPack(true);
    try {
      const res = await fetch(`/api/scan/${scan.id}/fix-pack`, {
        credentials: "same-origin",
      });
      if (res.status === 401) {
        setDownloadingFixPack(false);
        openAuthModal({
          reason:
            "Enter your email to verify via 6-digit code and unlock your Fix-Pack ZIP (llms.txt, Schema.org JSON-LD, robots patch & AI-IDE Fix Prompt).",
          onSuccess: () => {
            void triggerFixPackDownload();
          },
        });
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Unable to download Fix-Pack ZIP.");
      }
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `parsory-fix-pack-${scan.normalizedDomain}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Download failed.",
      );
    } finally {
      setDownloadingFixPack(false);
    }
  };

  const handleDownloadFixPack = () => {
    if (!user) {
      openAuthModal({
        reason:
          "Sign in with a 6-digit code to generate and download your full Fix-Pack ZIP (llms.txt, schema-org.jsonld, robots-ai-patch.txt & AI-IDE Fix Prompt).",
        onSuccess: () => {
          void triggerFixPackDownload();
        },
      });
      return;
    }
    void triggerFixPackDownload();
  };

  const saveMonitoredDomain = async () => {
    setActionError(null);
    setMonitoring(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          url: scan.targetUrl,
          scanFrequency: "weekly",
          alertEmailEnabled: true,
          lastScanId: scan.id,
        }),
      });
      if (res.status === 401) {
        setMonitoring(false);
        openAuthModal({
          reason:
            "Sign in with a 6-digit code to save this domain and enable weekly agent-readability monitoring.",
          onSuccess: () => {
            void saveMonitoredDomain();
          },
        });
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Failed to save domain.");
      }
      setMonitoredMessage("Domain saved to your monitored projects.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not monitor domain.");
    } finally {
      setMonitoring(false);
    }
  };

  const handleMonitorDomain = () => {
    if (!user) {
      openAuthModal({
        reason:
          "Sign in with a 6-digit code to monitor this domain weekly and track score changes in your dashboard.",
        onSuccess: () => {
          void saveMonitoredDomain();
        },
      });
      return;
    }
    void saveMonitoredDomain();
  };

  const handleRescan = async () => {
    setActionError(null);
    setRescanning(true);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          url: scan.targetUrl,
          filterMode: scan.filterMode,
          forceRescan: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        scanId?: string;
        error?: string;
      };
      if (!res.ok || !data.scanId) {
        throw new Error(data.error || "Unable to trigger rescan.");
      }
      router.push(`/scan/${data.scanId}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Rescan failed.");
      setRescanning(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/domain/${encodeURIComponent(scan.normalizedDomain)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  // LIVE IN-PROGRESS STATE
  if (isLive) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-[rgba(155,163,179,0.18)] bg-[#131320] p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#6A5CFF]/40 bg-[#0B0B12]">
            <ApertureSpinner size={30} spinning />
          </div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#A855F7]">
            Live Deterministic Scan
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#E6E9F5]">
            Scanning {scan.normalizedDomain}
          </h1>
          <p className="mt-1 font-mono text-xs text-[#9BA3B3]">{scan.targetUrl}</p>

          <div className="mt-8">
            <PipelineProgressBar
              currentStatus={currentStatus}
              statusMessage={
                streamEvent?.message ||
                "Executing SSRF-hardened scan stages in sandboxed worker..."
              }
            />
          </div>
        </div>
      </div>
    );
  }

  // FAILED STATE
  if (scan.status === "failed") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-[#F43F5E]/40 bg-[#131320] p-8">
          <div className="flex items-start gap-4">
            <ShieldAlert className="h-7 w-7 shrink-0 text-[#F43F5E]" />
            <div>
              <h1 className="font-display text-xl font-bold text-[#E6E9F5]">
                Scan Failed for {scan.normalizedDomain}
              </h1>
              <p className="mt-1 font-mono text-xs text-[#9BA3B3]">
                {scan.targetUrl}
              </p>
              <p className="mt-4 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#F43F5E]">
                {scan.errorMessage || "Unable to complete scan."}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleRescan()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6A5CFF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5B4DF0]"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Try Again</span>
                </button>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-xl border border-[rgba(155,163,179,0.2)] bg-[#0B0B12] px-4 py-2.5 text-sm font-medium text-[#E6E9F5] hover:border-[#6A5CFF]"
                >
                  Scan Another URL
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const readability = scan.agentReadabilityScore ?? 0;
  const metadata = scan.metadataIntegrityScore ?? 0;
  const readabilityBadge = getScoreBadge(readability);
  const metadataBadge = getScoreBadge(metadata);

  const metaItems = [
    { label: "Title", ok: Boolean(scan.metadataChecks?.title) },
    { label: "Canonical URL", ok: Boolean(scan.metadataChecks?.canonicalUrl) },
    { label: "Open Graph", ok: Boolean(scan.metadataChecks?.openGraph) },
    { label: "Structured Data", ok: Boolean(scan.metadataChecks?.structuredData) },
  ];

  const signalRows = [
    { label: "Text Clarity", value: scan.contentSignals?.textClarity ?? 0 },
    { label: "Structure", value: scan.contentSignals?.structure ?? 0 },
    { label: "Semantic Density", value: scan.contentSignals?.semanticDensity ?? 0 },
    { label: "Actionability (CTAs)", value: scan.contentSignals?.actionability ?? 0 },
  ];

  const topBlockers = (scan.checks ?? []).filter((c) => c.status !== "pass").slice(0, 3);

  return (
    <div
      data-phase2-slot="scan-results-view"
      className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6"
    >
      {/* Header Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[rgba(155,163,179,0.16)] bg-[#131320] p-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#6A5CFF]/35 bg-[#0B0B12] text-[#6A5CFF]">
            <Globe className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <a
                href={scan.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate font-mono text-sm font-semibold text-[#E6E9F5] hover:text-[#A855F7] sm:text-base"
              >
                {scan.targetUrl}
              </a>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#9BA3B3]" />
            </div>
            <p className="mt-0.5 font-mono text-xs text-[#9BA3B3]">
              Scanned {formatRelativeTime(scan.completedAt ?? scan.createdAt)} &bull;{" "}
              {formatDuration(scan.durationMs)} &bull;{" "}
              {(scan.nodeCount ?? 0).toLocaleString()} nodes &bull;{" "}
              <Link
                href={`/domain/${encodeURIComponent(scan.normalizedDomain)}`}
                className="text-[#A855F7] hover:underline"
              >
                /domain/{scan.normalizedDomain}
              </Link>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(155,163,179,0.2)] bg-[#0B0B12] px-3.5 py-2 text-xs font-medium text-[#E6E9F5] transition-colors hover:border-[#6A5CFF]"
          >
            {shareCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
                <span className="text-[#34D399]">Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 text-[#9BA3B3]" />
                <span>Share</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={monitoring}
            onClick={handleMonitorDomain}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(155,163,179,0.2)] bg-[#0B0B12] px-3.5 py-2 text-xs font-medium text-[#E6E9F5] transition-colors hover:border-[#A855F7]"
          >
            <Bell className="h-3.5 w-3.5 text-[#FF8A3D]" />
            <span>{monitoring ? "Saving..." : "Monitor Weekly"}</span>
          </button>

          <button
            type="button"
            disabled={downloadingFixPack}
            onClick={handleDownloadFixPack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#34D399]/40 bg-[#34D399]/10 px-3.5 py-2 text-xs font-semibold text-[#34D399] transition-colors hover:bg-[#34D399]/20"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {downloadingFixPack
                ? "Building ZIP..."
                : "Generate Full Fix-Pack (ZIP)"}
            </span>
          </button>

          <button
            type="button"
            disabled={rescanning}
            onClick={() => void handleRescan()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6A5CFF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5B4DF0] disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", rescanning && "animate-spin")} />
            <span>Rescan</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-3 text-xs text-[#F43F5E]">
          {actionError}
        </div>
      )}

      {monitoredMessage && (
        <div className="flex items-center justify-between rounded-xl border border-[#34D399]/40 bg-[#34D399]/10 px-4 py-3 text-xs text-[#34D399]">
          <span>{monitoredMessage}</span>
          <Link href="/dashboard" className="font-semibold underline">
            Open Dashboard &rarr;
          </Link>
        </div>
      )}

      {/* Row 1: Agent Readability Score | Metadata Integrity | 4-Item Checklist */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9BA3B3]">
              Agent Readability Score
            </span>
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold",
                readabilityBadge.colorClass,
              )}
            >
              {readabilityBadge.label}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5 font-mono">
            <span className="text-4xl font-bold text-[#E6E9F5]">{readability}</span>
            <span className="text-sm text-[#9BA3B3]">/ 100</span>
          </div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#0B0B12]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${readability}%`,
                backgroundColor: readabilityBadge.barColor,
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9BA3B3]">
              Metadata Integrity
            </span>
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold",
                metadataBadge.colorClass,
              )}
            >
              {metadataBadge.label}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5 font-mono">
            <span className="text-4xl font-bold text-[#E6E9F5]">{metadata}</span>
            <span className="text-sm text-[#9BA3B3]">/ 100</span>
          </div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#0B0B12]">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${metadata}%`,
                backgroundColor: metadataBadge.barColor,
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
          <span className="text-xs font-medium text-[#9BA3B3]">
            Core Signals Verification
          </span>
          <ul className="mt-3 space-y-2.5">
            {metaItems.map((item) => (
              <li
                key={item.label}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-[#E6E9F5]">{item.label}</span>
                {item.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
                ) : (
                  <XCircle className="h-4 w-4 text-[#F43F5E]" />
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Top Blockers Callout (if any) */}
      {topBlockers.length > 0 && (
        <div className="rounded-2xl border border-[#FF8A3D]/30 bg-[#131320] p-5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#FF8A3D]" />
            <h2 className="font-display text-sm font-semibold text-[#E6E9F5]">
              Top {topBlockers.length} Agent Perception Blocker
              {topBlockers.length === 1 ? "" : "s"}
            </h2>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {topBlockers.map((blocker) => (
              <div
                key={blocker.id}
                className="rounded-xl border border-[rgba(155,163,179,0.14)] bg-[#0B0B12] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#E6E9F5]">
                    {blocker.label}
                  </span>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                      blocker.status === "fail"
                        ? "bg-[#F43F5E]/15 text-[#F43F5E]"
                        : "bg-[#FF8A3D]/15 text-[#FF8A3D]",
                    )}
                  >
                    {blocker.score}/{blocker.maxScore}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9BA3B3]">
                  {blocker.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Row 2: DOM Tree (Left) + Entities & Content Signals & Output Tabs (Right) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <DomTreeExplorer tree={scan.domTree} />
        </div>

        <div className="space-y-4 lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Entity Extraction */}
            <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#A855F7]" />
                <h3 className="font-display text-sm font-semibold text-[#E6E9F5]">
                  Entity Extraction
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {(scan.entities ?? []).map((ent, idx) => (
                  <div
                    key={`${ent.type}-${idx}`}
                    title={ent.value || ent.label}
                    className={cn(
                      "inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs",
                      ent.verified
                        ? "border-[#6A5CFF]/45 bg-[#6A5CFF]/15 text-[#E6E9F5]"
                        : "border-[rgba(155,163,179,0.18)] bg-[#0B0B12] text-[#9BA3B3]",
                    )}
                  >
                    <span className="font-mono text-[10px] uppercase text-[#A855F7]">
                      {ent.type}
                    </span>
                    <span className="truncate font-medium">{ent.label}</span>
                  </div>
                ))}
                {(scan.entities ?? []).length === 0 && (
                  <span className="text-xs text-[#9BA3B3]">
                    No verified entities extracted.
                  </span>
                )}
              </div>
            </div>

            {/* Content Signals */}
            <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
              <h3 className="mb-3 font-display text-sm font-semibold text-[#E6E9F5]">
                Content Signals
              </h3>
              <div className="space-y-2.5">
                {signalRows.map((sig) => (
                  <div key={sig.label}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-[#9BA3B3]">{sig.label}</span>
                      <span className="font-mono font-semibold text-[#E6E9F5]">
                        {sig.value}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B0B12]">
                      <div
                        className="h-full rounded-full bg-[#34D399]"
                        style={{ width: `${Math.max(2, sig.value)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <MachineOutputTabs
            machineOutputJson={scan.machineOutputJson}
            generatedLlmsTxt={scan.generatedLlmsTxt}
          />
        </div>
      </div>

      {/* AI Crawler Policy Matrix */}
      {scan.machineOutputJson?.aiCrawlerPolicy && (
        <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
          <h3 className="font-display text-sm font-semibold text-[#E6E9F5]">
            AI Crawler Policy Matrix (robots.txt)
          </h3>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-5">
            {scan.machineOutputJson.aiCrawlerPolicy.map((policy) => (
              <div
                key={policy.bot}
                className="rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#E6E9F5]">
                    {policy.bot}
                  </span>
                  {policy.allowed ? (
                    <span className="rounded bg-[#34D399]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#34D399]">
                      ALLOW
                    </span>
                  ) : (
                    <span className="rounded bg-[#F43F5E]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F43F5E]">
                      BLOCK
                    </span>
                  )}
                </div>
                <p className="mt-1.5 truncate font-mono text-[10px] text-[#9BA3B3]">
                  {policy.rule}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expandable 10 Deterministic Checks Breakdown */}
      <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
        <button
          type="button"
          onClick={() => setExpandedChecks((prev) => !prev)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <h3 className="font-display text-sm font-semibold text-[#E6E9F5]">
              10-Check Deterministic Audit Breakdown
            </h3>
            <p className="mt-0.5 text-xs text-[#9BA3B3]">
              {(scan.checks ?? []).filter((c) => c.status === "pass").length}/
              {(scan.checks ?? []).length} checks passed &bull; Transparent scoring
              formula
            </p>
          </div>
          {expandedChecks ? (
            <ChevronUp className="h-4 w-4 text-[#9BA3B3]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#9BA3B3]" />
          )}
        </button>

        {expandedChecks && (
          <div className="mt-4 divide-y divide-[rgba(155,163,179,0.1)] rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12]">
            {(scan.checks ?? []).map((check) => (
              <div
                key={check.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-block h-2 w-2 rounded-full",
                        check.status === "pass" && "bg-[#34D399]",
                        check.status === "warn" && "bg-[#FF8A3D]",
                        check.status === "fail" && "bg-[#F43F5E]",
                      )}
                    />
                    <span className="text-sm font-semibold text-[#E6E9F5]">
                      {check.label}
                    </span>
                    <span className="rounded border border-[rgba(155,163,179,0.18)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#9BA3B3]">
                      {check.category}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#9BA3B3]">
                    {check.summary}
                  </p>
                  {check.status !== "pass" && (
                    <p className="text-xs text-[#A855F7]">
                      Fix: {check.fixHint}
                    </p>
                  )}
                </div>

                <div className="shrink-0 font-mono text-sm font-semibold text-[#E6E9F5]">
                  {check.score}
                  <span className="text-xs text-[#9BA3B3]">/{check.maxScore}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dynamic SVG Badge Embed */}
      <BadgeEmbedCard domain={scan.normalizedDomain} />
    </div>
  );
}
