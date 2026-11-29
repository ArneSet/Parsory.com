"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  Clock,
  Copy,
  Download,
  FolderKanban,
  KeyRound,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
} from "lucide-react";
import { useAuthModal } from "@/hooks/useAuthModal";
import { cn } from "@/lib/utils/cn";
import { formatDuration, formatRelativeTime } from "@/lib/utils/url";
import type { ApiKeySummary, ProjectSummary, ScanResult } from "@/types/scan";

type DashboardTab = "projects" | "history" | "api-keys";

export function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading, openAuthModal } = useAuthModal();

  const tabParam = searchParams.get("tab");
  const activeTab: DashboardTab =
    tabParam === "history"
      ? "history"
      : tabParam === "api-keys"
        ? "api-keys"
        : "projects";

  const setActiveTab = (tab: DashboardTab) => {
    router.replace(`/dashboard?tab=${tab}`, { scroll: false });
  };

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeySummary[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New project form
  const [newProjectUrl, setNewProjectUrl] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);

  // New API key form
  const [newKeyName, setNewKeyName] = useState("");
  const [creatingKey, setCreatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    setError(null);
    try {
      const [projRes, scanRes, keysRes] = await Promise.all([
        fetch("/api/projects", { credentials: "same-origin" }),
        fetch("/api/scan?limit=40", { credentials: "same-origin" }),
        fetch("/api/api-keys", { credentials: "same-origin" }),
      ]);

      if (projRes.ok) {
        const d = (await projRes.json()) as { projects: ProjectSummary[] };
        setProjects(d.projects ?? []);
      }
      if (scanRes.ok) {
        const d = (await scanRes.json()) as { scans: ScanResult[] };
        setScans(d.scans ?? []);
      }
      if (keysRes.ok) {
        const d = (await keysRes.json()) as { apiKeys: ApiKeySummary[] };
        setApiKeys(d.apiKeys ?? []);
      }
    } catch {
      setError("Failed to refresh dashboard data.");
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void Promise.all([
      fetch("/api/projects", { credentials: "same-origin" }),
      fetch("/api/scan?limit=40", { credentials: "same-origin" }),
      fetch("/api/api-keys", { credentials: "same-origin" }),
    ])
      .then(async ([projRes, scanRes, keysRes]) => {
        if (!active) return;
        if (projRes.ok) {
          const d = (await projRes.json()) as { projects: ProjectSummary[] };
          if (active) setProjects(d.projects ?? []);
        }
        if (scanRes.ok) {
          const d = (await scanRes.json()) as { scans: ScanResult[] };
          if (active) setScans(d.scans ?? []);
        }
        if (keysRes.ok) {
          const d = (await keysRes.json()) as { apiKeys: ApiKeySummary[] };
          if (active) setApiKeys(d.apiKeys ?? []);
        }
      })
      .catch(() => {
        if (active) setError("Failed to load dashboard data.");
      });

    return () => {
      active = false;
    };
  }, [user]);

  const handleAddProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProjectUrl.trim()) return;
    setCreatingProject(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          url: newProjectUrl.trim(),
          scanFrequency: "weekly",
          alertEmailEnabled: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Unable to add domain.");
      setNewProjectUrl("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save project.");
    } finally {
      setCreatingProject(false);
    }
  };

  const handleToggleFrequency = async (proj: ProjectSummary) => {
    const nextFreq = proj.scanFrequency === "weekly" ? "manual" : "weekly";
    const res = await fetch(`/api/projects/${proj.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ scanFrequency: nextFreq }),
    });
    if (res.ok) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === proj.id ? { ...p, scanFrequency: nextFreq } : p,
        ),
      );
    }
  };

  const handleDeleteProject = async (id: string) => {
    const res = await fetch(`/api/projects/${id}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleTriggerScan = async (url: string) => {
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ url, forceRescan: true }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      scanId?: string;
      error?: string;
    };
    if (res.ok && data.scanId) {
      router.push(`/scan/${data.scanId}`);
    } else {
      setError(data.error || "Unable to trigger scan.");
    }
  };

  const handleCreateApiKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setCreatingKey(true);
    setError(null);
    setRevealedKey(null);
    try {
      const res = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        plaintextKey?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to generate API key.");
      setNewKeyName("");
      setRevealedKey(data.plaintextKey ?? null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create key.");
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    const res = await fetch(`/api/api-keys/${id}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    if (res.ok) {
      await loadAll();
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="h-48 animate-pulse rounded-2xl bg-[#131320]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-2xl border border-[rgba(155,163,179,0.16)] bg-[#131320] p-10">
          <Shield className="mx-auto h-10 w-10 text-[#6A5CFF]" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#E6E9F5]">
            Sign in to your Parsory Workspace
          </h1>
          <p className="mt-2 text-sm text-[#9BA3B3]">
            Access monitored domains, full scan history, re-downloadable
            Fix-Pack ZIP bundles, SVG badges, and API keys via 6-digit email OTP.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#6A5CFF] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5B4DF0]"
          >
            Sign In with 6-Digit Code
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#A855F7]">
            Workspace Dashboard
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#E6E9F5]">
            {user.email}
          </h1>
          <p className="mt-1 text-xs text-[#9BA3B3]">
            Plan:{" "}
            <span className="font-mono uppercase text-[#34D399]">
              {user.plan}
            </span>{" "}
            &bull; {projects.length} monitored domain
            {projects.length === 1 ? "" : "s"} &bull; {scans.length} scan
            {scans.length === 1 ? "" : "s"}
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#6A5CFF] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#5B4DF0]"
        >
          <Plus className="h-4 w-4" />
          <span>New Website Scan</span>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[rgba(155,163,179,0.14)] pb-3">
        {(
          [
            { id: "projects", label: "Projects", icon: FolderKanban, count: projects.length },
            { id: "history", label: "Scan History", icon: Clock, count: scans.length },
            {
              id: "api-keys",
              label: "API Keys",
              icon: KeyRound,
              count: apiKeys.filter((k) => !k.revokedAt).length,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-[#6A5CFF] text-white"
                  : "bg-[#131320] text-[#9BA3B3] hover:text-[#E6E9F5]",
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-mono text-[11px]",
                  active ? "bg-white/20 text-white" : "bg-[#0B0B12] text-[#9BA3B3]",
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-3 text-xs text-[#F43F5E]">
          {error}
        </div>
      )}

      {/* TAB 1: PROJECTS */}
      {activeTab === "projects" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddProject}
            className="flex flex-col gap-3 rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-4 sm:flex-row"
          >
            <input
              type="text"
              value={newProjectUrl}
              onChange={(e) => setNewProjectUrl(e.target.value)}
              placeholder="https://your-product.com"
              className="flex-1 rounded-xl border border-[rgba(155,163,179,0.18)] bg-[#0B0B12] px-4 py-2.5 font-mono text-sm text-[#E6E9F5] placeholder-[#9BA3B3]/60 focus:border-[#6A5CFF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={creatingProject}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6A5CFF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5B4DF0] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>{creatingProject ? "Saving..." : "Monitor Domain"}</span>
            </button>
          </form>

          {loadingData && projects.length === 0 ? (
            <div className="h-32 animate-pulse rounded-2xl bg-[#131320]" />
          ) : projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[rgba(155,163,179,0.2)] bg-[#131320]/50 p-10 text-center text-sm text-[#9BA3B3]">
              No monitored domains yet. Add a domain above or click &ldquo;Monitor
              Weekly&rdquo; on any scan report.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className="flex flex-col justify-between rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link
                          href={`/domain/${encodeURIComponent(proj.domain)}`}
                          className="font-display text-lg font-semibold text-[#E6E9F5] hover:text-[#A855F7]"
                        >
                          {proj.domain}
                        </Link>
                        <p className="font-mono text-xs text-[#9BA3B3]">
                          {proj.rootUrl}
                        </p>
                      </div>
                      <span className="rounded-lg border border-[#34D399]/35 bg-[#34D399]/10 px-2.5 py-1 font-mono text-sm font-bold text-[#34D399]">
                        {proj.lastScore !== null ? `${proj.lastScore}/100` : "—"}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/badge/${encodeURIComponent(proj.domain)}`}
                        alt={`Badge for ${proj.domain}`}
                        className="h-6 w-auto"
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(155,163,179,0.12)] pt-4">
                    <button
                      type="button"
                      onClick={() => void handleToggleFrequency(proj)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1 font-mono text-xs",
                        proj.scanFrequency === "weekly"
                          ? "border-[#6A5CFF]/45 bg-[#6A5CFF]/15 text-[#E6E9F5]"
                          : "border-[rgba(155,163,179,0.2)] bg-[#0B0B12] text-[#9BA3B3]",
                      )}
                    >
                      Cadence: {proj.scanFrequency}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleTriggerScan(proj.rootUrl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[rgba(155,163,179,0.2)] bg-[#0B0B12] px-3 py-1.5 text-xs font-medium text-[#E6E9F5] hover:border-[#6A5CFF]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Scan Now</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProject(proj.id)}
                        title="Remove project"
                        className="inline-flex items-center justify-center rounded-lg border border-[rgba(155,163,179,0.16)] bg-[#0B0B12] p-1.5 text-[#9BA3B3] hover:border-[#F43F5E]/50 hover:text-[#F43F5E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HISTORY */}
      {activeTab === "history" && (
        <div className="overflow-hidden rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320]">
          {scans.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#9BA3B3]">
              No scans recorded yet. Run your first scan from the{" "}
              <Link href="/" className="text-[#6A5CFF] underline">
                Scanner
              </Link>
              .
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[rgba(155,163,179,0.14)] bg-[#0B0B12] font-mono text-xs uppercase text-[#9BA3B3]">
                  <tr>
                    <th className="px-4 py-3">Domain / URL</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Agent Score</th>
                    <th className="px-4 py-3">Metadata</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">When</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(155,163,179,0.1)]">
                  {scans.map((s) => (
                    <tr key={s.id} className="hover:bg-[#1A1A2E]/60">
                      <td className="px-4 py-3">
                        <Link
                          href={`/scan/${s.id}`}
                          className="font-medium text-[#E6E9F5] hover:text-[#A855F7]"
                        >
                          {s.normalizedDomain}
                        </Link>
                        <div className="max-w-xs truncate font-mono text-[11px] text-[#9BA3B3]">
                          {s.targetUrl}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs capitalize">
                        <span
                          className={cn(
                            "rounded px-2 py-0.5",
                            s.status === "completed" &&
                              "bg-[#34D399]/15 text-[#34D399]",
                            s.status === "failed" &&
                              "bg-[#F43F5E]/15 text-[#F43F5E]",
                            s.status !== "completed" &&
                              s.status !== "failed" &&
                              "bg-[#6A5CFF]/15 text-[#A855F7]",
                          )}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#E6E9F5]">
                        {s.agentReadabilityScore !== null
                          ? `${s.agentReadabilityScore}/100`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#9BA3B3]">
                        {s.metadataIntegrityScore !== null
                          ? `${s.metadataIntegrityScore}/100`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#9BA3B3]">
                        {formatDuration(s.durationMs)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#9BA3B3]">
                        {formatRelativeTime(s.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/scan/${s.id}`}
                            className="rounded-lg border border-[rgba(155,163,179,0.2)] bg-[#0B0B12] px-2.5 py-1 text-xs font-medium text-[#E6E9F5] hover:border-[#6A5CFF]"
                          >
                            View
                          </Link>
                          {s.status === "completed" && (
                            <a
                              href={`/api/scan/${s.id}/fix-pack`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#34D399]/40 bg-[#34D399]/10 px-2.5 py-1 text-xs font-medium text-[#34D399] hover:bg-[#34D399]/20"
                            >
                              <Download className="h-3 w-3" />
                              <span>ZIP</span>
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: API KEYS */}
      {activeTab === "api-keys" && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateApiKey}
            className="flex flex-col gap-3 rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-4 sm:flex-row"
          >
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="e.g. CI Pipeline / Production Monitor"
              className="flex-1 rounded-xl border border-[rgba(155,163,179,0.18)] bg-[#0B0B12] px-4 py-2.5 text-sm text-[#E6E9F5] placeholder-[#9BA3B3]/60 focus:border-[#6A5CFF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={creatingKey}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6A5CFF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5B4DF0] disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              <span>{creatingKey ? "Generating..." : "Create API Key"}</span>
            </button>
          </form>

          {revealedKey && (
            <div className="rounded-2xl border border-[#34D399]/45 bg-[#34D399]/10 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                Copy your new API key now &mdash; it will never be shown again
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0B0B12] px-4 py-3 font-mono text-xs text-[#E6E9F5]">
                <code className="break-all">{revealedKey}</code>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(revealedKey);
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 1800);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#34D399]/40 px-3 py-1 text-xs font-medium text-[#34D399]"
                >
                  {copiedKey ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320]">
            {apiKeys.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#9BA3B3]">
                No API keys created yet. Use Bearer tokens with{" "}
                <code className="text-[#E6E9F5]">POST /api/v1/scan</code>.
              </div>
            ) : (
              <div className="divide-y divide-[rgba(155,163,179,0.1)]">
                {apiKeys.map((k) => (
                  <div
                    key={k.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#E6E9F5]">{k.name}</span>
                        {k.revokedAt ? (
                          <span className="rounded bg-[#F43F5E]/15 px-2 py-0.5 font-mono text-[10px] text-[#F43F5E]">
                            REVOKED
                          </span>
                        ) : (
                          <span className="rounded bg-[#34D399]/15 px-2 py-0.5 font-mono text-[10px] text-[#34D399]">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-[#9BA3B3]">
                        {k.keyPrefix}&hellip; &bull; Created{" "}
                        {formatRelativeTime(k.createdAt)}
                        {k.lastUsedAt
                          ? ` • Last used ${formatRelativeTime(k.lastUsedAt)}`
                          : " • Never used"}
                      </p>
                    </div>

                    {!k.revokedAt && (
                      <button
                        type="button"
                        onClick={() => void handleRevokeKey(k.id)}
                        className="rounded-lg border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-3 py-1.5 text-xs font-medium text-[#F43F5E] hover:bg-[#F43F5E]/20"
                      >
                        Revoke Key
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
