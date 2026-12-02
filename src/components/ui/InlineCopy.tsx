import { splitInlineCode } from "@/lib/utils/inline-code";
import { cn } from "@/lib/utils/cn";

/** Prose with `backtick` segments rendered as inline code (JetBrains Mono). */
export function InlineCopy({ text, codeClassName }: { text: string; codeClassName?: string }) {
  return (
    <>
      {splitInlineCode(text).map((segment, index) =>
        segment.code ? (
          <code key={index} className={cn("font-mono text-[0.92em] text-[#D5DAE8]", codeClassName)}>
            {segment.text}
          </code>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}
