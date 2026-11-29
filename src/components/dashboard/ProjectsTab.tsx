"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Download, FolderKanban, Globe, Plus, RefreshCw, Trash2 } from "lucide-react";
import { ScorePill } from "@/components/score/ScorePill";
import { DANGER_BUTTON, GHOST_BUTTON, INPUT_FIELD, PRIMARY_BUTTON, PRIMARY_BUTTON_SHINE, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { PANEL_CLASS } from "@/components/ui/panel";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { cn } from "@/lib/utils/cn";
import type { ProjectSummary } from "@/types/scan";

interface ProjectsTabProps {
  projects: ProjectSummary[];
  loaded: boolean;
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
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border outline-none transition-[background-color,border-color,box-shadow] duration-300 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 disabled:opacity-60",
        checked
          ? "border-[#6A5CFF]/70 bg-[#6A5CFF] shadow-[0_0_18px_-4px_rgba(106,92,255,0.95)]"
          : "border-white/15 bg-white/[0.06]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0.5 h-[18px] w-[18px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-transform duration-300 motion-reduce:transition-none",
          checked ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}

function ProjectCard({
  project,
  onToggleMonitoring,
  onDelete,
  onRescan,
  onDownloadFixPack,
}: { project: ProjectSummary } & Pick<ProjectsTabProps, "onToggleMonitoring" | "onDelete" | "onRescan" | "onDownloadFixPack">) {
  const [busy, setBusy] = useState<"toggle" | "rescan" | "download" | "delete" | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const weekly = project.scanFrequency === "weekly";
  const domainSlug = encodeURIComponent(project.domain);
  const reportHref = project.lastScanId ? `/scan/${project.lastScanId}` : `/domain/${domainSlug}`;

  const run = async (kind: NonNullable<typeof busy>, action: () => Promise<void>) => {
    setBusy(kind);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className={cn(PANEL_CLASS, "flex flex-col p-5")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#6A5CFF]/30 bg-[#6A5CFF]/10 text-[#A9A1FF]"
          >
            <Globe className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="min-w-0">
              <Link
                href={`/domain/${domainSlug}`}
                className="group inline-flex max-w-full items-center gap-1 font-display text-base font-semibold text-[#E6E9F5] outline-none hover:text-[#C4A1FF] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#A855F7]/70"
              >
                <span className="truncate">{project.domain}</span>
                <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#9BA3B3] group-hover:text-[#C4A1FF]" />
              </Link>
            </h3>
            <p className="truncate font-mono text-[11px] text-[#9BA3B3]">{project.rootUrl}</p>
          </div>
        </div>
        <ScorePill score={project.lastScore} />
      </div>

      <div className="relative mt-4 flex min-h-14 items-center justify-center overflow-hidden rounded-xl border border-white/[0.06] bg-[#07070C] px-3 py-3">
        <div aria-hidden="true" className="parsory-mesh-grid absolute inset-0 opacity-70" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/badge/${domainSlug}`}
          alt={`Live Parsory badge for ${project.domain}`}
          height={24}
          loading="lazy"
          className="relative h-6 w-auto max-w-full"
        />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[#E6E9F5]">Weekly monitoring</p>
          <p className="truncate font-mono text-[10px] text-[#9BA3B3]">
            {weekly ? "Rescanned every week" : "Manual scans only"} &middot; added <RelativeTime iso={project.createdAt} />
          </p>
        </div>
        <MonitorSwitch
          checked={weekly}
          disabled={busy === "toggle"}
          label={`Weekly monitoring for ${project.domain}`}
          onChange={() => void run("toggle", () => onToggleMonitoring(project))}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
        {confirmingDelete ? (
          <>
            <p className="mr-auto text-xs text-[#FB7185]">Remove {project.domain} from monitoring?</p>
            <button
              type="button"
              disabled={busy === "delete"}
              onClick={() => void run("delete", () => onDelete(project))}
              className={cn(DANGER_BUTTON, "h-8 px-3 text-xs")}
            >
              {busy === "delete" ? "Removing…" : "Remove"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className={cn(GHOST_BUTTON, "h-8 px-3 text-xs")}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={busy === "rescan"}
              onClick={() => void run("rescan", () => onRescan(project.rootUrl))}
              className={cn(SECONDARY_BUTTON, "h-8 px-3 text-xs")}
            >
              <RefreshCw aria-hidden="true" className={cn("h-3.5 w-3.5", busy === "rescan" && "animate-spin motion-reduce:animate-none")} />
              Rescan
            </button>
            <button
              type="button"
              disabled={!project.lastScanId || busy === "download"}
              title={project.lastScanId ? undefined : "Run a scan first"}
              onClick={() => {
                const scanId = project.lastScanId;
                if (scanId) void run("download", () => onDownloadFixPack(scanId, project.domain));
              }}
              className={cn(SECONDARY_BUTTON, "h-8 px-3 text-xs")}
            >
              <Download aria-hidden="true" className="h-3.5 w-3.5 text-[#A9A1FF]" />
              {busy === "download" ? "Building…" : "Fix-Pack ZIP"}
            </button>
            <Link href={reportHref} className={cn(GHOST_BUTTON, "h-8 px-3 text-xs")}>
              Report
            </Link>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label={`Remove ${project.domain}`}
              title="Remove from monitoring"
              className={cn(GHOST_BUTTON, "ml-auto h-8 w-8 hover:border-[#F43F5E]/40 hover:text-[#FB7185]")}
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
            <Globe aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BA3B3]" />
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
            <span aria-hidden="true" className={PRIMARY_BUTTON_SHINE} />
            <Plus aria-hidden="true" className="relative h-4 w-4" />
            <span className="relative">{adding ? "Saving…" : "Monitor Domain"}</span>
          </button>
        </div>
        <p className="mt-2 px-1 text-[11px] text-[#9BA3B3]">
          Adds the domain on a weekly cadence and attaches its latest completed scan.
        </p>
      </form>

      {!loaded ? (
        <ul aria-hidden="true" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 2 }, (_, index) => (
            <li key={index} className="h-[17rem] animate-pulse rounded-3xl bg-[#131320] motion-reduce:animate-none" />
          ))}
        </ul>
      ) : projects.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/[0.12] bg-white/[0.015] px-6 py-12 text-center">
          <span
            aria-hidden="true"
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-[#A9A1FF]"
          >
            <FolderKanban className="h-5 w-5" />
          </span>
          <p className="mt-4 font-display text-base font-semibold text-[#E6E9F5]">No monitored domains yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#9BA3B3]">
            Add a domain above, or press &ldquo;Monitor Weekly&rdquo; on any scan report.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onToggleMonitoring={onToggleMonitoring}
              onDelete={onDelete}
              onRescan={onRescan}
              onDownloadFixPack={onDownloadFixPack}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
