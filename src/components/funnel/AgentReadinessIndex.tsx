import { Check, X } from "lucide-react";
import { GatedLink } from "@/components/access/GatedLink";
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
    <span className="inline-flex items-baseline gap-1.5">
      <span className={`font-mono tabular-nums ${blocked ? "text-[#FFB27A]" : "text-[#C9CEDB]"}`}>
        {crawlers.allowed}/{crawlers.total}
      </span>
      <span className="text-[13px] text-[#7D8597]">{blocked ? "blocked" : "allowed"}</span>
    </span>
  );
}

function TierLegend() {
  return (
    <ul aria-label="Score tiers" className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-[#8A93A5]">
      {SCORE_TIERS.map((tier, index) => (
        <li key={tier.key} className="inline-flex items-center gap-2 whitespace-nowrap">
          <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: tier.accent }} />
          <span className="font-mono text-xs tabular-nums text-[#7D8597]">
            {tier.min > 0 ? `≥${tier.min}` : `<${SCORE_TIERS[index - 1]?.min ?? 45}`}
          </span>
          <span>{tier.label}</span>
        </li>
      ))}
    </ul>
  );
}

const HEAD = "py-3.5 pr-4 text-left text-[13px] font-medium text-[#8A93A5]";

/**
 * Live public index as an open, edge-to-edge hairline table: one row per
 * domain (latest public report), ranked by Agent Readability score.
 */
export function AgentReadinessIndex({ entries }: { entries: PublicIndexEntry[] }) {
  const ranked = rankPublicIndex(entries);

  return (
    <section id="public-index" aria-labelledby="public-index-heading" className="relative border-t border-white/[0.07]">
      <div className="mx-auto w-full max-w-7xl px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h2
              id="public-index-heading"
              className="text-balance font-display text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F5F6FA] sm:text-5xl"
            >
              Recently analyzed domains
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-[#9BA3B3]">
              The latest public report per domain, ranked by Agent Readability score.
            </p>
          </div>
          <TierLegend />
        </div>

        <table className="mt-12 w-full border-collapse border-t border-white/[0.07] text-left">
          <caption className="sr-only">
            Public Parsory reports, one row per domain, with SSR text retention, AI crawler access, /llms.txt status,
            scan time and Agent Readability score.
          </caption>
          <thead>
            <tr className="border-b border-white/[0.07]">
              <th scope="col" className={`w-12 ${HEAD}`}>
                <span className="sr-only">Rank</span>
              </th>
              <th scope="col" className={HEAD}>
                Domain
              </th>
              <th scope="col" className={`hidden md:table-cell ${HEAD}`}>
                SSR text
              </th>
              <th scope="col" className={`hidden md:table-cell ${HEAD}`}>
                AI crawlers
              </th>
              <th scope="col" className={`hidden lg:table-cell ${HEAD}`}>
                <span className="font-mono text-[12px]">/llms.txt</span>
              </th>
              <th scope="col" className={`hidden sm:table-cell ${HEAD}`}>
                Scanned
              </th>
              <th scope="col" className="py-3.5 text-right text-[13px] font-medium text-[#8A93A5]">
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
                <tr key={entry.id} className="group relative transition-colors duration-150 hover:bg-white/[0.02]">
                  <td className="py-4 pr-4 align-middle font-mono text-xs tabular-nums text-[#5F6678]">
                    {String(index + 1).padStart(2, "0")}
                  </td>
                  <td className="min-w-0 py-4 pr-4 align-middle">
                    <GatedLink
                      href={`/domain/${encodeURIComponent(entry.normalizedDomain)}`}
                      reason={`Private Preview — verify your whitelisted email to inspect the full report for ${entry.normalizedDomain}.`}
                      className="font-mono text-[14px] font-medium text-[#E6E9F5] outline-none transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-[#F5F6FA] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[#6A5CFF]/80"
                    >
                      {entry.normalizedDomain}
                    </GatedLink>
                    <span className="mt-1 block text-[12px] text-[#7D8597] md:hidden">
                      SSR <span className="font-mono tabular-nums">{ssr?.text ?? "—"}</span> · crawlers{" "}
                      <span className="font-mono tabular-nums">
                        {entry.crawlers ? `${entry.crawlers.allowed}/${entry.crawlers.total}` : "—"}
                      </span>
                    </span>
                  </td>
                  <td className="hidden py-4 pr-4 align-middle font-mono text-[13px] tabular-nums md:table-cell">
                    {ssr ? <span className={ssr.failing ? "text-[#FB7185]" : "text-[#C9CEDB]"}>{ssr.text}</span> : <Dash />}
                  </td>
                  <td className="hidden py-4 pr-4 align-middle md:table-cell">
                    <CrawlerCell crawlers={entry.crawlers} />
                  </td>
                  <td className="hidden py-4 pr-4 align-middle font-mono text-[13px] tabular-nums lg:table-cell">
                    <LlmsCell present={entry.hasLlmsTxt} />
                  </td>
                  <td className="hidden py-4 pr-4 align-middle text-[13px] text-[#9BA3B3] sm:table-cell">
                    <RelativeTime iso={entry.completedAt?.toISOString() ?? null} />
                  </td>
                  <td className="py-4 text-right align-middle">
                    <span className="inline-flex items-center justify-end gap-3">
                      <span aria-hidden="true" className="hidden h-1 w-16 overflow-hidden rounded-full bg-white/[0.06] sm:block">
                        <span className="block h-full rounded-full" style={{ width: `${score}%`, backgroundColor: tier.accent }} />
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums" style={{ color: tier.ink }}>
                        {score}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[12px] font-medium" style={{ color: tier.ink }}>
                      {tier.label}
                    </span>
                  </td>
                </tr>
              );
            })}
            {ranked.length === 0 && (
              <tr>
                <td colSpan={7} className="py-12 text-center text-sm text-[#9BA3B3]">
                  No public reports yet. Scan a domain above to open the index.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <p className="mt-5 text-[13px] text-[#7D8597]">
          Public reports only, one row per domain. Every row opens its full report.
        </p>
      </div>
    </section>
  );
}
