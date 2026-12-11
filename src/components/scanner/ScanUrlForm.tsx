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
  /** Rendered under the input row (e.g. the scan focus slider). */
  footer?: ReactNode;
  ariaLabel?: string;
  className?: string;
}

/**
 * Command row: one recessed URL field (mono, it holds a URL) and the solid
 * Mist primary. No console card around it: the field is the only frame.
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
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          Website URL to scan
        </label>
        <div className="relative min-w-0 flex-1">
          <Globe
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F6678]"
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
            className="h-12 w-full rounded-xl border border-white/[0.1] bg-white/[0.035] pl-11 pr-4 font-mono text-[15px] text-[#F5F6FA] outline-none transition-[border-color,background-color,box-shadow] duration-200 placeholder:text-[#5F6678] hover:border-white/[0.16] focus:border-white/[0.24] focus:bg-white/[0.05] focus-visible:shadow-[0_0_0_3px_rgba(106,92,255,0.22)] disabled:opacity-60"
          />
        </div>
        <button
          type="submit"
          disabled={isScanning}
          aria-busy={isScanning}
          className={cn(
            isScanning ? "parsory-scan-busy" : PRIMARY_BUTTON,
            "h-12 shrink-0 px-3 text-[15px] sm:min-w-[9.5rem]",
          )}
        >
          {isScanning ? (
            <>
              <span aria-hidden="true" className="parsory-spinner size-[34px]" />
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
    </form>
  );
}
