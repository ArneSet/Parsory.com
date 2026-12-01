import { CodeBlock } from "@/components/ui/CodeBlock";
import { PANEL_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

interface BadgeEmbedCardProps {
  domain: string;
  /**
   * Public origin for the snippets, resolved on the server (see
   * lib/utils/public-origin.ts) and passed down so SSR and hydration render
   * identical text.
   */
  origin: string;
  className?: string;
}

/** The live badge in an obsidian well, plus copyable Markdown / HTML embeds. */
export function BadgeEmbedCard({ domain, origin, className }: BadgeEmbedCardProps) {
  const slug = encodeURIComponent(domain);
  const base = origin.replace(/\/+$/, "");
  const badgeUrl = `${base}/api/badge/${slug}`;
  const reportUrl = `${base}/domain/${slug}`;
  const markdownSnippet = `[![Parsory Agent-Readiness](${badgeUrl})](${reportUrl})`;
  const htmlSnippet = `<a href="${reportUrl}" target="_blank" rel="noopener noreferrer"><img src="${badgeUrl}" alt="Parsory Agent-Readiness Score" /></a>`;

  return (
    <section aria-labelledby="badge-embed-title" className={cn(PANEL_CLASS, "p-5 sm:p-6", className)}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className="min-w-0">
          <h2 id="badge-embed-title" className="font-display text-[15px] font-semibold text-[#E6E9F5]">
            Agent-readiness badge
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#9BA3B3]">
            Embed the live score in a README, footer or docs. It refreshes with every public scan of {domain}.
          </p>
          <div className="mt-4 flex min-h-[7.5rem] items-center justify-center rounded-xl border border-white/[0.06] bg-[#0B0B12] px-4 py-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/badge/${slug}`}
              alt={`Parsory agent-readiness badge for ${domain}`}
              height={28}
              className="h-7 w-auto max-w-full"
            />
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
