"use client";

import type { ReactNode } from "react";
import { focusHeroScanInput } from "@/components/scanner/hero-scan-target";

interface ScanFocusButtonProps {
  children: ReactNode;
  className?: string;
}

/** A CTA that scrolls back to the hero command bar and focuses its URL input. */
export function ScanFocusButton({ children, className }: ScanFocusButtonProps) {
  return (
    <button type="button" onClick={focusHeroScanInput} className={className}>
      {children}
    </button>
  );
}
