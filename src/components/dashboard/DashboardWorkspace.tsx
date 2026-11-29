"use client";

import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, FolderKanban, History, KeyRound, Plus, X } from "lucide-react";
import { nextTabIndex } from "@/components/a11y/roving-tabs";
import { downloadFixPackZip } from "@/components/results/fix-pack";
import { PRIMARY_BUTTON, PRIMARY_BUTTON_SHINE } from "@/components/ui/buttons";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";
import type { ApiKeySummary, ProjectSummary, ScanResult, UserProfile } from "@/types/scan";
import { ApiKeysTab } from "./ApiKeysTab";
import { DashboardKpis } from "./DashboardKpis";
import { HistoryTab } from "./HistoryTab";
import { ProjectsTab } from "./ProjectsTab";

type DashboardTab = "projects" | "history" | "api-keys";

const TABS = [
  { id: "projects", label: "Projects", shortLabel: "Projects", Icon: FolderKanban },
  { id: "history", label: "Scan History", shortLabel: "History", Icon: History },
  { id: "api-keys", label: "API Keys", shortLabel: "API Keys", Icon: KeyRound },
] as const satisfies ReadonlyArray<{ id: DashboardTab; label: string; shortLabel: string; Icon: typeof History }>;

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

function tabPanelId(tab: DashboardTab) {
  return `dashboard-panel-${tab}`;
}

function tabButtonId(tab: DashboardTab) {
  return `dashboard-tab-${tab}`;
}

/** Signed-in workspace: KPI row, URL-synced tabs and all dashboard API wiring. */
export function DashboardWorkspace({ user }: { user: UserProfile }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openAuthModal } = useAuthModal();

  const tabParam = searchParams.get("tab");
  const activeTab: DashboardTab = tabParam === "history" ? "history" : tabParam === "api-keys" ? "api-keys" : "projects";
  const activeIndex = TABS.findIndex((tab) => tab.id === activeTab);

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeySummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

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

  const setActiveTab = (tab: DashboardTab) => {
    router.replace(`/dashboard?tab=${tab}`, { scroll: false });
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTabIndex(event.key, activeIndex, TABS.length);
    const target = next === null ? undefined : TABS[next];
    if (!target) return;
    event.preventDefault();
    setActiveTab(target.id);
    document.getElementById(tabButtonId(target.id))?.focus();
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
      const data = (await res.json().catch(() => ({}))) as { project?: ProjectSummary; error?: string };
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
    if (result.ok) return;
    if (result.status === 401) {
      openAuthModal({
        reason: "Your session expired. Verify with a 6-digit code to download this Fix-Pack ZIP.",
        onSuccess: () => {
          void downloadFixPack(scanId, domain);
        },
      });
      return;
    }
    setError(result.error);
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

  return (
    <div className="relative isolate mx-auto w-full max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] [mask-image:linear-gradient(to_bottom,#000_15%,transparent)]"
      >
        <div className="parsory-atmosphere absolute inset-0 opacity-50" />
        <div className="parsory-mesh-grid absolute inset-0 opacity-40" />
      </div>

      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className={cn(EYEBROW_CLASS, "text-[#C4A1FF]")}>Workspace dashboard</p>
          <h1 className="mt-2 break-all font-display text-2xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-3xl">
            {user.email}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[#9BA3B3]">
            <span className="rounded-full border border-[#34D399]/35 bg-[#34D399]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#34D399]">
              {user.plan} plan
            </span>
            <span aria-hidden="true" className="text-[#9BA3B3]/40">&bull;</span>
            <span>
              Member since <RelativeTime iso={user.createdAt} />
            </span>
          </p>
        </div>
        <Link href="/" className={cn(PRIMARY_BUTTON, "h-11 shrink-0 self-start px-5 text-sm sm:self-auto")}>
          <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
          <Plus aria-hidden="true" className="relative h-4 w-4" />
          <span className="relative">New Website Scan</span>
        </Link>
      </header>

      <DashboardKpis projects={projects} scans={scans} apiKeys={apiKeys} loaded={loaded} />

      <div
        role="tablist"
        aria-label="Dashboard sections"
        onKeyDown={onTabKeyDown}
        className="mt-6 grid grid-cols-3 gap-1 rounded-2xl border border-white/[0.07] bg-[#0B0B12]/70 p-1 backdrop-blur-md sm:inline-grid sm:w-auto"
      >
        {TABS.map(({ id, label, shortLabel, Icon }) => {
          const selected = id === activeTab;
          return (
            <button
              key={id}
              id={tabButtonId(id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={selected ? tabPanelId(id) : undefined}
              aria-label={`${label} (${counts[id]})`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(id)}
              className={cn(
                "flex min-w-0 items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs font-semibold outline-none transition-[background-color,color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 sm:px-4 sm:text-sm",
                selected
                  ? "bg-[#6A5CFF] text-white shadow-[0_0_22px_-6px_rgba(106,92,255,0.95),inset_0_1px_0_rgba(255,255,255,0.22)]"
                  : "text-[#9BA3B3] hover:bg-white/[0.04] hover:text-[#E6E9F5]",
              )}
            >
              <Icon aria-hidden="true" className="hidden h-4 w-4 shrink-0 min-[420px]:block" />
              <span className="truncate sm:hidden">{shortLabel}</span>
              <span className="hidden truncate sm:inline">{label}</span>
              <span
                className={cn(
                  "parsory-tabular rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                  selected ? "bg-white/20 text-white" : "bg-white/[0.06] text-[#9BA3B3]",
                )}
              >
                {counts[id]}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-[#F43F5E]/35 bg-[#F43F5E]/[0.08] px-4 py-3 text-xs text-[#FB7185]"
        >
          <span className="flex min-w-0 items-start gap-2">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="shrink-0 rounded-md p-0.5 text-[#FB7185] outline-none hover:bg-[#F43F5E]/15 focus-visible:ring-2 focus-visible:ring-[#F43F5E]/60"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}

      <div
        role="tabpanel"
        id={tabPanelId(activeTab)}
        aria-labelledby={tabButtonId(activeTab)}
        className="mt-5 outline-none"
      >
        {activeTab === "projects" && (
          <ProjectsTab
            projects={projects}
            loaded={loaded}
            onAdd={addProject}
            onToggleMonitoring={toggleMonitoring}
            onDelete={deleteProject}
            onRescan={triggerScan}
            onDownloadFixPack={downloadFixPack}
          />
        )}
        {activeTab === "history" && <HistoryTab scans={scans} loaded={loaded} onDownloadFixPack={downloadFixPack} />}
        {activeTab === "api-keys" && (
          <ApiKeysTab
            apiKeys={apiKeys}
            loaded={loaded}
            revealedKey={revealedKey}
            onDismissRevealed={() => setRevealedKey(null)}
            onCreate={createApiKey}
            onRevoke={revokeApiKey}
          />
        )}
      </div>
    </div>
  );
}
