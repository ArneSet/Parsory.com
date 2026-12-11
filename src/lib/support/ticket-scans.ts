/**
 * Client-safe shapes and helpers for the support ticket's scan context.
 * The account's own scans feed the "Affected domain" and "Related scan"
 * pickers, so nobody has to copy a UUID out of the dashboard.
 */

export type SupportScanStatus = "queued" | "running" | "completed" | "failed";

export interface SupportScanOption {
  id: string;
  domain: string;
  targetUrl: string;
  status: SupportScanStatus;
  score: number | null;
  createdAt: string;
}

export interface SupportAccountContext {
  email: string;
  scans: SupportScanOption[];
}

export interface SupportDomainOption {
  domain: string;
  scanCount: number;
  latest: SupportScanOption;
}

/** How many of the account's latest scans the pickers offer. */
export const SUPPORT_SCAN_OPTION_LIMIT = 40;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isScanUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

/**
 * One entry per scanned domain, newest activity first. Input order does not
 * matter; ties keep the first scan seen.
 */
export function buildSupportDomainOptions(
  scans: readonly SupportScanOption[],
): SupportDomainOption[] {
  const byDomain = new Map<string, SupportDomainOption>();
  for (const scan of scans) {
    const existing = byDomain.get(scan.domain);
    if (!existing) {
      byDomain.set(scan.domain, { domain: scan.domain, scanCount: 1, latest: scan });
      continue;
    }
    existing.scanCount += 1;
    if (Date.parse(scan.createdAt) > Date.parse(existing.latest.createdAt)) {
      existing.latest = scan;
    }
  }
  return [...byDomain.values()].sort(
    (a, b) => Date.parse(b.latest.createdAt) - Date.parse(a.latest.createdAt),
  );
}

/** Scans for one domain (or all when `domain` is null), newest first. */
export function filterSupportScans(
  scans: readonly SupportScanOption[],
  domain: string | null,
): SupportScanOption[] {
  return scans
    .filter((scan) => domain === null || scan.domain === domain)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "11 Dec 2026, 22:58" in Europe/Berlin, identical on server and client. */
export function formatSupportScanStamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const month = MONTHS[Number(get("month")) - 1] ?? "";
  return `${get("day")} ${month} ${get("year")}, ${get("hour")}:${get("minute")}`;
}

export function describeSupportScanStatus(scan: SupportScanOption): string {
  if (scan.status === "completed") {
    return scan.score === null ? "Completed" : `${scan.score}/100`;
  }
  if (scan.status === "failed") return "Failed";
  if (scan.status === "running") return "Running";
  return "Queued";
}
