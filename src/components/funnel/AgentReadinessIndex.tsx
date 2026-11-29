import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils/url";

/** Shape of the public-scan rows selected on the home page. */
export interface PublicIndexEntry {
  id: string;
  normalizedDomain: string;
  agentReadabilityScore: number | null;
  metadataIntegrityScore: number | null;
  nodeCount: number | null;
  completedAt: Date | null;
}

const SCORE_TIERS = [
  { min: 85, label: "Agent-Ready", ink: "#34D399", accent: "#34D399" },
  { min: 65, label: "Partially Ready", ink: "#A9A1FF", accent: "#6A5CFF" },
  { min: 45, label: "Needs Signals", ink: "#FF8A3D", accent: "#FF8A3D" },
  { min: 0, label: "Agent-Blind", ink: "#F43F5E", accent: "#F43F5E" },
] as const;

type ScoreTier = (typeof SCORE_TIERS)[number];

function tierFor(score: number): ScoreTier {
  return SCORE_TIERS.find((tier) => score >= tier.min) ?? SCORE_TIERS[3];
}

/** Latest report per domain, ranked by score (most recent wins ties). */
function rankEntries(entries: PublicIndexEntry[]): PublicIndexEntry[] {
  const seen = new Set<string>();
  const latest = entries.filter((entry) => {
    if (seen.has(entry.normalizedDomain)) return false;
    seen.add(entry.normalizedDomain);
    return true;
  });
  return latest
    .map((entry, recency) => ({ entry, recency }))
    .sort(
      (a, b) =>
        (b.entry.agentReadabilityScore ?? 0) - (a.entry.agentReadabilityScore ?? 0) ||
        a.recency - b.recency,
    )
    .map(({ entry }) => entry);
}

export function AgentReadinessIndex({ scans }: { scans: PublicIndexEntry[] }) {
  const ranked = rankEntries(scans);

  return (
    <section
      aria-labelledby="public-index-heading"
      className="relative overflow-x-clip border-t border-white/[0.05]"
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.24em] text-[#34D399]">
              <span aria-hidden="true" className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34D399] opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#34D399]" />
              </span>
              Agent-Readiness Live Public Index
            </p>
            <h2
              id="public-index-heading"
              className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#E6E9F5] sm:text-[2.6rem] sm:leading-[1.08]"
            >
              Recently Analyzed Domains
            </h2>
          </div>
          <ul aria-label="Score tiers" className="flex flex-wrap gap-2">
            {SCORE_TIERS.map((tier) => (
              <li
                key={tier.label}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 font-mono text-[10px] text-[#9BA3B3]"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tier.accent }} />
                {tier.min > 0 ? `≥${tier.min}` : `<${SCORE_TIERS[2].min}`} {tier.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="parsory-glass mt-10 rounded-3xl p-2 sm:p-3">
          <div
            aria-hidden="true"
            className="hidden grid-cols-[3.5rem_minmax(0,1fr)_auto_7.5rem] gap-4 px-4 pb-2 pt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9BA3B3]/70 md:grid"
          >
            <span>Rank</span>
            <span>Domain</span>
            <span>Telemetry</span>
            <span className="text-right">Score</span>
          </div>
          <ol className="flex flex-col gap-1.5">
            {ranked.map((item, index) => {
              const score = item.agentReadabilityScore ?? 0;
              const tier = tierFor(score);
              const scannedAt = item.completedAt?.toISOString() ?? null;
              return (
                <li key={item.id}>
                  <Link
                    href={`/domain/${encodeURIComponent(item.normalizedDomain)}`}
                    style={{ "--tier": tier.accent } as CSSProperties}
                    className="group relative grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 overflow-hidden rounded-2xl border border-white/[0.05] bg-white/[0.015] px-4 py-3.5 outline-none transition-[border-color,background-color,box-shadow] duration-300 hover:border-(--tier)/45 hover:bg-white/[0.04] hover:shadow-[0_0_32px_-14px_var(--tier)] focus-visible:ring-2 focus-visible:ring-[#A855F7]/70 md:grid-cols-[3.5rem_minmax(0,1fr)_auto_7.5rem] md:gap-x-4"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-3 left-0 w-0.5 rounded-full bg-(--tier) opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    />
                    <span className="parsory-tabular font-mono text-xs text-[#9BA3B3]/80">
                      #{String(index + 1).padStart(2, "0")}
                    </span>

                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-mono text-sm font-semibold text-[#E6E9F5]">
                          {item.normalizedDomain}
                        </span>
                        <ArrowUpRight
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 text-[#9BA3B3] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#E6E9F5]"
                        />
                      </span>
                      <span className="parsory-tabular mt-0.5 block font-mono text-[11px] text-[#9BA3B3] md:hidden">
                        Metadata {item.metadataIntegrityScore ?? 0}/100 &middot;{" "}
                        {(item.nodeCount ?? 0).toLocaleString("en-US")} nodes
                      </span>
                    </span>

                    <span className="parsory-tabular hidden items-center gap-3 font-mono text-[11px] text-[#9BA3B3] md:flex">
                      <span>Metadata {item.metadataIntegrityScore ?? 0}/100</span>
                      <span aria-hidden="true" className="text-[#9BA3B3]/40">&middot;</span>
                      <span>{(item.nodeCount ?? 0).toLocaleString("en-US")} nodes</span>
                      <span aria-hidden="true" className="text-[#9BA3B3]/40">&middot;</span>
                      <time dateTime={scannedAt ?? undefined}>{formatRelativeTime(scannedAt)}</time>
                    </span>

                    <span className="flex flex-col items-end gap-1.5">
                      <span
                        className="parsory-tabular inline-flex items-baseline gap-0.5 rounded-lg border px-2.5 py-1 font-mono"
                        style={{
                          color: tier.ink,
                          borderColor: `${tier.accent}59`,
                          backgroundColor: `${tier.accent}14`,
                        }}
                      >
                        <span className="text-sm font-bold">{score}</span>
                        <span className="text-[10px] opacity-70">/100</span>
                      </span>
                      <span className="hidden font-mono text-[9px] uppercase tracking-[0.16em] sm:block" style={{ color: tier.ink }}>
                        {tier.label}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>

        <p className="mt-4 text-center font-mono text-[11px] text-[#9BA3B3]/80">
          Public reports only &middot; deterministic scores &middot; every row links to its full report
        </p>
      </div>
    </section>
  );
}
