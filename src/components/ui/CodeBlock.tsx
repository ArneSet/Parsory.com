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

/** Lowercase language ids for the header; `plain` carries no tag. */
const LANGUAGE_TAG: Record<CodeLanguage, string | null> = {
  json: "json",
  markdown: "md",
  shell: "shell",
  html: "html",
  typescript: "ts",
  plain: null,
};

/** Captions that already name the language: its name, or a file with its extension. */
const LANGUAGE_NAMED: Record<CodeLanguage, RegExp> = {
  json: /^json$|\.json\b/,
  markdown: /^markdown$|\.md\b/,
  shell: /^(shell|bash|sh)$|\.sh\b/,
  html: /^html$|\.html?\b/,
  typescript: /^typescript$|\.tsx?\b/,
  plain: /$^/,
};

/** The tag only adds information when the caption is not already a file name or the language itself. */
function languageTag(label: string, language: CodeLanguage): string | null {
  const tag = LANGUAGE_TAG[language];
  if (!tag) return null;
  const caption = label.trim().toLowerCase();
  if (/^[\w./-]+\.[a-z0-9]+$/.test(caption) || LANGUAGE_NAMED[language].test(caption)) return null;
  return tag;
}

/**
 * Shared terminal chrome for `CodeBlock` and `CodeSwitcher`: one obsidian
 * well, a faint header band and an inset top hairline, so single blocks and
 * multi-language switchers read as one instrument family.
 */
export const CODE_SURFACE_CLASS =
  "min-w-0 overflow-hidden rounded-xl border border-white/[0.07] bg-[#0B0B12] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] [--code-bg:#0B0B12]";
export const CODE_HEADER_CLASS = "bg-white/[0.02]";
export const CODE_PRE_CLASS = "overflow-x-auto py-3.5 font-mono text-[12px] leading-[1.7]";

/**
 * Obsidian code card with a Copy action. Works in Server Components (the
 * tokenizer runs at render time; only the copy button ships client JS).
 */
export function CodeBlock({ code, label, language = "plain", lineNumbers = false, className }: CodeBlockProps) {
  const tag = languageTag(label, language);
  return (
    <div className={cn(CODE_SURFACE_CLASS, className)}>
      {/* min-h-11 on touch widths leaves room for the copy button's 44px hit pad. */}
      <div className={cn("flex min-h-11 items-center justify-between gap-3 border-b border-white/[0.06] pl-4 pr-1.5 sm:min-h-10", CODE_HEADER_CLASS)}>
        {/* Captions name files and endpoints ("ci · POST /api/v1/scan"): mono, never uppercase. */}
        <span className="min-w-0 truncate font-mono text-[11px] text-[#B5BCCB]">{label}</span>
        <div className="flex shrink-0 items-center gap-2.5">
          {tag && (
            <>
              <span className="hidden font-mono text-[10.5px] text-[#7D8597] sm:inline">{tag}</span>
              <span aria-hidden="true" className="hidden h-3.5 w-px bg-white/[0.08] sm:block" />
            </>
          )}
          <CopyButton text={code} ariaLabel={`Copy ${label}`} />
        </div>
      </div>
      <pre className={cn(CODE_PRE_CLASS, !lineNumbers && "px-4")}>
        <HighlightedCode code={code} language={language} lineNumbers={lineNumbers} />
      </pre>
    </div>
  );
}
