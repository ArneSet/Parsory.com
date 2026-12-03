"use client";

import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccessGate } from "@/hooks/useAccessGate";

interface GatedLinkProps {
  href: string;
  reason?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Link to a protected app route (/domain/*, /dashboard, etc.) rendered inside
 * public showcase pages. When the Private Preview gate is locked, it disables
 * background RSC prefetching and opens the in-place whitelist modal on click,
 * resuming navigation automatically after unlock.
 */
export function GatedLink({ href, reason, className, children }: GatedLinkProps) {
  const router = useRouter();
  const { isLocked, openAccessGateModal } = useAccessGate();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isLocked) return;
    // Allow modifier clicks (open in new tab) to fall through to the server /access redirect.
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    openAccessGateModal({
      reason:
        reason ??
        "Private Preview — verify your whitelisted email to open this Parsory view.",
      onUnlocked: () => {
        router.push(href);
      },
    });
  };

  return (
    <Link
      href={href}
      prefetch={!isLocked}
      onClick={handleClick}
      className={className}
    >
      {children}
    </Link>
  );
}
