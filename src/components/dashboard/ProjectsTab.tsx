"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Download, FolderKanban, Globe, Plus, RefreshCw, Trash2 } from "lucide-react";
import { clampScore, getScoreTier } from "@/components/score/score-tier";
import { TierPill } from "@/components/score/TierPill";
import { CopyButton } from "@/components/ui/CopyButton";
import { DANGER_BUTTON, GHOST_BUTTON, INPUT_FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { PANEL_CLASS } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { cn } from "@/lib/utils/cn";
import type { ProjectSummary } from "@/types/scan";

/** 44px on touch widths, compact 32px rows from `sm`. */
const ROW_ACTION = "h-11 px-3 text-xs sm:h-8";

interface ProjectsTabProps {
  projects: ProjectSummary[];
  loaded: boolean;
  /** Public origin for badge snippets (server-resolved). */
  publicOrigin: string;
  onAdd: (url: string) => Promise<boolean>;
  onToggleMonitoring: (project: ProjectSummary) => Promise<void>;
  onDelete: (project: ProjectSummary) => Promise<void>;
  onRescan: (url: string) => Promise<void>;
  onDownloadFixPack: (scanId: string, domain: string) => Promise<void>;
}

function MonitorSwitch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      // 44px hit area around a 20px track.
      className="group relative inline-flex h-11 w-12 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 disabled:opacity-60"
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-5 w-9 items-center rounded-full border transition-colors duration-200",
          checked ? "border-[#F3F4F8] bg-[#F3F4F8]" : "border-white/[0.16] bg-white/[0.06]",
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 h-3.5 w-3.5 rounded-full transition-transform duration-200 motion-reduce:transition-none",
            checked ? "translate-x-4 bg-[#09090F]" : "translate-x-0 bg-[#9BA3B3]",
          )}
        />
      </span>
    </button>
  );
}

function ProjectRow({
  project,
  publicOrigin,
  onToggleMonitoring,
  onDelete,
  onRescan,
  onDownloadFixPack,
}: { project: ProjectSummary; publicOrigin: string } & Pick<
  ProjectsTabProps,
  "onToggleMonitoring" | "onDelete" | "onRescan" | "onDownloadFixPack"
>) {
  const [busy, setBusy] = useState<"toggle" | "rescan" | "download" | "delete" | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const weekly = project.scanFrequency === "weekly";
  const domainSlug = encodeURIComponent(project.domain);
  const reportHref = project.lastScanId ? `/scan/${project.lastScanId}` : `/domain/${domainSlug}`;
  const base = publicOrigin.replace(/\/+$/, "");
  const badgeMarkdown = `[![Parsory Agent-Readiness](${base}/api/badge/${domainSlug})](${base}/domain/${domainSlug})`;
  const tier = project.lastScore === null ? null : getScoreTier(clampScore(project.lastScore));

  const run = async (kind: NonNullable<typeof busy>, action: () => Promise<void>) => {
    setBusy(kind);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="grid gap-x-6 gap-y-4 px-5 py-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <Globe aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[#7D8597]" />
        <div className="min-w-0">
          <h3 className="min-w-0">
            <Link
              href={`/domain/${domainSlug}`}
              className="group inline-flex max-w-full items-center gap-1 font-mono text-sm font-semibold text-[#F3F4F8] outline-none hover:text-white focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
            >
              <span className="truncate">{project.domain}</span>
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#7D8597] group-hover:text-[#C9CEDB]" />
            </Link>
          </h3>
          <p className="truncate font-mono text-[11px] text-[#7D8597]">{project.rootUrl}</p>
          <p className="mt-1 font-mono text-[10px] text-[#7D8597]">
            Added <RelativeTime iso={project.createdAt} />
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597]">Last score</p>
          <p className="mt-1 flex items-center gap-2">
            <span className="parsory-tabular font-mono text-lg font-semibold text-[#F3F4F8]">
              {project.lastScore === null ? "—" : clampScore(project.lastScore)}
              {project.lastScore !== null && <span className="text-xs font-normal text-[#7D8597]">/100</span>}
            </span>
            {tier && <TierPill tier={tier} />}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <MonitorSwitch
            checked={weekly}
            disabled={busy === "toggle"}
            label={`Weekly monitoring for ${project.domain}`}
            onChange={() => void run("toggle", () => onToggleMonitoring(project))}
          />
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#E6E9F5]">{weekly ? "Weekly" : "Manual"}</p>
            <p className="text-[11px] text-[#7D8597]">{weekly ? "Rescanned every week" : "Scans on demand"}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
        {confirmingDelete ? (
          <>
            <p className="mr-auto text-xs text-[#FB7185] lg:mr-1">Remove {project.domain}?</p>
            <button
              type="button"
              disabled={busy === "delete"}
              onClick={() => void run("delete", () => onDelete(project))}
              className={cn(DANGER_BUTTON, ROW_ACTION)}
            >
              {busy === "delete" ? "Removing…" : "Remove"}
            </button>
            <button type="button" onClick={() => setConfirmingDelete(false)} className={cn(GHOST_BUTTON, ROW_ACTION)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <CopyButton text={badgeMarkdown} label="Copy badge" ariaLabel={`Copy badge Markdown for ${project.domain}`} />
            <button
              type="button"
              disabled={busy === "rescan"}
              onClick={() => void run("rescan", () => onRescan(project.rootUrl))}
              className={cn(SECONDARY_BUTTON, ROW_ACTION)}
            >
              <RefreshCw aria-hidden="true" className={cn("h-3.5 w-3.5", busy === "rescan" && "animate-spin motion-reduce:animate-none")} />
              Rescan
            </button>
            <Link href={reportHref} className={cn(GHOST_BUTTON, ROW_ACTION)}>
              View report
            </Link>
            <button
              type="button"
              disabled={!project.lastScanId || busy === "download"}
              title={project.lastScanId ? "Download the Fix-Pack ZIP" : "Run a scan first"}
              aria-label={`Download Fix-Pack ZIP for ${project.domain}`}
              onClick={() => {
                const scanId = project.lastScanId;
                if (scanId) void run("download", () => onDownloadFixPack(scanId, project.domain));
              }}
              className={cn(GHOST_BUTTON, "h-11 w-11 sm:h-8 sm:w-8")}
            >
              {busy === "download" ? (
                <span aria-hidden="true" className="parsory-spinner h-3.5 w-3.5" />
              ) : (
                <Download aria-hidden="true" className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label={`Remove ${project.domain}`}
              title="Remove from monitoring"
              className={cn(GHOST_BUTTON, "h-11 w-11 hover:border-[#F43F5E]/40 hover:text-[#FB7185] sm:h-8 sm:w-8")}
            >
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export function ProjectsTab({
  projects,
  loaded,
  publicOrigin,
  onAdd,
  onToggleMonitoring,
  onDelete,
  onRescan,
  onDownloadFixPack,
}: ProjectsTabProps) {
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const value = url.trim();
    if (!value) return;
    setAdding(true);
    const ok = await onAdd(value);
    setAdding(false);
    if (ok) setUrl("");
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={(event) => void handleSubmit(event)} className={cn(PANEL_CLASS, "p-3 sm:p-4")}>
        <label htmlFor="quick-add-domain" className="sr-only">
          Domain or URL to monitor
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Globe aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D8597]" />
            <input
              id="quick-add-domain"
              type="text"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="your-product.com"
              className={cn(INPUT_FIELD, "h-11 pl-10 pr-3 font-mono")}
            />
          </div>
          <button type="submit" disabled={adding || !url.trim()} className={cn(PRIMARY_BUTTON, "h-11 px-5 text-sm")}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            {adding ? "Saving…" : "Monitor domain"}
          </button>
        </div>
        <p className="mt-2 px-1 text-[11px] text-[#7D8597]">
          Adds the domain on a weekly cadence and attaches its latest completed scan.
        </p>
      </form>

      {!loaded ? (
        <div aria-hidden="true" className="h-48 rounded-2xl border border-white/[0.06] bg-[#101018]" />
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] px-6 py-12 text-center">
          <FolderKanban aria-hidden="true" className="mx-auto h-5 w-5 text-[#7D8597]" />
          <p className="mt-3 font-display text-base font-semibold text-[#E6E9F5]">No monitored domains yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#9BA3B3]">
            Add a domain above, or press &ldquo;Monitor weekly&rdquo; on any scan report.
          </p>
        </div>
      ) : (
        <section aria-label="Monitored domains" className={cn(PANEL_CLASS, "overflow-hidden")}>
          <ul className="divide-y divide-white/[0.05]">
            {projects.map((project) => (
              <ProjectRow
                key={project.id}
                project={project}
                publicOrigin={publicOrigin}
                onToggleMonitoring={onToggleMonitoring}
                onDelete={onDelete}
                onRescan={onRescan}
                onDownloadFixPack={onDownloadFixPack}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
