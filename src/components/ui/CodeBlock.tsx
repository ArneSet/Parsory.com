import { cn } from "@/lib/utils/cn";
import { CopyButton } from "./CopyButton";
import { HighlightedCode } from "./HighlightedCode";
import type { CodeLanguage } from "./syntax";

interface CodeBlockProps {
  code: string;
  /** Header caption, e.g. "curl · POST /api/v1/scan". */
  label: string;
  language?: CodeLanguage;
  lineNumbers?: boolean;
  className?: string;
}

/**
 * Obsidian code card with a Copy action. Works in Server Components (the
 * tokenizer runs at render time; only the copy button ships client JS).
 */
export function CodeBlock({ code, label, language = "plain", lineNumbers = false, className }: CodeBlockProps) {
  return (
    <div
      className={cn(
        "min-w-0 overflow-hidden rounded-xl border border-white/[0.06] bg-[#0B0B12] [--code-bg:#0B0B12]",
        className,
      )}
    >
      {/* py-2 on touch widths leaves room for the copy button's 44px hit pad. */}
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] py-2 pl-4 pr-1.5 sm:py-1.5">
        {/* Captions name files and endpoints ("ci · POST /api/v1/scan"): mono, never uppercase. */}
        <span className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-[#9BA3B3]">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6A5CFF]" />
          <span className="truncate">{label}</span>
        </span>
        <CopyButton text={code} ariaLabel={`Copy ${label}`} />
      </div>
      <pre className={cn("overflow-x-auto py-3.5 font-mono text-[12px] leading-[1.7]", !lineNumbers && "px-4")}>
        <HighlightedCode code={code} language={language} lineNumbers={lineNumbers} />
      </pre>
    </div>
  );
}
