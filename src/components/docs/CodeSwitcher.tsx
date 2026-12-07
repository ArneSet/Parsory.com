"use client";

import { useId, useMemo, useState } from "react";
import { CODE_HEADER_CLASS, CODE_PRE_CLASS, CODE_SURFACE_CLASS } from "@/components/ui/CodeBlock";
import { CopyButton } from "@/components/ui/CopyButton";
import { HairlineTabs, hairlineTabIds } from "@/components/ui/HairlineTabs";
import { HighlightedCode } from "@/components/ui/HighlightedCode";
import { tokenize, type CodeLanguage } from "@/components/ui/syntax";
import { cn } from "@/lib/utils/cn";

export interface CodeVariant {
  id: string;
  /** Tab label, e.g. "cURL" or "TypeScript". */
  label: string;
  language: CodeLanguage;
  code: string;
}

/**
 * One example in several languages: hairline tabs in the same header band
 * as `CodeBlock`, over a single obsidian code well with copy. The first
 * variant is selected on first render.
 */
export function CodeSwitcher({ variants, caption, className }: { variants: readonly CodeVariant[]; caption: string; className?: string }) {
  const idBase = useId();
  const [selected, setSelected] = useState(variants[0]?.id ?? "");
  const variant = variants.find((item) => item.id === selected) ?? variants[0];
  const lines = useMemo(() => (variant ? tokenize(variant.code, variant.language) : []), [variant]);
  if (!variant) return null;
  const ids = hairlineTabIds(idBase, variant.id);

  return (
    <div className={cn(CODE_SURFACE_CLASS, className)}>
      {/* No bottom border on the band itself: the panel's top hairline carries the tab indicator. */}
      <div className={cn("flex min-h-11 items-stretch justify-between gap-3 pl-2 pr-1.5 sm:min-h-10", CODE_HEADER_CLASS)}>
        <HairlineTabs
          tabs={variants.map((item) => ({ id: item.id, label: item.label }))}
          value={variant.id}
          onChange={setSelected}
          idBase={idBase}
          ariaLabel={`${caption} language`}
          bordered={false}
        />
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="hidden truncate font-mono text-[11px] text-[#B5BCCB] sm:inline">{caption}</span>
          <span aria-hidden="true" className="hidden h-3.5 w-px shrink-0 bg-white/[0.08] sm:block" />
          <CopyButton text={variant.code} ariaLabel={`Copy ${caption} (${variant.label})`} />
        </div>
      </div>
      <div role="tabpanel" id={ids.panel} aria-labelledby={ids.tab} className="border-t border-white/[0.06]">
        <pre className={cn(CODE_PRE_CLASS, "px-4")}>
          <HighlightedCode code={variant.code} language={variant.language} lines={lines} />
        </pre>
      </div>
    </div>
  );
}
