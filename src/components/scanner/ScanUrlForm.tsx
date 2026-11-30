"use client";

import type { FormEvent, ReactNode } from "react";
import { ArrowRight, Globe } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/ui/buttons";
import { cn } from "@/lib/utils/cn";

interface ScanUrlFormProps {
  inputId: string;
  url: string;
  onUrlChange: (url: string) => void;
  onSubmit: () => void;
  isScanning: boolean;
  /** Rendered inside the console under the input row (e.g. the focus slider). */
  footer?: ReactNode;
  ariaLabel?: string;
  className?: string;
}

/**
 * Matte command console: recessed mono URL input + Mist primary. Focus is a
 * quiet indigo rim on the console itself — no rotating halo, no glow.
 */
export function ScanUrlForm({
  inputId,
  url,
  onUrlChange,
  onSubmit,
  isScanning,
  footer,
  ariaLabel = "Scan a website",
  className,
}: ScanUrlFormProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} aria-label={ariaLabel} className={cn("w-full", className)}>
      <div className="rounded-2xl border border-white/[0.09] bg-[#101018] p-1.5 shadow-[0_28px_64px_-32px_rgba(0,0,0,0.9)] transition-[border-color,box-shadow] duration-200 focus-within:border-[#6A5CFF]/50 focus-within:shadow-[0_0_0_3px_rgba(106,92,255,0.1),0_28px_64px_-32px_rgba(0,0,0,0.9)]">
        <div className="flex flex-col gap-1.5 sm:flex-row">
          <label htmlFor={inputId} className="sr-only">
            Website URL to scan
          </label>
          <div className="relative min-w-0 flex-1">
            <Globe
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6678]"
            />
            <input
              id={inputId}
              type="text"
              name="targetUrl"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={url}
              onChange={(event) => onUrlChange(event.target.value)}
              disabled={isScanning}
              placeholder="https://your-site.com"
              className="h-12 w-full rounded-xl border border-white/[0.05] bg-[#09090F] pl-10 pr-3 font-mono text-[15px] text-[#F3F4F8] outline-none transition-colors placeholder:text-[#5F6678] disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={isScanning}
            aria-busy={isScanning}
            className={cn(PRIMARY_BUTTON, "h-12 shrink-0 px-5 text-[15px] disabled:cursor-progress sm:min-w-[9.75rem]")}
          >
            {isScanning ? (
              <>
                <span aria-hidden="true" className="parsory-spinner h-4 w-4" />
                <span>Scanning…</span>
              </>
            ) : (
              <>
                <span>Scan URL</span>
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5"
                />
              </>
            )}
          </button>
        </div>
        {footer}
      </div>
    </form>
  );
}
