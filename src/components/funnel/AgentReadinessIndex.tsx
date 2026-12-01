import Link from "next/link";
import { Check, X } from "lucide-react";
import { BrandIcon } from "@/components/brand/BrandIcon";
import { clampScore, getScoreTier, SCORE_TIERS } from "@/components/score/score-tier";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { rankPublicIndex, type PublicIndexEntry } from "./public-index";

export type { PublicIndexEntry } from "./public-index";

function formatSsr(ratio: number | null): { text: string; failing: boolean } | null {
  if (ratio === null) return null;
  return { text: `${Math.round(ratio * 100)}%`, failing: ratio < 0.5 };
}

function Dash() {
  return <span className="text-[#5F6678]">&mdash;</span>;
}

/** Signal Mint only for a passing check; failures read as danger. */
function LlmsCell({ present }: { present: boolean | null }) {
  if (present === null) return <Dash />;
  return present ? (
    <span className="inline-flex items-center gap-1 text-[#34D399]">
      <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.5} />
      <span className="sr-only">present</span>
      200
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[#FB7185]">
      <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.5} />
      <span className="sr-only">missing</span>
      404
    </span>
  );
}

function CrawlerCell({ crawlers }: { crawlers: PublicIndexEntry["crawlers"] }) {
  if (!crawlers) return <Dash />;
  const blocked = crawlers.allowed < crawlers.total;
  return (
    <span className={blocked ? "text-[#FFB27A]" : "text-[#C9CEDB]"}>
      {crawlers.allowed}/{crawlers.total}
      <span className="ml-1.5 text-[#7D8597]">{blocked ? "blocked" : "allowed"}</span>
    </span>
  );
}

function TierLegend() {
  return (
    <ul
      aria-label="Score tiers"
      className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px] text-[#7D8597]"
    >
      {SCORE_TIERS.map((tier, index) => (
        <li key={tier.key} className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden="true" className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: tier.accent }} />
          <span className="parsory-tabular">
            {tier.min > 0 ? `≥${tier.min}` : `<${SCORE_TIERS[index - 1]?.min ?? 45}`}
          </span>
          <span className="text-[#9BA3B3]">{tier.label}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Live public index as an edge-to-edge hairline data table: one row per
 * domain (latest public report), ranked by Agent Readability score.
 */
export function AgentReadinessIndex({ entries }: { entries: PublicIndexEntry[] }) {
  const ranked = rankPublicIndex(entries);

  return (
    <section
      id="public-index"
      aria-labelledby="public-index-heading"
      className="relative border-t border-white/[0.05]"
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:py-24">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#8A93A5]">
              <BrandIcon name="grid" className="h-3.5 w-3.5 text-[#A9A1FF]" />
              Public index
            </p>
            <h2
              id="public-index-heading"
              className="mt-3 font-display text-[1.9rem] font-semibold leading-[1.1] tracking-[-0.035em] text-[#F3F4F8] sm:text-[2.4rem]"
            >
              Recently analyzed domains
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#9BA3B3]">
              The latest public report per domain, ranked by Agent Readability score.
            </p>
          </div>
          <TierLegend />
        </div>

        <div className="mt-10 overflow-hidden rounded-xl border border-white/[0.07] bg-[#101018]">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">
              Public Parsory reports, one row per domain, with SSR text retention, AI crawler access,
              /llms.txt status, scan time and Agent Readability score.
            </caption>
            <thead>
              <tr className="border-b border-white/[0.07] font-mono text-[10px] uppercase tracking-[0.14em] text-[#7D8597]">
                <th scope="col" className="w-12 py-3 pl-5 font-medium">
                  #
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Domain
                </th>
                <th scope="col" className="hidden py-3 pr-4 font-medium md:table-cell">
                  SSR text
                </th>
                <th scope="col" className="hidden py-3 pr-4 font-medium md:table-cell">
                  AI crawlers
                </th>
                <th scope="col" className="hidden py-3 pr-4 font-medium normal-case tracking-normal lg:table-cell">
                  /llms.txt
                </th>
                <th scope="col" className="hidden py-3 pr-4 font-medium sm:table-cell">
                  Scanned
                </th>
                <th scope="col" className="py-3 pr-5 text-right font-medium">
                  Score
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {ranked.map((entry, index) => {
                const score = clampScore(entry.agentReadabilityScore);
                const tier = getScoreTier(score);
                const ssr = formatSsr(entry.ssrRetention);
                return (
                  <tr key={entry.id} className="group relative transition-colors duration-150 hover:bg-white/[0.025]">
                    <td className="parsory-tabular py-3.5 pl-5 align-middle font-mono text-xs text-[#5F6678]">
                      {String(index + 1).padStart(2, "0")}
                    </td>
                    <td className="min-w-0 py-3.5 pr-4 align-middle">
                      <Link
                        href={`/domain/${encodeURIComponent(entry.normalizedDomain)}`}
                        className="font-mono text-[13px] font-medium text-[#E6E9F5] outline-none transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-[#F3F4F8] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[#6A5CFF]/80"
                      >
                        {entry.normalizedDomain}
                      </Link>
                      <span className="parsory-tabular mt-1 block font-mono text-[11px] text-[#7D8597] md:hidden">
                        SSR {ssr?.text ?? "—"} &middot; crawlers{" "}
                        {entry.crawlers ? `${entry.crawlers.allowed}/${entry.crawlers.total}` : "—"}
                      </span>
                    </td>
                    <td className="parsory-tabular hidden py-3.5 pr-4 align-middle font-mono text-[13px] md:table-cell">
                      {ssr ? (
                        <span className={ssr.failing ? "text-[#FB7185]" : "text-[#C9CEDB]"}>{ssr.text}</span>
                      ) : (
                        <Dash />
                      )}
                    </td>
                    <td className="parsory-tabular hidden py-3.5 pr-4 align-middle font-mono text-[13px] md:table-cell">
                      <CrawlerCell crawlers={entry.crawlers} />
                    </td>
                    <td className="parsory-tabular hidden py-3.5 pr-4 align-middle font-mono text-[13px] lg:table-cell">
                      <LlmsCell present={entry.hasLlmsTxt} />
                    </td>
                    <td className="hidden py-3.5 pr-4 align-middle font-mono text-[12px] text-[#9BA3B3] sm:table-cell">
                      <RelativeTime iso={entry.completedAt?.toISOString() ?? null} />
                    </td>
                    <td className="py-3.5 pr-5 text-right align-middle">
                      <span className="inline-flex items-center justify-end gap-3">
                        <span aria-hidden="true" className="hidden h-1 w-16 overflow-hidden rounded-full bg-white/[0.06] sm:block">
                          <span className="block h-full rounded-full" style={{ width: `${score}%`, backgroundColor: tier.accent }} />
                        </span>
                        <span className="parsory-tabular font-mono text-sm font-semibold" style={{ color: tier.ink }}>
                          {score}
                        </span>
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.12em]" style={{ color: tier.ink }}>
                        {tier.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {ranked.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-sm text-[#9BA3B3]">
                    No public reports yet. Scan a domain above to open the index.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 font-mono text-[11px] text-[#7D8597]">
          Public reports only &middot; one row per domain &middot; every row opens its full report
        </p>
      </div>
    </section>
  );
}
