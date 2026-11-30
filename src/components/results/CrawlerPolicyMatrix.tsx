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

/** One hairline cell per AI crawler: allowed / blocked plus the matched robots.txt rule. */
export function CrawlerPolicyMatrix({ policies, className }: { policies: AiBotPolicy[]; className?: string }) {
  const allowed = policies.filter((policy) => policy.allowed).length;
  const allClear = allowed === policies.length;

  return (
    <section aria-labelledby="crawler-policy-title" className={cn(PANEL_CLASS, "overflow-hidden", className)}>
      <div className="p-5 pb-4">
        <PanelHeader
          titleId="crawler-policy-title"
          icon={<Bot className="h-4 w-4 text-[#9BA3B3]" />}
          title="AI crawler policy"
          description="robots.txt as each AI user-agent resolves it"
          actions={
            <span
              className={cn(
                "parsory-tabular rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold",
                allClear ? "border-[#34D399]/35 text-[#34D399]" : "border-[#FF8A3D]/35 text-[#FF8A3D]",
              )}
            >
              {allowed}/{policies.length} allowed
            </span>
          }
        />
      </div>

      <ul className="grid gap-px border-t border-white/[0.06] bg-white/[0.06] min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        {policies.map((policy) => (
          <li key={policy.bot} className="min-w-0 bg-[#101018] px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-mono text-[13px] font-semibold text-[#E6E9F5]">{policy.bot}</span>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]",
                  policy.allowed ? "text-[#34D399]" : "text-[#FB7185]",
                )}
              >
                <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", policy.allowed ? "bg-[#34D399]" : "bg-[#F43F5E]")} />
                {policy.allowed ? "Allowed" : "Blocked"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-[#7D8597]">{BOT_OPERATOR[policy.bot] ?? "AI crawler"}</p>
            <p className="mt-2.5 truncate font-mono text-[10px] text-[#9BA3B3]" title={policy.rule}>
              {policy.rule}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
