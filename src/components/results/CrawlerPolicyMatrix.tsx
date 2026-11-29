import { Bot } from "lucide-react";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { AiBotPolicy } from "@/types/scan";

/** Operator behind each audited user-agent token. */
const BOT_OPERATOR: Record<string, string> = {
  GPTBot: "OpenAI · training",
  "OAI-SearchBot": "OpenAI · search",
  ClaudeBot: "Anthropic",
  PerplexityBot: "Perplexity",
  "Google-Extended": "Google · Gemini",
};

/** One telemetry tile per AI crawler: ALLOW / BLOCK LED plus the matched robots.txt rule. */
export function CrawlerPolicyMatrix({ policies }: { policies: AiBotPolicy[] }) {
  const allowed = policies.filter((policy) => policy.allowed).length;
  const allClear = allowed === policies.length;

  return (
    <section aria-labelledby="crawler-policy-title" className={cn(PANEL_CLASS, "p-5 sm:p-6")}>
      <PanelHeader
        titleId="crawler-policy-title"
        icon={<Bot className="h-4 w-4 text-[#A9A1FF]" />}
        title="AI Crawler Policy Matrix"
        description="robots.txt as each AI user-agent resolves it"
        actions={
          <span
            className={cn(
              "parsory-tabular rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold",
              allClear
                ? "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]"
                : "border-[#FF8A3D]/40 bg-[#FF8A3D]/10 text-[#FFB27A]",
            )}
          >
            {allowed}/{policies.length} allowed
          </span>
        }
      />

      <ul className="mt-5 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {policies.map((policy) => {
          const tone = policy.allowed ? "#34D399" : "#F43F5E";
          return (
            <li
              key={policy.bot}
              className="relative min-w-0 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0B0B12]/70 p-3.5"
            >
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-px"
                style={{ background: `linear-gradient(90deg, transparent, ${tone}99, transparent)` }}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[13px] font-semibold text-[#E6E9F5]">{policy.bot}</span>
                <span
                  className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.12em]"
                  style={{ color: policy.allowed ? "#34D399" : "#FB7185" }}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: tone, boxShadow: `0 0 0 2px ${tone}33, 0 0 10px ${tone}` }}
                  />
                  {policy.allowed ? "ALLOW" : "BLOCK"}
                </span>
              </div>
              <p className="mt-1 truncate text-[11px] text-[#9BA3B3]">{BOT_OPERATOR[policy.bot] ?? "AI crawler"}</p>
              <p
                className="mt-3 truncate rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-1 font-mono text-[10px] text-[#C9CEDB]"
                title={policy.rule}
              >
                {policy.rule}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
