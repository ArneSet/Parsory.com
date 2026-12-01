import { cn } from "@/lib/utils/cn";
import { tokenize, type CodeLanguage, type TokenKind, type TokenLine } from "./syntax";

/** Brand palette for code: Mist/Aurora keys, Mint strings, Ember numbers, Graphite punctuation. */
const TOKEN_CLASS: Record<TokenKind, string> = {
  plain: "text-[#E6E9F5]/90",
  key: "text-[#C4A1FF]",
  string: "text-[#34D399]",
  number: "text-[#FF8A3D]",
  literal: "text-[#A9A1FF]",
  punct: "text-[#9BA3B3]/75",
  comment: "italic text-[#9BA3B3]/75",
  heading: "font-semibold text-[#E6E9F5]",
  subheading: "font-semibold text-[#C4A1FF]",
  quote: "italic text-[#9BA3B3]",
  marker: "text-[#A9A1FF]",
  link: "text-[#E6E9F5]",
  url: "text-[#34D399]",
  strong: "font-semibold text-[#E6E9F5]",
  code: "text-[#FFB27A]",
  flag: "text-[#A9A1FF]",
  command: "font-semibold text-[#E6E9F5]",
  variable: "text-[#FF8A3D]",
  tag: "text-[#C4A1FF]",
  attr: "text-[#A9A1FF]",
};

interface HighlightedCodeProps {
  code: string;
  language: CodeLanguage;
  lineNumbers?: boolean;
  /** Pre-tokenized lines (lets client callers memoize the work). */
  lines?: TokenLine[];
  className?: string;
}

/**
 * Renders tokenized code inside a parent <pre>. Each line is its own row so
 * line numbers stay sticky while long lines scroll horizontally.
 */
export function HighlightedCode({ code, language, lineNumbers = false, lines, className }: HighlightedCodeProps) {
  const rows = lines ?? tokenize(code, language);
  const gutter = lineNumbers ? `${String(rows.length).length}ch` : undefined;

  return (
    <code className={cn("block w-max min-w-full", className)}>
      {rows.map((tokens, lineIndex) => (
        <span key={lineIndex} className="flex">
          {lineNumbers && (
            <span
              aria-hidden="true"
              className="sticky left-0 z-10 box-content shrink-0 select-none border-r border-white/[0.05] bg-[var(--code-bg,#09090F)] pl-4 pr-3 text-right text-[#9BA3B3]/45"
              style={{ width: gutter }}
            >
              {lineIndex + 1}
            </span>
          )}
          <span className={cn("whitespace-pre pr-4", lineNumbers && "pl-3")}>
            {tokens.length === 0
              ? " "
              : tokens.map((token, tokenIndex) => (
                  <span key={tokenIndex} className={TOKEN_CLASS[token.kind]}>
                    {token.text}
                  </span>
                ))}
          </span>
        </span>
      ))}
    </code>
  );
}
