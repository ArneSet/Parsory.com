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
        "min-w-0 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#09090F] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] bg-white/[0.015] py-1.5 pl-4 pr-1.5">
        <span className="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA3B3]">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6A5CFF] shadow-[0_0_8px_rgba(106,92,255,0.9)]" />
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
