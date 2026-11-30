"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { copyText } from "@/lib/utils/clipboard";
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
    // Falls back to execCommand on plain-HTTP origins (no Clipboard API there).
    const next: CopyState = (await copyText(text)) ? "copied" : "error";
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
          // The ::before pad grows the touch target to 44px without changing the visual size.
          "relative inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-lg border text-[11px] font-medium outline-none transition-[border-color,background-color,color] duration-200 before:absolute before:-inset-x-1 before:-inset-y-[9px] before:content-[''] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
          iconOnly ? "w-7" : "px-2.5",
          state === "copied"
            ? "border-[#34D399]/45 bg-[#34D399]/10 text-[#34D399]"
            : state === "error"
              ? "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#FB7185]"
              : "border-white/10 bg-white/[0.03] text-[#E6E9F5] hover:border-white/20 hover:bg-white/[0.06]",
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
