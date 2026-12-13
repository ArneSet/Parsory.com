"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Check, Lock, RefreshCw, ShieldAlert, X } from "lucide-react";
import { PreCheckoutModal } from "@/components/billing/PreCheckoutModal";
import { AgentDigest } from "@/components/results/AgentDigest";
import { AuditBreakdown } from "@/components/results/AuditBreakdown";
import { BadgeEmbedCard } from "@/components/results/BadgeEmbedCard";
import { CheckStatusStrip } from "@/components/results/CheckStatusStrip";
import { ContentSignalsPanel } from "@/components/results/ContentSignalsPanel";
import { CoreSignalsList, countVerifiedSignals } from "@/components/results/CoreSignalsCard";
import { CrawlerPolicyMatrix } from "@/components/results/CrawlerPolicyMatrix";
import { DomTreeExplorer } from "@/components/results/DomTreeExplorer";
import { EntityExtractionPanel } from "@/components/results/EntityExtractionPanel";
import { downloadFixPackZip, FIX_PACK_FILES } from "@/components/results/fix-pack";
import { GenerativeUiLensPanel } from "@/components/results/GenerativeUiLensPanel";
import { HOSTED_SURFACE_ANCHOR, HostedSurfacePanel } from "@/components/results/HostedSurfacePanel";
import { LiveScanChamber } from "@/components/results/LiveScanChamber";
import { MachineOutputTabs } from "@/components/results/MachineOutputTabs";
import { OpenProtocolMatrix } from "@/components/results/OpenProtocolMatrix";
import { PerceptionBlockers } from "@/components/results/PerceptionBlockers";
import { PillarBreakdownStrip } from "@/components/results/PillarBreakdownStrip";
import { ReportHeader, type ShareState } from "@/components/results/ReportHeader";
import { ReportLensBar } from "@/components/results/ReportLensBar";
import { isFilterMode, LENS_CHECK_CATEGORIES, topBlockers } from "@/components/results/report-model";
import { resolveShareUrl } from "@/components/results/share-url";
import { SsrRealityPanel } from "@/components/results/SsrRealityPanel";
import { TelemetryRibbon } from "@/components/results/TelemetryRibbon";
import { TelemetryScoreCard } from "@/components/results/TelemetryScoreCard";
import { METADATA_TIERS, SCORE_TIERS } from "@/components/score/score-tier";
import { confirmCheckoutSession, stripCheckoutParams } from "@/lib/billing/reconcile-client";
import { GHOST_BUTTON, PRIMARY_BUTTON } from "@/components/ui/buttons";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { useAuthModal } from "@/hooks/useAuthModal";
import { useScanStream } from "@/hooks/useScanStream";
import { copyText } from "@/lib/utils/clipboard";
import { cn } from "@/lib/utils/cn";
import type { FilterMode, PaidTier, ProjectSummary, ScanResult, ScanStatus } from "@/types/scan";

const STATUS_RANK: Record<ScanStatus, number> = {
  queued: 0,
  parse: 1,
  perceive: 2,
  analyze: 3,
  signalize: 4,
  completed: 5,
  failed: 5,
};

const SHARE_RESET_MS = 2000;

export interface ScanResultsViewProps {
  initialScan: ScanResult;
  /** Public origin for embed snippets, resolved on the server (hydration-safe). */
  publicOrigin: string;
}

/** Notice row under the header (errors, clipboard fallback, monitoring saved). */
function Notice({
  tone,
  children,
  onDismiss,
}: {
  tone: "error" | "neutral";
  children: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs",
        tone === "error" ? "border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] text-[#FB7185]" : "border-white/[0.08] bg-[#101018] text-[#C9CEDB]",
      )}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="-my-2 -mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#9BA3B3] outline-none hover:bg-white/[0.05] hover:text-[#E6E9F5] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function ScanResultsView({ initialScan, publicOrigin }: ScanResultsViewProps) {
  const router = useRouter();
  const { user, isLoading: authLoading, openAuthModal, refreshUser } = useAuthModal();
  const { scan: liveScan, streamEvent, currentStatus, isLive } = useScanStream({
    scanId: initialScan.id,
    initialScan,
  });
  const [refreshedScan, setRefreshedScan] = useState<ScanResult | null>(null);
  const scan = refreshedScan ?? liveScan ?? initialScan;

  // Cached / server-rendered reports show exact scores on first paint; only a
  // report revealed live in this session counts up (snappy, 0.45s).
  const [revealedLive] = useState(() => initialScan.status !== "completed" || !initialScan.completedAt);
  const scanFocus: FilterMode = isFilterMode(initialScan.filterMode) ? initialScan.filterMode : "full";
  const [lens, setLens] = useState<FilterMode>(scanFocus);

  const [shareState, setShareState] = useState<ShareState>("idle");
  const [shareFallbackUrl, setShareFallbackUrl] = useState<string | null>(null);
  const shareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [rescanning, setRescanning] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [savedMonitorFor, setSavedMonitorFor] = useState<string | null>(null);
  // `weekly` drives the Monitor button; `all` (any frequency) activates a Pro hosted surface.
  const [monitorLookup, setMonitorLookup] = useState<{
    userId: string;
    weekly: ReadonlySet<string>;
    all: ReadonlySet<string>;
  } | null>(null);
  const [showMonitorSaved, setShowMonitorSaved] = useState<"weekly" | "manual" | null>(null);
  const [downloadingFixPack, setDownloadingFixPack] = useState(false);
  const [unlockingWithCredit, setUnlockingWithCredit] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [checkoutTier, setCheckoutTier] = useState<PaidTier | null>(null);

  const reloadScanSnapshot = async (targetScanId: string): Promise<ScanResult | null> => {
    try {
      const res = await fetch(`/api/scan/${encodeURIComponent(targetScanId)}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { scan?: ScanResult };
      if (data.scan) {
        setRefreshedScan(data.scan);
        return data.scan;
      }
    } catch {
      // Non-fatal
    }
    return null;
  };

  // After Stripe Checkout returns here, confirm the session server-side
  // (idempotent with the webhook), then poll briefly until the unlock shows.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") !== "success") return;
    if (scan.reportAccess?.unlocked ?? Boolean(scan.deepUnlocked)) {
      stripCheckoutParams();
      return;
    }

    let active = true;
    const controller = new AbortController();
    const timers: ReturnType<typeof setTimeout>[] = [];
    const refreshSnapshot = () => {
      if (!active) return;
      void refreshUser();
      void reloadScanSnapshot(scan.id).then((fresh) => {
        if (active && fresh?.reportAccess?.unlocked) {
          router.refresh();
        }
      });
    };

    void confirmCheckoutSession(params.get("session_id"), controller.signal).then(() => {
      if (!active) return;
      stripCheckoutParams();
      refreshSnapshot();
    });
    for (const delayMs of [2800, 5000]) {
      timers.push(setTimeout(refreshSnapshot, delayMs));
    }
    return () => {
      active = false;
      controller.abort();
      timers.forEach((t) => clearTimeout(t));
    };
  }, [scan.id, scan.deepUnlocked, scan.reportAccess?.unlocked, refreshUser, router]);

  useEffect(
    () => () => {
      if (shareTimer.current) clearTimeout(shareTimer.current);
    },
    [],
  );

  // "Monitoring weekly" must survive reloads: ask the projects API once per
  // signed-in user and derive the state from the answer.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    // A failed lookup settles as "no projects": the Monitor button keeps its
    // default state and the hosted surface reports not hosted, never hangs.
    const settleEmpty = () => {
      if (active) setMonitorLookup({ userId, weekly: new Set(), all: new Set() });
    };
    fetch("/api/projects", { credentials: "same-origin" })
      .then((res) => (res.ok ? (res.json() as Promise<{ projects?: ProjectSummary[] }>) : null))
      .then((data) => {
        if (!active) return;
        if (!data?.projects) {
          settleEmpty();
          return;
        }
        const weekly = data.projects.filter((project) => project.scanFrequency === "weekly").map((project) => project.domain);
        setMonitorLookup({
          userId,
          weekly: new Set(weekly),
          all: new Set(data.projects.map((project) => project.domain)),
        });
      })
      .catch(settleEmpty);
    return () => {
      active = false;
    };
  }, [userId]);

  const monitored =
    userId !== null &&
    (savedMonitorFor === userId || (monitorLookup?.userId === userId && monitorLookup.weekly.has(scan.normalizedDomain)));
  const hasProject =
    userId !== null &&
    (savedMonitorFor === userId || (monitorLookup?.userId === userId && monitorLookup.all.has(scan.normalizedDomain)));
  // Until the session and the viewer's projects are known, plan-dependent UI stays neutral.
  const viewerResolving = authLoading || (userId !== null && monitorLookup?.userId !== userId && savedMonitorFor !== userId);

  // A live scan that finishes here retitles the tab (the server rendered "Scanning …").
  const finalScore = scan.status === "completed" && scan.completedAt ? scan.agentReadabilityScore : null;
  useEffect(() => {
    if (!revealedLive) return;
    if (finalScore !== null) {
      document.title = `${scan.normalizedDomain} — ${finalScore}/100 Agent Readability | Parsory`;
    } else if (scan.status === "failed") {
      document.title = `Scan failed · ${scan.normalizedDomain} | Parsory`;
    }
  }, [revealedLive, finalScore, scan.status, scan.normalizedDomain]);

  /* ----------------------------------------------------------- actions -- */

  const triggerFixPackDownload = async () => {
    setActionError(null);
    setDownloadingFixPack(true);
    // Shared helper: appends the anchor and revokes the blob URL after a beat,
    // which Safari and Firefox need to actually start the download.
    const result = await downloadFixPackZip(scan.id, scan.normalizedDomain);
    setDownloadingFixPack(false);
    if (result.ok) {
      setShowUpgradePrompt(false);
      void refreshUser();
      if (result.unlockedScanId && result.unlockedScanId !== scan.id) {
        router.replace(`/scan/${result.unlockedScanId}`);
      } else {
        await reloadScanSnapshot(scan.id);
        router.refresh();
      }
      return;
    }
    if (result.status === 401) {
      openAuthModal({
        reason: "Your session expired. Verify with a 6-digit code to download the Headless Kit ZIP.",
        onSuccess: () => {
          void triggerFixPackDownload();
        },
      });
      return;
    }
    if (result.status === 402) {
      setShowUpgradePrompt(true);
      return;
    }
    setActionError(result.error);
  };

  const spendExistingCreditToUnlock = async () => {
    if (unlockingWithCredit) return;
    setActionError(null);
    setUnlockingWithCredit(true);
    try {
      const res = await fetch("/api/billing/unlock-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ scanId: scan.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        unlocked?: boolean;
        unlockedScanId?: string;
        error?: string;
      };
      if (res.status === 402) {
        setCheckoutTier("audit_pass");
        return;
      }
      if (!res.ok || !data.unlocked) {
        throw new Error(data.error || "Unable to unlock this report right now.");
      }
      setShowUpgradePrompt(false);
      void refreshUser();
      if (data.unlockedScanId && data.unlockedScanId !== scan.id) {
        router.replace(`/scan/${data.unlockedScanId}`);
      } else {
        await reloadScanSnapshot(scan.id);
        router.refresh();
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not unlock report.");
    } finally {
      setUnlockingWithCredit(false);
    }
  };

  const handleUnlockRequest = (tier: PaidTier) => {
    // Pass holders with remaining unlocks spend 1 existing credit directly instead of paying again.
    if (tier === "audit_pass" && user && (user.plan === "pro" || (user.auditPassCredits ?? 0) > 0)) {
      void spendExistingCreditToUnlock();
      return;
    }
    setCheckoutTier(tier);
  };

  const handleDownloadFixPack = () => {
    if (!user) {
      openAuthModal({
        reason: `Sign in with a 6-digit code to download the ${FIX_PACK_FILES.length}-file Headless Transformation Kit ZIP: llms.txt, llms-full.txt, MCP Server Card, API Catalog, MCP server starter, Markdown middleware, Schema.org JSON-LD, robots AI patch, AI-IDE fix prompt and SHA-256 manifest.`,
        onSuccess: () => {
          void triggerFixPackDownload();
        },
      });
      return;
    }
    void triggerFixPackDownload();
  };

  const saveMonitoredDomain = async (forUserId: string) => {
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
        openAuthModal({
          reason: "Sign in with a 6-digit code to monitor this domain weekly.",
          onSuccess: (signedIn) => {
            void saveMonitoredDomain(signedIn.id);
          },
        });
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        project?: { scanFrequency?: "manual" | "weekly" };
      };
      if (!res.ok) {
        throw new Error(data.error || "Failed to save the domain.");
      }
      const savedFreq = data.project?.scanFrequency === "weekly" ? "weekly" : "manual";
      if (savedFreq === "weekly") {
        setSavedMonitorFor(forUserId);
      } else {
        setMonitorLookup((prev) => {
          const all = new Set(prev?.all ?? []);
          all.add(scan.normalizedDomain);
          return {
            userId: forUserId,
            weekly: new Set(prev?.weekly ?? []),
            all,
          };
        });
      }
      setShowMonitorSaved(savedFreq);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not monitor this domain.");
    } finally {
      setMonitoring(false);
    }
  };

  const handleMonitorDomain = () => {
    if (!user) {
      openAuthModal({
        reason: "Sign in with a 6-digit code to monitor this domain weekly and track score changes in your dashboard.",
        onSuccess: (signedIn) => {
          void saveMonitoredDomain(signedIn.id);
        },
      });
      return;
    }
    void saveMonitoredDomain(user.id);
  };

  const handleRescan = async () => {
    setActionError(null);
    setRescanning(true);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ url: scan.targetUrl, filterMode: scan.filterMode, forceRescan: true }),
      });
      const data = (await res.json().catch(() => ({}))) as { scanId?: string; error?: string };
      if (!res.ok || !data.scanId) throw new Error(data.error || "Unable to trigger a rescan.");
      router.push(`/scan/${data.scanId}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Rescan failed.");
      setRescanning(false);
    }
  };

  const handleShare = async () => {
    const url = resolveShareUrl(scan, window.location.origin);
    const copied = await copyText(url);
    setShareState(copied ? "copied" : "error");
    setShareFallbackUrl(copied ? null : url);
    if (shareTimer.current) clearTimeout(shareTimer.current);
    shareTimer.current = setTimeout(() => setShareState("idle"), SHARE_RESET_MS);
  };

  /* ------------------------------------------------------------ states -- */

  // The hook prefers its last SSE event over newer polled snapshots, so a
  // stream that drops mid-scan (60s server cap, proxies) would pin the view in
  // the live state. Take whichever source has progressed further, and keep the
  // chamber up until the final snapshot (with completedAt) has loaded.
  const liveStatus = STATUS_RANK[scan.status] > STATUS_RANK[currentStatus] ? scan.status : currentStatus;
  const finalizing = scan.status === "completed" && !scan.completedAt;
  const showChamber = (isLive && scan.status !== "completed" && scan.status !== "failed") || finalizing;

  if (showChamber) {
    return <LiveScanChamber key={scan.id} scan={scan} currentStatus={liveStatus} streamEvent={streamEvent} />;
  }

  if (scan.status === "failed") {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
        <section aria-labelledby="scan-failed-title" className={cn(PANEL_CLASS, "overflow-hidden")}>
          <div className="p-6 sm:p-8">
            <p className="flex items-center gap-2 text-[13px] font-medium text-[#FB7185]">
              <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" />
              Scan failed
            </p>
            <h1 id="scan-failed-title" className="mt-2 font-display text-xl font-semibold tracking-[-0.03em] text-[#F5F6FA] sm:text-2xl">
              We couldn&apos;t complete the scan for{" "}
              <span className="font-mono text-[0.9em] font-medium tracking-normal [overflow-wrap:anywhere]">{scan.normalizedDomain}</span>
            </h1>
            <p className="mt-1 truncate font-mono text-xs text-[#7D8597]">{scan.targetUrl}</p>
          </div>
          <p
            role="alert"
            className="break-words border-y border-white/[0.06] bg-[#0B0B12] px-6 py-4 font-mono text-xs leading-relaxed text-[#FB7185] sm:px-8"
          >
            {scan.errorMessage || "Unable to complete the scan."}
          </p>
          <div className="flex flex-col gap-3 p-6 sm:flex-row sm:px-8">
            <button
              type="button"
              disabled={rescanning}
              onClick={() => void handleRescan()}
              className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}
            >
              <RefreshCw aria-hidden="true" className={cn("h-4 w-4", rescanning && "animate-spin motion-reduce:animate-none")} />
              {rescanning ? "Restarting…" : "Try again"}
            </button>
            <Link href="/" className={cn(GHOST_BUTTON, "h-11 px-5 text-sm")}>
              Scan another URL
            </Link>
          </div>
          {actionError && (
            <p role="alert" className="px-6 pb-6 text-xs text-[#FB7185] sm:px-8">
              {actionError}
            </p>
          )}
        </section>
      </div>
    );
  }

  const checks = scan.checks ?? [];
  const passedChecks = checks.filter((check) => check.status === "pass").length;
  const verifiedSignals = countVerifiedSignals(scan.metadataChecks);
  const blockers = topBlockers(checks);
  const output = scan.machineOutputJson;
  const telemetry = output?.telemetry;
  const policies = output?.aiCrawlerPolicy ?? [];
  const isPro = user?.plan === "pro";
  const unlocked = scan.reportAccess?.unlocked ?? Boolean(scan.deepUnlocked);

  const machineOutput = (
    <MachineOutputTabs
      machineOutputJson={output}
      generatedLlmsTxt={scan.generatedLlmsTxt}
      reportAccess={scan.reportAccess}
      onUnlock={handleUnlockRequest}
    />
  );
  const crawlerPolicy = policies.length > 0 ? <CrawlerPolicyMatrix policies={policies} /> : null;
  const badge = <BadgeEmbedCard domain={scan.normalizedDomain} origin={publicOrigin} />;
  // Optional v1.1 fields stay undefined on older rows: every panel below degrades to a rescan hint.
  const protocolMatrix = output ? <OpenProtocolMatrix protocols={output.openProtocols} telemetry={telemetry} /> : null;
  const hostedSurface = (
    <HostedSurfacePanel
      scan={scan}
      publicOrigin={publicOrigin}
      isPro={isPro}
      hostedByViewer={isPro && hasProject}
      resolving={viewerResolving}
      monitoring={monitoring}
      onUpgrade={() => setCheckoutTier("pro_monthly")}
      onMonitor={handleMonitorDomain}
    />
  );
  const generativeLens = (
    <GenerativeUiLensPanel
      preview={output?.generativeUiPreview}
      domain={scan.normalizedDomain}
      unlocked={unlocked}
      isPro={isPro}
      resolving={authLoading}
      downloadingKit={downloadingFixPack}
      onUnlock={handleUnlockRequest}
      onDownloadKit={handleDownloadFixPack}
      onRescan={() => void handleRescan()}
      rescanning={rescanning}
      hostedSurfaceHref={`#${HOSTED_SURFACE_ANCHOR}`}
    />
  );

  return (
    <div data-phase2-slot="scan-results-view" className="mx-auto w-full max-w-7xl px-4 pb-20 pt-6 sm:px-6 sm:pt-8">
      <div className="flex flex-col gap-4">
        <ReportHeader
          scan={scan}
          downloadingFixPack={downloadingFixPack}
          monitoring={monitoring}
          monitored={monitored}
          rescanning={rescanning}
          shareState={shareState}
          onDownloadFixPack={handleDownloadFixPack}
          onMonitor={handleMonitorDomain}
          onShare={() => void handleShare()}
          onRescan={() => void handleRescan()}
          footer={telemetry ? <TelemetryRibbon telemetry={telemetry} /> : undefined}
        />

        {actionError && (
          <Notice tone="error" onDismiss={() => setActionError(null)}>
            <span className="flex items-start gap-2">
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 break-words">{actionError}</span>
            </span>
          </Notice>
        )}

        {showUpgradePrompt && (
          <div
            role="region"
            aria-label="Unlock the Headless Transformation Kit"
            className="flex flex-col justify-between gap-4 rounded-2xl border border-[#6A5CFF]/35 bg-[#101018] p-5 sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#C4BDFF]">
                <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                Unlock the {FIX_PACK_FILES.length}-file Headless Kit
              </p>
              <p className="mt-1.5 text-sm text-[#E6E9F5]">
                <code className="font-mono text-xs">llms.txt</code>, MCP Server Card, RFC 9727 API Catalog, MCP server
                starter, Markdown &amp; <code className="font-mono text-xs">Link</code> middleware, Schema.org JSON-LD and
                a SHA-256 manifest, tailored to {scan.normalizedDomain}.
              </p>
              <p className="mt-1 text-xs text-[#9BA3B3]">
                Final prices pursuant to § 19 UStG (0% VAT) &middot; Instant access via Stripe Direct.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCheckoutTier("audit_pass")}
                className={cn(PRIMARY_BUTTON, "h-10 px-4 text-xs")}
              >
                Headless Kit Pass &middot; 8.99 € (3 unlocks)
              </button>
              <button
                type="button"
                onClick={() => setCheckoutTier("pro_monthly")}
                className={cn(GHOST_BUTTON, "h-10 px-4 text-xs")}
              >
                Pro Continuous &middot; 18.95 €/mo
              </button>
              <button
                type="button"
                onClick={() => setShowUpgradePrompt(false)}
                aria-label="Dismiss upgrade prompt"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#9BA3B3] hover:bg-white/[0.05] hover:text-[#F5F6FA]"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {shareFallbackUrl && (
          <Notice tone="neutral" onDismiss={() => setShareFallbackUrl(null)}>
            <label htmlFor="share-fallback-url" className="block text-[#C9CEDB]">
              Clipboard access is blocked here. Copy the report link manually:
            </label>
            <input
              id="share-fallback-url"
              readOnly
              value={shareFallbackUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-2 h-9 w-full min-w-0 rounded-lg border border-white/[0.09] bg-[#06060A] px-3 font-mono text-xs text-[#E6E9F5] outline-none focus:border-[#6A5CFF]/70"
            />
          </Notice>
        )}

        {showMonitorSaved && (
          <Notice tone="neutral" onDismiss={() => setShowMonitorSaved(null)}>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-2">
                <Check aria-hidden="true" className="h-3.5 w-3.5 text-[#34D399]" strokeWidth={2.5} />
                {showMonitorSaved === "weekly"
                  ? `${scan.normalizedDomain} is now rescanned weekly.`
                  : `${scan.normalizedDomain} saved to your dashboard (manual scans — upgrade to Pro Continuous for automated weekly drift rescans).`}
              </span>
              <Link
                href="/dashboard?tab=projects"
                className="inline-flex items-center gap-1 font-medium text-[#F5F6FA] underline decoration-white/25 underline-offset-2 outline-none hover:decoration-white/60 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
              >
                Manage in dashboard
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </span>
          </Notice>
        )}

        {/* Executive row */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <TelemetryScoreCard
            title="Agent Readability Score"
            titleId="readability-score-title"
            score={scan.agentReadabilityScore}
            scale={SCORE_TIERS}
            animate={revealedLive}
            caption={`${passedChecks}/${checks.length} deterministic checks passed`}
          >
            <CheckStatusStrip checks={checks} />
          </TelemetryScoreCard>
          <TelemetryScoreCard
            title="Metadata Integrity"
            titleId="metadata-score-title"
            score={scan.metadataIntegrityScore}
            scale={METADATA_TIERS}
            animate={revealedLive}
            delay={0.08}
            caption={`${verifiedSignals}/4 core metadata signals verified`}
          >
            <CoreSignalsList checks={scan.metadataChecks} />
          </TelemetryScoreCard>
          <SsrRealityPanel telemetry={telemetry} className="md:col-span-2 xl:col-span-1" />
        </div>

        <PillarBreakdownStrip
          pillars={output?.pillars}
          detectedStack={output?.detectedStack ?? output?.generativeUiPreview?.detectedStack}
          onRescan={() => void handleRescan()}
          rescanning={rescanning}
        />

        <ReportLensBar lens={lens} onChange={setLens} scanFocus={scanFocus} />

        {/* Re-keyed per lens so the refocused workbench settles in. */}
        <div key={lens} className="parsory-lens-in flex flex-col gap-4">
          {lens === "full" && (
            <>
              <PerceptionBlockers
                blockers={blockers}
                isAuthenticated={Boolean(user)}
                downloading={downloadingFixPack}
                onGetFixPack={handleDownloadFixPack}
              />
              {generativeLens}
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
                <DomTreeExplorer key={scan.id} tree={scan.domTree} className="lg:col-span-5" />
                <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                    <EntityExtractionPanel entities={scan.entities} />
                    <ContentSignalsPanel signals={scan.contentSignals} />
                  </div>
                  {machineOutput}
                </div>
              </div>
              {hostedSurface}
              {protocolMatrix}
              {crawlerPolicy}
              <AuditBreakdown
                checks={scan.checks}
                freePreviewFixId={scan.reportAccess?.freePreviewFixId ?? null}
                onUnlock={handleUnlockRequest}
              />
              {badge}
            </>
          )}

          {lens === "dom" && (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
              <DomTreeExplorer key={scan.id} tree={scan.domTree} className="lg:col-span-7" />
              <AuditBreakdown
                checks={scan.checks}
                categories={LENS_CHECK_CATEGORIES.dom}
                title="Semantics & rendering checks"
                freePreviewFixId={scan.reportAccess?.freePreviewFixId ?? null}
                onUnlock={handleUnlockRequest}
                className="lg:col-span-5"
              />
            </div>
          )}

          {lens === "signals" && (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <ContentSignalsPanel signals={scan.contentSignals} />
                <EntityExtractionPanel entities={scan.entities} />
              </div>
              <section aria-labelledby="agent-digest-title" className={cn(PANEL_CLASS, "p-5 sm:p-6")}>
                <PanelHeader
                  titleId="agent-digest-title"
                  title="Agent digest"
                  description="Summary excerpt, heading outline, key links and schema types: exactly what an LLM reads."
                />
                <AgentDigest output={output} className="mt-5" />
              </section>
            </>
          )}

          {lens === "agent" && (
            <>
              {machineOutput}
              {hostedSurface}
              {protocolMatrix}
              {crawlerPolicy}
              {badge}
            </>
          )}
        </div>
      </div>

      <PreCheckoutModal
        tier={checkoutTier}
        onClose={() => setCheckoutTier(null)}
        returnPath={`/scan/${scan.id}`}
        returnScanId={scan.id}
      />
    </div>
  );
}
