"use client";

import { useId, useMemo, useState } from "react";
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
 * One example in several languages: hairline tabs over a single obsidian
 * code well with copy. The first variant is selected on first render.
 */
export function CodeSwitcher({ variants, caption, className }: { variants: readonly CodeVariant[]; caption: string; className?: string }) {
  const idBase = useId();
  const [selected, setSelected] = useState(variants[0]?.id ?? "");
  const variant = variants.find((item) => item.id === selected) ?? variants[0];
  const lines = useMemo(() => (variant ? tokenize(variant.code, variant.language) : []), [variant]);
  if (!variant) return null;
  const ids = hairlineTabIds(idBase, variant.id);

  return (
    <div className={cn("min-w-0 overflow-hidden rounded-xl border border-white/[0.07] bg-[#0B0B12] [--code-bg:#0B0B12]", className)}>
      <div className="flex items-end justify-between gap-3 pl-2 pr-1.5">
        <HairlineTabs
          tabs={variants.map((item) => ({ id: item.id, label: item.label }))}
          value={variant.id}
          onChange={setSelected}
          idBase={idBase}
          ariaLabel={`${caption} language`}
          bordered={false}
        />
        <div className="flex items-center gap-3 pb-1.5">
          <span className="hidden truncate font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D8597] sm:inline">{caption}</span>
          <CopyButton text={variant.code} ariaLabel={`Copy ${caption} (${variant.label})`} />
        </div>
      </div>
      <div role="tabpanel" id={ids.panel} aria-labelledby={ids.tab} className="border-t border-white/[0.06]">
        <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[12px] leading-[1.7]">
          <HighlightedCode code={variant.code} language={variant.language} lines={lines} />
        </pre>
      </div>
    </div>
  );
}
