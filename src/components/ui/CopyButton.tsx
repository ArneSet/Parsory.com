"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type CopyState = "idle" | "copied" | "error";

interface CopyButtonProps {
  text: string;
  /** Visible label (default "Copy"). */
  label?: string;
  /** Accessible name when the visible label alone is ambiguous, e.g. "Copy curl command". */
  ariaLabel?: string;
  /** Hide the visible label and render a square icon button. */
  iconOnly?: boolean;
  className?: string;
}

/** One-click copy with Signal Mint confirmation and a screen-reader announcement. */
export function CopyButton({
  text,
  label = "Copy",
  ariaLabel,
  iconOnly = false,
  className,
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  const handleCopy = async () => {
    let next: CopyState = "error";
    try {
      await navigator.clipboard.writeText(text);
      next = "copied";
    } catch {
      // Clipboard API unavailable (insecure origin) or permission denied.
    }
    setState(next);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setState("idle"), 1800);
  };

  const visibleLabel = state === "copied" ? "Copied" : state === "error" ? "Copy failed" : label;
  const Icon = state === "copied" ? Check : state === "error" ? X : Copy;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={ariaLabel ?? (iconOnly ? label : undefined)}
        title={iconOnly ? label : undefined}
        className={cn(
          "inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-lg border text-[11px] font-medium outline-none transition-[border-color,background-color,color] duration-200 focus-visible:ring-2 focus-visible:ring-[#A855F7]/70",
          iconOnly ? "w-7" : "px-2.5",
          state === "copied"
            ? "border-[#34D399]/45 bg-[#34D399]/10 text-[#34D399]"
            : state === "error"
              ? "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]"
              : "border-white/10 bg-white/[0.04] text-[#E6E9F5] hover:border-[#6A5CFF]/60 hover:bg-[#6A5CFF]/10",
          className,
        )}
      >
        <Icon aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={state === "idle" ? 2 : 2.75} />
        {!iconOnly && <span>{visibleLabel}</span>}
      </button>
      <span className="sr-only" aria-live="polite">
        {state === "copied" ? "Copied to clipboard" : state === "error" ? "Copy failed" : ""}
      </span>
    </>
  );
}
