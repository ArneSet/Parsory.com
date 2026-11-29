"use client";

import { useSyncExternalStore } from "react";

/**
 * Shared, hydration-safe clock. The server snapshot is `null`, so SSR and the
 * hydration pass render a deterministic absolute UTC date; the client then
 * switches to "3m ago" and re-renders every TICK_MS. Quantising `now` keeps
 * getSnapshot stable between calls, as useSyncExternalStore requires.
 */
const TICK_MS = 10_000;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => listeners.forEach((notify) => notify()), TICK_MS);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;
const getServerSnapshot = () => null;

export function useNow(): number | null {
  return useSyncExternalStore<number | null>(subscribe, getSnapshot, getServerSnapshot);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function toDate(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "29 Nov 2026" in UTC: identical on server and client. */
export function formatUtcDate(iso: string): string {
  const date = toDate(iso);
  if (!date) return "—";
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "29 Nov 2026, 14:29 UTC" for tooltips. */
export function formatUtcStamp(iso: string): string {
  const date = toDate(iso);
  if (!date) return "";
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${formatUtcDate(iso)}, ${hh}:${mm} UTC`;
}

/** Same buckets as the Phase 1 formatter, but against an explicit `now`. */
export function formatAgo(iso: string, now: number): string {
  const date = toDate(iso);
  if (!date) return "—";
  const diffSec = Math.max(0, Math.floor((now - date.getTime()) / 1000));
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function RelativeTime({ iso, className }: { iso: string | null | undefined; className?: string }) {
  const now = useNow();
  if (!iso || !toDate(iso)) {
    return <span className={className}>&mdash;</span>;
  }
  return (
    <time dateTime={iso} title={formatUtcStamp(iso)} className={className}>
      {now === null ? formatUtcDate(iso) : formatAgo(iso, now)}
    </time>
  );
}
