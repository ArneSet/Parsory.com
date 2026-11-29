import { Award } from "lucide-react";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

/**
 * Canonical public origin for embed snippets. Read from the public env var
 * (inlined at build time) so server and client render identical markup.
 */
const APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL ?? "https://parsory.com").replace(/\/+$/, "");

interface BadgeEmbedCardProps {
  domain: string;
}

/** Live badge on an obsidian showcase pad + copyable Markdown / HTML embeds. */
export function BadgeEmbedCard({ domain }: BadgeEmbedCardProps) {
  const slug = encodeURIComponent(domain);
  const badgeUrl = `${APP_ORIGIN}/api/badge/${slug}`;
  const reportUrl = `${APP_ORIGIN}/domain/${slug}`;
  const markdownSnippet = `[![Parsory Agent-Readiness](${badgeUrl})](${reportUrl})`;
  const htmlSnippet = `<a href="${reportUrl}" target="_blank" rel="noopener noreferrer"><img src="${badgeUrl}" alt="Parsory Agent-Readiness Score" /></a>`;

  return (
    <section aria-labelledby="badge-embed-title" className={cn(PANEL_CLASS, "p-5 sm:p-6")}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <div className="min-w-0">
          <PanelHeader
            titleId="badge-embed-title"
            icon={<Award className="h-4 w-4 text-[#34D399]" />}
            title="Dynamic Parsory SVG Badge"
            description="Embed your live agent-readiness score in a README, footer or docs. It refreshes with every public scan."
          />
          <div className="relative mt-5 flex min-h-[8.5rem] items-center justify-center overflow-hidden rounded-2xl border border-white/[0.07] bg-[#07070C] px-4 py-8">
            <div aria-hidden="true" className="parsory-mesh-grid absolute inset-0 opacity-80" />
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 h-24 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(52,211,153,0.22),rgba(106,92,255,0.12)_60%,transparent)] blur-xl"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/badge/${slug}`}
              alt={`Parsory agent-readiness badge for ${domain}`}
              height={28}
              className="relative h-7 w-auto max-w-full drop-shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
            />
            <span className="absolute bottom-2.5 right-3 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-[#9BA3B3]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#34D399] shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
              Live
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <CodeBlock label="Markdown" language="markdown" code={markdownSnippet} />
          <CodeBlock label="HTML" language="html" code={htmlSnippet} />
        </div>
      </div>
    </section>
  );
}
