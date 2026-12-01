import { cn } from "@/lib/utils/cn";
import type { MachineOutputJson } from "@/types/scan";
import { digestOutline } from "./report-model";

const SECTION_LABEL = "font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#7D8597]";

/**
 * Human-readable rendering of what an LLM actually ingests from the page:
 * document identity, the summary excerpt, the H1-H3 outline, key links and
 * the Schema.org types. Pure presentation of `machineOutputJson`.
 */
export function AgentDigest({ output, className }: { output: MachineOutputJson | null; className?: string }) {
  if (!output) {
    return <p className={cn("text-xs text-[#9BA3B3]", className)}>Machine output is unavailable for this scan.</p>;
  }

  const outline = digestOutline(output.headings);
  const links = output.keyLinks ?? [];
  const schemaTypes = output.schemaTypes ?? [];
  const summary = output.summaryExcerpt?.trim();

  return (
    <div className={cn("grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]", className)}>
      <div className="min-w-0 space-y-5">
        <div>
          <p className={SECTION_LABEL}>Document</p>
          <p className="mt-1.5 text-[15px] font-semibold leading-snug text-[#F3F4F8]">
            {output.title?.trim() || <span className="text-[#9BA3B3]">No &lt;title&gt; detected</span>}
          </p>
          {output.description?.trim() && (
            <p className="mt-1 text-xs leading-relaxed text-[#9BA3B3]">{output.description.trim()}</p>
          )}
          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-[#7D8597]">
            <span className="min-w-0 break-all">{output.canonicalUrl ?? output.url}</span>
            {output.language && <span>lang={output.language}</span>}
          </p>
        </div>

        <div>
          <p className={SECTION_LABEL}>Summary excerpt</p>
          {summary ? (
            <blockquote className="mt-1.5 border-l-2 border-white/[0.12] pl-3 text-[13px] leading-relaxed text-[#C9CEDB]">
              {summary}
            </blockquote>
          ) : (
            <p className="mt-1.5 text-xs text-[#9BA3B3]">No readable summary could be extracted.</p>
          )}
        </div>

        <div>
          <p className={SECTION_LABEL}>
            Outline <span className="normal-case tracking-normal">&middot; {outline.length} heading{outline.length === 1 ? "" : "s"}</span>
          </p>
          {outline.length === 0 ? (
            <p className="mt-1.5 text-xs text-[#9BA3B3]">No H1–H3 headings: agents get no structure to navigate.</p>
          ) : (
            <ol className="mt-2 max-h-72 space-y-1 overflow-auto pr-1">
              {outline.map((heading, index) => (
                <li
                  key={`${heading.level}-${index}`}
                  className="flex min-w-0 items-baseline gap-2"
                  style={{ paddingLeft: `${(heading.level - 1) * 1.1}rem` }}
                >
                  <span className="w-6 shrink-0 font-mono text-[10px] text-[#7D8597]">H{heading.level}</span>
                  <span className={cn("min-w-0 break-words text-xs", heading.level === 1 ? "font-semibold text-[#F3F4F8]" : "text-[#C9CEDB]")}>
                    {heading.text}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="min-w-0 space-y-5">
        <div>
          <p className={SECTION_LABEL}>
            Key links <span className="normal-case tracking-normal">&middot; {links.length}</span>
          </p>
          {links.length === 0 ? (
            <p className="mt-1.5 text-xs text-[#9BA3B3]">No navigable key links extracted.</p>
          ) : (
            <ul className="mt-2 max-h-72 divide-y divide-white/[0.05] overflow-auto pr-1">
              {links.map((link, index) => (
                <li key={`${link.href}-${index}`} className="min-w-0 py-1.5">
                  <p className="truncate text-xs text-[#E6E9F5]">{link.label}</p>
                  <p className="truncate font-mono text-[10px] text-[#7D8597]" title={link.href}>
                    {link.href}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className={SECTION_LABEL}>Schema.org types</p>
          {schemaTypes.length === 0 ? (
            <p className="mt-1.5 text-xs text-[#9BA3B3]">No JSON-LD types detected.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {schemaTypes.map((type) => (
                <li key={type} className="rounded-md border border-white/[0.1] px-2 py-0.5 font-mono text-[11px] text-[#C9CEDB]">
                  {type}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
