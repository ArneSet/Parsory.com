"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, CreditCard, Loader2, Plug, Plus, RadioTower, Sparkles, X } from "lucide-react";
import { PreCheckoutModal } from "@/components/billing/PreCheckoutModal";
import { CodeSwitcher } from "@/components/docs/CodeSwitcher";
import { REMOTE_MCP_CONFIG_FILES, remoteMcpConfigs } from "@/components/docs/remote-mcp-config";
import { downloadFixPackZip } from "@/components/results/fix-pack";
import { surfaceEndpoints } from "@/components/results/headless-bridge-model";
import { SurfaceStatusPill, useSurfaceStatus } from "@/components/results/HostedSurfacePanel";
import { GHOST_BUTTON, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { CopyButton } from "@/components/ui/CopyButton";
import { HairlineTabs, hairlineTabIds } from "@/components/ui/HairlineTabs";
import { EYEBROW_CLASS, PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { useAuthModal } from "@/hooks/useAuthModal";
import { FREE_MAX_MONITORED_DOMAINS, PRO_MAX_MONITORED_DOMAINS } from "@/lib/billing/plans";
import {
  confirmCheckoutSession,
  stripCheckoutParams,
  type CheckoutConfirmation,
} from "@/lib/billing/reconcile-client";
import { cn } from "@/lib/utils/cn";
import type { ApiKeySummary, PaidTier, ProjectSummary, ScanResult, UserProfile } from "@/types/scan";
import { ApiKeysTab } from "./ApiKeysTab";
import { DashboardKpis } from "./DashboardKpis";
import { HistoryTab } from "./HistoryTab";
import { ProjectsTab } from "./ProjectsTab";

/* -------------------------------------------------------------------------- */
/* Hosted surfaces & Remote MCP                                               */
/* -------------------------------------------------------------------------- */

const BANNER_TONES = {
  neutral: "border-white/[0.1] bg-white/[0.03] text-[#C9CEDB]",
  success: "border-[#34D399]/30 bg-[#34D399]/[0.06] text-[#34D399]",
  warning: "border-[#FDBA74]/30 bg-[#FDBA74]/[0.06] text-[#FDBA74]",
} as const;

/**
 * Checkout return status. Green only after the server confirmed the Checkout
 * Session; a slow or failed activation says so and offers the way to support.
 */
function CheckoutStatusBanner({
  state,
  credits,
  onDismiss,
}: {
  state: { phase: "confirming" } | CheckoutConfirmation;
  credits: number;
  onDismiss: () => void;
}) {
  let tone: keyof typeof BANNER_TONES = "neutral";
  let icon = <Loader2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" />;
  let message: ReactNode = "Confirming your payment with Stripe…";

  if ("kind" in state) {
    if (state.kind === "confirmed") {
      tone = "success";
      icon = <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />;
      message =
        state.tier === "pro_monthly"
          ? "Payment confirmed. Pro Continuous is active. Stripe emails your PDF invoice."
          : `Payment confirmed. You have ${credits} Headless Kit unlock${credits === 1 ? "" : "s"} available. Stripe emails your PDF invoice.`;
    } else if (state.kind === "pending") {
      tone = "warning";
      icon = <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />;
      message =
        "Payment received. Stripe is still confirming it, and your purchase activates automatically once it clears. No need to pay again.";
    } else {
      tone = "warning";
      icon = <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />;
      message = (
        <>
          Payment received, but activation is taking longer than usual. Refresh in a minute. If it
          still doesn&rsquo;t show,{" "}
          <Link href="/support?topic=billing-credits-missing" className="underline underline-offset-2">
            we&rsquo;ll fix it for you
          </Link>
          .
        </>
      );
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "mt-5 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs leading-relaxed",
        BANNER_TONES[tone],
      )}
    >
      <span className="flex items-start gap-2">
        {icon}
        <span>{message}</span>
      </span>
      {"kind" in state && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss checkout status"
          className="-my-1 -mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-white/[0.06]"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function RemoteMcpCard({ origin, isPro }: { origin: string; isPro: boolean }) {
  const endpoint = `${origin.replace(/\/+$/, "")}/api/mcp`;
  return (
    <section aria-labelledby="remote-mcp-title" className={cn(PANEL_CLASS, "mt-4 p-5")}>
      <PanelHeader
        titleId="remote-mcp-title"
        icon={<Plug className="h-4 w-4 text-[#9BA3B3]" />}
        title="Connect via Remote MCP"
        description="Give Claude Desktop, Cursor or VS Code Copilot the parsory_audit_url, parsory_get_report and parsory_generate_headless_kit tools."
        actions={<CopyButton text={endpoint} label="Copy endpoint" ariaLabel="Copy Remote MCP endpoint URL" />}
      />
      <p className="mt-4 flex min-w-0 flex-wrap items-center gap-2 font-mono text-xs">
        <span className="rounded border border-[#6A5CFF]/40 px-1.5 py-0.5 font-semibold tracking-[0.06em] text-[#A9A1FF]">POST</span>
        <span className="min-w-0 break-all text-[#E6E9F5]">{endpoint}</span>
        <span className="text-[#7D8597]">&middot; Authorization: Bearer prs_live_…</span>
      </p>
      <CodeSwitcher className="mt-4" caption="Client config" variants={remoteMcpConfigs(endpoint)} />
      <ul className="mt-3 flex flex-col gap-1 text-xs leading-relaxed text-[#7D8597] sm:flex-row sm:flex-wrap sm:gap-x-4">
        {REMOTE_MCP_CONFIG_FILES.map((entry) => (
          <li key={entry.client}>
            {entry.client}: <code className="font-mono text-[#C9CEDB]">{entry.file}</code> ({entry.note})
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-[#7D8597]">
        {isPro ? "Authenticate with a key from the list above." : "Requires a Pro Continuous API key."}
      </p>
    </section>
  );
}

function DomainQuota({ used, limit, isPro, loaded }: { used: number; limit: number; isPro: boolean; loaded: boolean }) {
  const full = loaded && used >= limit;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-white/[0.07] bg-[#101018] px-4 py-3">
      <p className="flex items-baseline gap-3">
        <span className="text-[13px] font-medium text-[#E6E9F5]">Monitored domains</span>
        <span className="parsory-tabular font-mono text-sm">
          <span className={full ? "text-[#FF8A3D]" : "text-[#F5F6FA]"}>{loaded ? used : "–"}</span>
          <span className="text-[#7D8597]"> / {limit}</span>
        </span>
      </p>
      <div aria-hidden="true" className="h-1 w-full overflow-hidden rounded-full bg-white/[0.07] sm:w-48">
        <div
          className={cn("h-full rounded-full", full ? "bg-[#FF8A3D]" : "bg-[#6A5CFF]")}
          style={{ width: `${loaded ? Math.min(100, (used / limit) * 100) : 0}%` }}
        />
      </div>
      <p className="text-xs text-[#7D8597]">
        {isPro ? "Pro Continuous · any host" : `Free plan · Pro monitors up to ${PRO_MAX_MONITORED_DOMAINS}`}
      </p>
    </div>
  );
}

function HostedSurfaceRow({ project, origin }: { project: ProjectSummary; origin: string }) {
  // The surface serves the latest completed public scan: no scan yet means nothing to probe.
  const status = useSurfaceStatus(project.domain, {
    enabled: project.lastScanId !== null,
    fallback: "no-scan",
    refreshKey: project.lastScanId,
  });
  const url = surfaceEndpoints(origin, project.domain).mcp;
  return (
    <li className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="truncate font-mono text-sm font-semibold text-[#F5F6FA]">{project.domain}</span>
          <SurfaceStatusPill status={status} />
        </p>
        <p className="mt-1 truncate font-mono text-[11.5px] text-[#9BA3B3]" title={url}>
          {url}
        </p>
      </div>
      <CopyButton
        text={url}
        label="Copy MCP URL"
        ariaLabel={`Copy hosted MCP URL for ${project.domain}`}
        className="self-start sm:self-auto"
      />
    </li>
  );
}

function HostedSurfacesSection({
  projects,
  loaded,
  isPro,
  origin,
  onUpgrade,
}: {
  projects: ProjectSummary[];
  loaded: boolean;
  isPro: boolean;
  origin: string;
  onUpgrade: () => void;
}) {
  if (!isPro) {
    return (
      <section aria-labelledby="hosted-surfaces-title" className="rounded-2xl border border-[#6A5CFF]/30 bg-[#101018] p-5 sm:p-6">
        <PanelHeader
          titleId="hosted-surfaces-title"
          icon={<RadioTower className="h-4 w-4 text-[#A9A1FF]" />}
          title="Hosted Live MCP Surfaces"
          description={`Pro Continuous compiles every monitored domain into a live, read-only MCP endpoint with hosted llms.txt, Server Card and API Catalog, auto-synced from every new scan. Up to ${PRO_MAX_MONITORED_DOMAINS} domains, next to any host.`}
        />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={onUpgrade} className={cn(PRIMARY_BUTTON, "h-11 px-4 text-sm")}>
            <Sparkles aria-hidden="true" className="h-4 w-4" />
            Launch Hosted Surfaces &middot; 18.95 €/mo
          </button>
          <Link href="/api-docs#hosted-surfaces" className={cn(GHOST_BUTTON, "h-11 px-4 text-sm")}>
            Try the live showcase
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="hosted-surfaces-title" className={cn(PANEL_CLASS, "overflow-hidden")}>
      <div className="px-5 pb-3 pt-5">
        <PanelHeader
          titleId="hosted-surfaces-title"
          icon={<RadioTower className="h-4 w-4 text-[#9BA3B3]" />}
          title="Hosted Live MCP Surfaces"
          description="One read-only MCP endpoint per monitored domain, serving its latest completed public scan. Status is probed live."
        />
      </div>
      {!loaded ? (
        <div aria-hidden="true" className="mx-5 mb-5 h-20 rounded-xl bg-white/[0.03]" />
      ) : projects.length === 0 ? (
        <p className="border-t border-white/[0.06] px-5 py-5 text-sm text-[#9BA3B3]">
          Monitor a domain above and its hosted MCP endpoint appears here.
        </p>
      ) : (
        <ul className="divide-y divide-white/[0.05] border-t border-white/[0.06]">
          {projects.map((project) => (
            <HostedSurfaceRow key={project.id} project={project} origin={origin} />
          ))}
        </ul>
      )}
    </section>
  );
}

type DashboardTab = "projects" | "history" | "api-keys";

const TABS = [
  { id: "projects", label: "Projects", shortLabel: "Projects" },
  { id: "history", label: "Scan history", shortLabel: "History" },
  { id: "api-keys", label: "API keys", shortLabel: "API keys" },
] as const satisfies ReadonlyArray<{ id: DashboardTab; label: string; shortLabel: string }>;

const TAB_ID_BASE = "dashboard";

interface WorkspaceData {
  projects: ProjectSummary[];
  scans: ScanResult[];
  apiKeys: ApiKeySummary[];
  partial: boolean;
}

async function readList<T>(res: Response, key: string): Promise<T[]> {
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as Record<string, T[] | undefined>;
  return data[key] ?? [];
}

async function fetchWorkspace(): Promise<WorkspaceData> {
  const [projectsRes, scansRes, keysRes] = await Promise.all([
    fetch("/api/projects", { credentials: "same-origin" }),
    fetch("/api/scan?limit=50", { credentials: "same-origin" }),
    fetch("/api/api-keys", { credentials: "same-origin" }),
  ]);
  const [projects, scans, apiKeys] = await Promise.all([
    readList<ProjectSummary>(projectsRes, "projects"),
    readList<ScanResult>(scansRes, "scans"),
    readList<ApiKeySummary>(keysRes, "apiKeys"),
  ]);
  return { projects, scans, apiKeys, partial: !projectsRes.ok || !scansRes.ok || !keysRes.ok };
}

/** Signed-in workspace: KPI row, URL-synced tabs and all dashboard API wiring. */
export function DashboardWorkspace({ user, publicOrigin }: { user: UserProfile; publicOrigin: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openAuthModal, refreshUser } = useAuthModal();

  const isPro = user.plan === "pro";
  const tabParam = searchParams.get("tab");
  const checkoutParam = searchParams.get("checkout");
  const activeTab: DashboardTab = tabParam === "history" ? "history" : tabParam === "api-keys" ? "api-keys" : "projects";

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeySummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [checkoutTier, setCheckoutTier] = useState<PaidTier | null>(null);
  // Never claim success before the server confirmed the Checkout Session.
  const [checkoutPhase, setCheckoutPhase] = useState<
    { phase: "confirming" } | CheckoutConfirmation | null
  >(() => (checkoutParam === "success" ? { phase: "confirming" } : null));
  const checkoutSessionId = searchParams.get("session_id");

  useEffect(() => {
    if (checkoutParam !== "success") return;
    const controller = new AbortController();
    void confirmCheckoutSession(checkoutSessionId, controller.signal).then(async (result) => {
      if (controller.signal.aborted) return;
      await refreshUser();
      setCheckoutPhase(result.kind === "stale" ? null : result);
      stripCheckoutParams();
    });
    return () => controller.abort();
  }, [checkoutParam, checkoutSessionId, refreshUser]);

  const applyData = useCallback((data: WorkspaceData) => {
    setProjects(data.projects);
    setScans(data.scans);
    setApiKeys(data.apiKeys);
    setLoaded(true);
    if (data.partial) setError("Some workspace data could not be loaded. Refresh to try again.");
  }, []);

  useEffect(() => {
    let active = true;
    fetchWorkspace()
      .then((data) => {
        if (active) applyData(data);
      })
      .catch(() => {
        if (!active) return;
        setError("Failed to load dashboard data.");
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [applyData]);

  // Native history update: useSearchParams follows it, and switching tabs
  // costs no server round trip (the page itself renders per request).
  const setActiveTab = (tab: DashboardTab) => {
    window.history.replaceState(null, "", `/dashboard?tab=${tab}`);
  };

  /* ------------------------------------------------------------ actions -- */

  const addProject = async (url: string): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ url, scanFrequency: "weekly", alertEmailEnabled: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        project?: ProjectSummary;
        error?: string;
        code?: string;
      };
      if (res.status === 402) {
        if (isPro || data.code === "PLAN_LIMIT_REACHED") {
          setError(
            data.error ||
              "Your Pro Continuous plan covers up to 5 monitored domains. Remove an existing domain or request custom agency capacity via /support.",
          );
          return false;
        }
        setError(data.error || "Upgrade to Pro Continuous to monitor up to 5 domains.");
        setCheckoutTier("pro_monthly");
        return false;
      }
      if (!res.ok || !data.project) throw new Error(data.error || "Unable to add domain.");
      const saved = data.project;
      setProjects((previous) => [saved, ...previous.filter((project) => project.id !== saved.id)]);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save project.");
      return false;
    }
  };

  const toggleMonitoring = async (project: ProjectSummary) => {
    const nextFrequency = project.scanFrequency === "weekly" ? "manual" : "weekly";
    const apply = (frequency: ProjectSummary["scanFrequency"]) =>
      setProjects((previous) =>
        previous.map((item) => (item.id === project.id ? { ...item, scanFrequency: frequency } : item)),
      );
    apply(nextFrequency);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ scanFrequency: nextFrequency }),
      });
      if (res.status === 402) {
        apply(project.scanFrequency);
        setError("Automated weekly monitoring requires Pro Continuous (18.95 €/month).");
        setCheckoutTier("pro_monthly");
        return;
      }
      if (!res.ok) throw new Error();
    } catch {
      apply(project.scanFrequency);
      setError(`Could not update monitoring for ${project.domain}.`);
    }
  };

  const deleteProject = async (project: ProjectSummary) => {
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE", credentials: "same-origin" });
      if (!res.ok) throw new Error();
      setProjects((previous) => previous.filter((item) => item.id !== project.id));
    } catch {
      setError(`Could not remove ${project.domain}.`);
    }
  };

  const triggerScan = async (url: string) => {
    setError(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ url, forceRescan: true }),
      });
      const data = (await res.json().catch(() => ({}))) as { scanId?: string; error?: string };
      if (!res.ok || !data.scanId) throw new Error(data.error || "Unable to trigger scan.");
      router.push(`/scan/${data.scanId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to trigger scan.");
    }
  };

  const downloadFixPack = async (scanId: string, domain: string) => {
    setError(null);
    const result = await downloadFixPackZip(scanId, domain);
    if (result.ok) {
      void refreshUser();
      return;
    }
    if (result.status === 401) {
      openAuthModal({
        reason: "Your session expired. Verify with a 6-digit code to download this Headless Kit ZIP.",
        onSuccess: () => {
          void downloadFixPack(scanId, domain);
        },
      });
      return;
    }
    if (result.status === 402) {
      setCheckoutTier("audit_pass");
      return;
    }
    setError(result.error);
  };

  const openBillingPortal = async () => {
    setError(null);
    setOpeningPortal(true);
    try {
      const res = await fetch("/api/billing/portal", {
        method: "POST",
        credentials: "same-origin",
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error || "Unable to open Stripe Billing Portal.");
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open billing portal.");
      setOpeningPortal(false);
    }
  };

  const createApiKey = async (name: string): Promise<boolean> => {
    setError(null);
    setRevealedKey(null);
    try {
      const res = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        apiKey?: ApiKeySummary;
        plaintextKey?: string;
        error?: string;
      };
      if (res.status === 402) {
        setError(data.error || "Programmatic API keys require Pro Continuous (18.95 €/month).");
        setCheckoutTier("pro_monthly");
        return false;
      }
      if (!res.ok || !data.apiKey) throw new Error(data.error || "Failed to generate API key.");
      const created = data.apiKey;
      setApiKeys((previous) => [created, ...previous]);
      setRevealedKey(data.plaintextKey ?? null);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create key.");
      return false;
    }
  };

  const revokeApiKey = async (key: ApiKeySummary) => {
    setError(null);
    try {
      const res = await fetch(`/api/api-keys/${key.id}`, { method: "DELETE", credentials: "same-origin" });
      if (!res.ok) throw new Error();
      const revokedAt = new Date().toISOString();
      setApiKeys((previous) => previous.map((item) => (item.id === key.id ? { ...item, revokedAt } : item)));
    } catch {
      setError(`Could not revoke "${key.name}".`);
    }
  };

  const counts: Record<DashboardTab, number> = {
    projects: projects.length,
    history: scans.length,
    "api-keys": apiKeys.filter((key) => !key.revokedAt).length,
  };
  const tabs = TABS.map((tab) => ({
    id: tab.id,
    label: (
      <>
        <span className="sm:hidden">{tab.shortLabel}</span>
        <span className="hidden sm:inline">{tab.label}</span>
        <span className="parsory-tabular font-mono text-[10px] text-[#7D8597]">{counts[tab.id]}</span>
      </>
    ),
  }));
  const panelIds = hairlineTabIds(TAB_ID_BASE, activeTab);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className={EYEBROW_CLASS}>Workspace</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-[#F5F6FA] [overflow-wrap:anywhere] sm:text-[1.75rem]">
            {user.email}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#9BA3B3]">
            <span className="rounded-md border border-white/[0.1] px-1.5 py-0.5 text-xs font-medium capitalize text-[#C9CEDB]">
              {user.plan === "pro" ? "Pro Continuous" : "Free plan"}
            </span>
            <span aria-hidden="true" className="text-[#5F6678]">&middot;</span>
            <span className="font-mono text-xs text-[#C9CEDB]">
              {user.plan === "pro"
                ? "Unlimited kit unlocks"
                : `${user.auditPassCredits ?? 0} kit unlock${(user.auditPassCredits ?? 0) === 1 ? "" : "s"} left`}
            </span>
            {user.cancelAtPeriodEnd && user.subscriptionCurrentPeriodEnd && (
              <>
                <span aria-hidden="true" className="text-[#5F6678]">&middot;</span>
                <span className="text-xs text-[#FFB27A]">
                  Cancels {new Date(user.subscriptionCurrentPeriodEnd).toLocaleDateString("en-GB")}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-[#5F6678]">&middot;</span>
            <span>
              Member since <RelativeTime iso={user.createdAt} />
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {(user.hasStripeCustomer || user.plan === "pro") && (
            <button
              type="button"
              disabled={openingPortal}
              onClick={() => void openBillingPortal()}
              className={cn(GHOST_BUTTON, "h-11 px-4 text-sm")}
            >
              <CreditCard aria-hidden="true" className="h-4 w-4" />
              {openingPortal ? "Opening portal…" : "Manage billing"}
            </button>
          )}
          {user.plan !== "pro" && (
            <button
              type="button"
              onClick={() => setCheckoutTier("pro_monthly")}
              className={cn(PRIMARY_BUTTON, "h-11 px-4 text-sm")}
            >
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              Upgrade
            </button>
          )}
          <Link href="/" className={cn(SECONDARY_BUTTON, "h-11 shrink-0 px-5 text-sm")}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            New scan
          </Link>
        </div>
      </header>

      {checkoutPhase && (
        <CheckoutStatusBanner
          state={checkoutPhase}
          credits={user.auditPassCredits ?? 0}
          onDismiss={() => setCheckoutPhase(null)}
        />
      )}

      <DashboardKpis projects={projects} scans={scans} apiKeys={apiKeys} loaded={loaded} />

      <HairlineTabs
        tabs={tabs}
        value={activeTab}
        onChange={setActiveTab}
        idBase={TAB_ID_BASE}
        ariaLabel="Dashboard sections"
        className="mt-8"
      />

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-[#F43F5E]/30 bg-[#F43F5E]/[0.06] px-4 py-3 text-xs text-[#FB7185]"
        >
          <span className="flex min-w-0 items-start gap-2">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="-my-2 -mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#FB7185] outline-none hover:bg-[#F43F5E]/10 focus-visible:ring-2 focus-visible:ring-[#F43F5E]/60"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}

      <div role="tabpanel" id={panelIds.panel} aria-labelledby={panelIds.tab} className="mt-5 outline-none">
        {activeTab === "projects" && (
          <div className="flex flex-col gap-4">
            <DomainQuota
              used={projects.length}
              limit={isPro ? PRO_MAX_MONITORED_DOMAINS : FREE_MAX_MONITORED_DOMAINS}
              isPro={isPro}
              loaded={loaded}
            />
            <ProjectsTab
              projects={projects}
              loaded={loaded}
              publicOrigin={publicOrigin}
              onAdd={addProject}
              onToggleMonitoring={toggleMonitoring}
              onDelete={deleteProject}
              onRescan={triggerScan}
              onDownloadFixPack={downloadFixPack}
            />
            <HostedSurfacesSection
              projects={projects}
              loaded={loaded}
              isPro={isPro}
              origin={publicOrigin}
              onUpgrade={() => setCheckoutTier("pro_monthly")}
            />
          </div>
        )}
        {activeTab === "history" && <HistoryTab scans={scans} loaded={loaded} onDownloadFixPack={downloadFixPack} />}
        {activeTab === "api-keys" &&
          (isPro ? (
            <>
              <ApiKeysTab
                apiKeys={apiKeys}
                loaded={loaded}
                apiOrigin={publicOrigin}
                revealedKey={revealedKey}
                onDismissRevealed={() => setRevealedKey(null)}
                onCreate={createApiKey}
                onRevoke={revokeApiKey}
              />
              <RemoteMcpCard origin={publicOrigin} isPro />
            </>
          ) : (
            <>
              <section className="rounded-2xl border border-[#6A5CFF]/30 bg-[#101018] p-6 sm:p-8">
                <p className={EYEBROW_CLASS}>Pro Continuous &middot; CI/CD &amp; Automation</p>
                <h2 className="mt-2 font-display text-xl font-semibold tracking-[-0.02em] text-[#F5F6FA]">
                  Programmatic API Keys &amp; Automated Gates
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9BA3B3]">
                  Generate scoped <code className="font-mono text-xs text-[#E6E9F5]">prs_live_...</code> Bearer tokens
                  to run deterministic agent-readability scans in GitHub Actions and CI pipelines, connect the Pro Remote
                  MCP server (<code className="font-mono text-xs text-[#E6E9F5]">POST /api/mcp</code>) and host live MCP
                  surfaces for up to {PRO_MAX_MONITORED_DOMAINS} domains.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCheckoutTier("pro_monthly")}
                    className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}
                  >
                    <Sparkles aria-hidden="true" className="h-4 w-4" />
                    Upgrade to Pro Continuous &middot; 18.95 €/mo
                  </button>
                  <Link href="/api-docs" className={cn(GHOST_BUTTON, "h-11 px-4 text-sm")}>
                    Read API Docs
                  </Link>
                </div>
                <p className="mt-3 text-xs text-[#7D8597]">
                  Final price pursuant to § 19 UStG (0% VAT) &middot; Cancel anytime via Billing Portal or /kuendigen.
                </p>
              </section>
              <RemoteMcpCard origin={publicOrigin} isPro={false} />
            </>
          ))}
      </div>

      <PreCheckoutModal
        tier={checkoutTier}
        onClose={() => setCheckoutTier(null)}
        returnPath="/dashboard"
      />
    </div>
  );
}
