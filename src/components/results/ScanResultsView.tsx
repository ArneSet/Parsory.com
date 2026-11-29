"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, BellRing, Gauge, RefreshCw, ShieldAlert, Tags } from "lucide-react";
import { AuditBreakdown } from "@/components/results/AuditBreakdown";
import { BadgeEmbedCard } from "@/components/results/BadgeEmbedCard";
import { ContentSignalsPanel } from "@/components/results/ContentSignalsPanel";
import { CoreSignalsCard } from "@/components/results/CoreSignalsCard";
import { CrawlerPolicyMatrix } from "@/components/results/CrawlerPolicyMatrix";
import { DomTreeExplorer } from "@/components/results/DomTreeExplorer";
import { EntityExtractionPanel } from "@/components/results/EntityExtractionPanel";
import { LiveScanChamber } from "@/components/results/LiveScanChamber";
import { MachineOutputTabs } from "@/components/results/MachineOutputTabs";
import { PerceptionBlockers } from "@/components/results/PerceptionBlockers";
import { ReportHeader } from "@/components/results/ReportHeader";
import { TelemetryScoreCard } from "@/components/results/TelemetryScoreCard";
import { GHOST_BUTTON, PRIMARY_BUTTON, PRIMARY_BUTTON_SHINE } from "@/components/ui/buttons";
import { PANEL_CLASS } from "@/components/ui/panel";
import { useAuthModal } from "@/hooks/useAuthModal";
import { useScanStream } from "@/hooks/useScanStream";
import { cn } from "@/lib/utils/cn";
import type { ScanResult, ScanStatus } from "@/types/scan";

const STATUS_RANK: Record<ScanStatus, number> = {
  queued: 0,
  parse: 1,
  perceive: 2,
  analyze: 3,
  signalize: 4,
  completed: 5,
  failed: 5,
};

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

  // The hook prefers its last SSE event over newer polled snapshots, so a
  // stream that drops mid-scan (60s server cap, proxies) would pin the view in
  // the live state. Take whichever source has progressed further, and keep the
  // chamber up until the final snapshot (with completedAt) has loaded.
  const liveStatus = STATUS_RANK[scan.status] > STATUS_RANK[currentStatus] ? scan.status : currentStatus;
  const finalizing = scan.status === "completed" && !scan.completedAt;
  const showChamber = (isLive && scan.status !== "completed" && scan.status !== "failed") || finalizing;

  // LIVE IN-PROGRESS STATE
  if (showChamber) {
    return <LiveScanChamber scan={scan} currentStatus={liveStatus} streamEvent={streamEvent} />;
  }

  // FAILED STATE
  if (scan.status === "failed") {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
        <section
          aria-labelledby="scan-failed-title"
          className={cn(PANEL_CLASS, "isolate rounded-[2rem] border-[#F43F5E]/25 p-6 sm:p-9")}
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
            <div className="absolute inset-0 bg-[radial-gradient(55%_70%_at_0%_0%,rgba(244,63,94,0.16),transparent_65%)]" />
            <div className="parsory-noise absolute inset-0" />
          </div>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#FB7185] shadow-[0_0_26px_-8px_rgba(244,63,94,0.9)]"
            >
              <ShieldAlert className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#FB7185]">Scan failed</p>
              <h1 id="scan-failed-title" className="mt-2 font-display text-xl font-bold text-[#E6E9F5] sm:text-2xl">
                We couldn&apos;t complete the scan for <span className="[overflow-wrap:anywhere]">{scan.normalizedDomain}</span>
              </h1>
              <p className="mt-1 truncate font-mono text-xs text-[#9BA3B3]">{scan.targetUrl}</p>
              <p
                role="alert"
                className="mt-5 break-words rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.08] px-4 py-3 font-mono text-xs leading-relaxed text-[#FB7185]"
              >
                {scan.errorMessage || "Unable to complete scan."}
              </p>
              {actionError && (
                <p role="alert" className="mt-3 text-xs text-[#FB7185]">
                  {actionError}
                </p>
              )}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={rescanning}
                  onClick={() => void handleRescan()}
                  className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}
                >
                  <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
                  <RefreshCw aria-hidden="true" className={cn("relative h-4 w-4", rescanning && "animate-spin motion-reduce:animate-none")} />
                  <span className="relative">{rescanning ? "Restarting…" : "Try Again"}</span>
                </button>
                <Link href="/" className={cn(GHOST_BUTTON, "h-11 px-5 text-sm")}>
                  Scan Another URL
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const checks = scan.checks ?? [];
  const passedChecks = checks.filter((check) => check.status === "pass").length;
  const metadataChecks = scan.metadataChecks;
  const verifiedSignals = [
    metadataChecks?.title,
    metadataChecks?.canonicalUrl,
    metadataChecks?.openGraph,
    metadataChecks?.structuredData,
  ].filter(Boolean).length;

  // Costliest failing checks first (largest point gap), stable within ties.
  const topBlockers = checks
    .filter((check) => check.status !== "pass")
    .sort((a, b) => b.maxScore - b.score - (a.maxScore - a.score))
    .slice(0, 3);

  return (
    <div
      data-phase2-slot="scan-results-view"
      className="relative isolate mx-auto w-full max-w-7xl px-4 pb-20 pt-6 sm:px-6 sm:pt-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem] [mask-image:linear-gradient(to_bottom,#000_20%,transparent)]"
      >
        <div className="parsory-atmosphere absolute inset-0 opacity-60" />
        <div className="parsory-mesh-grid absolute inset-0 opacity-50" />
      </div>

      <div className="flex flex-col gap-4 sm:gap-5">
        <ReportHeader
          scan={scan}
          downloadingFixPack={downloadingFixPack}
          monitoring={monitoring}
          monitored={monitoredMessage !== null}
          rescanning={rescanning}
          shareCopied={shareCopied}
          onDownloadFixPack={handleDownloadFixPack}
          onMonitor={handleMonitorDomain}
          onShare={() => void handleShare()}
          onRescan={() => void handleRescan()}
        />

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[#F43F5E]/35 bg-[#F43F5E]/[0.08] px-4 py-3 text-xs text-[#FB7185]"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{actionError}</span>
          </div>
        )}

        {monitoredMessage && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-[#34D399]/35 bg-[#34D399]/[0.08] px-4 py-3 text-xs text-[#34D399]"
          >
            <span className="flex items-center gap-2">
              <BellRing aria-hidden="true" className="h-4 w-4 shrink-0" />
              {monitoredMessage}
            </span>
            <Link
              href="/dashboard?tab=projects"
              className="inline-flex items-center gap-1 font-semibold text-[#E6E9F5] outline-none hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#34D399]/60"
            >
              Open Dashboard
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Row 1 — telemetry score cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TelemetryScoreCard
            title="Agent Readability Score"
            titleId="readability-score-title"
            score={scan.agentReadabilityScore}
            icon={<Gauge className="h-4 w-4 text-[#A9A1FF]" />}
            caption={`${passedChecks}/${checks.length} deterministic checks passed`}
          />
          <TelemetryScoreCard
            title="Metadata Integrity"
            titleId="metadata-score-title"
            score={scan.metadataIntegrityScore}
            icon={<Tags className="h-4 w-4 text-[#A9A1FF]" />}
            caption={`${verifiedSignals}/4 core metadata signals verified`}
            delay={0.12}
          />
          <div className="min-w-0 sm:col-span-2 lg:col-span-1">
            <CoreSignalsCard checks={metadataChecks} />
          </div>
        </div>

        {topBlockers.length > 0 && (
          <PerceptionBlockers
            blockers={topBlockers}
            isAuthenticated={Boolean(user)}
            downloading={downloadingFixPack}
            onUnlock={handleDownloadFixPack}
          />
        )}

        {/* Row 2 — high-density workbench */}
        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-5">
            <DomTreeExplorer key={scan.id} tree={scan.domTree} />
          </div>
          <div className="flex min-w-0 flex-col gap-4 sm:gap-5 lg:col-span-7">
            <div className="grid min-w-0 gap-4 sm:grid-cols-2 sm:gap-5">
              <EntityExtractionPanel entities={scan.entities} />
              <ContentSignalsPanel signals={scan.contentSignals} />
            </div>
            <MachineOutputTabs
              machineOutputJson={scan.machineOutputJson}
              generatedLlmsTxt={scan.generatedLlmsTxt}
            />
          </div>
        </div>

        {/* Row 3 — AI crawler policy */}
        {scan.machineOutputJson?.aiCrawlerPolicy && scan.machineOutputJson.aiCrawlerPolicy.length > 0 && (
          <CrawlerPolicyMatrix policies={scan.machineOutputJson.aiCrawlerPolicy} />
        )}

        {/* Row 4 — deterministic audit */}
        <AuditBreakdown checks={scan.checks} />

        {/* Row 5 — badge embed */}
        <BadgeEmbedCard domain={scan.normalizedDomain} />
      </div>
    </div>
  );
}
