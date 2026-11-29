"use client";

import { useState } from "react";
import { Check, Code2, Copy } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { MachineOutputJson } from "@/types/scan";

interface MachineOutputTabsProps {
  machineOutputJson: MachineOutputJson | null;
  generatedLlmsTxt: string | null;
}

export function MachineOutputTabs({
  machineOutputJson,
  generatedLlmsTxt,
}: MachineOutputTabsProps) {
  const [activeTab, setActiveTab] = useState<"json" | "llms">("json");
  const [copied, setCopied] = useState(false);

  const jsonContent = machineOutputJson
    ? JSON.stringify(machineOutputJson, null, 2)
    : "{}";
  const llmsContent = generatedLlmsTxt || "# llms.txt not generated";
  const displayed = activeTab === "json" ? jsonContent : llmsContent;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayed);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-[#A855F7]" />
          <h3 className="font-display text-sm font-semibold text-[#E6E9F5]">
            Machine-Readable Output
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[rgba(155,163,179,0.18)] bg-[#0B0B12] p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("json")}
              className={cn(
                "rounded-md px-3 py-1 font-mono text-xs font-medium transition-colors",
                activeTab === "json"
                  ? "bg-[#6A5CFF] text-white"
                  : "text-[#9BA3B3] hover:text-[#E6E9F5]",
              )}
            >
              JSON
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("llms")}
              className={cn(
                "rounded-md px-3 py-1 font-mono text-xs font-medium transition-colors",
                activeTab === "llms"
                  ? "bg-[#6A5CFF] text-white"
                  : "text-[#9BA3B3] hover:text-[#E6E9F5]",
              )}
            >
              llms.txt
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(155,163,179,0.18)] bg-[#0B0B12] px-2.5 py-1.5 text-xs font-medium text-[#E6E9F5] transition-colors hover:border-[#6A5CFF]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
                <span className="text-[#34D399]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#9BA3B3]" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <pre className="max-h-[300px] overflow-auto rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12] p-4 font-mono text-xs leading-relaxed text-[#E6E9F5]/90">
        <code>{displayed}</code>
      </pre>
    </div>
  );
}
