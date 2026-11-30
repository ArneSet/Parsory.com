import type { ScanResult } from "@/types/scan";

type ShareableScan = Pick<ScanResult, "id" | "isPublic" | "targetUrl" | "normalizedDomain">;

/** True for `https://host/` (no path beyond "/", no query string). */
export function isRootUrl(targetUrl: string): boolean {
  try {
    const url = new URL(targetUrl);
    return url.pathname === "/" && url.search === "";
  } catch {
    return false;
  }
}

/**
 * Link that reopens exactly this report. `/domain/<domain>` always shows the
 * latest public scan of a domain, so only public root-URL scans may use it;
 * private scans and deep URLs (e.g. /pricing) share their `/scan/<id>`.
 */
export function resolveShareUrl(scan: ShareableScan, origin: string): string {
  const base = origin.replace(/\/+$/, "");
  return scan.isPublic && isRootUrl(scan.targetUrl)
    ? `${base}/domain/${encodeURIComponent(scan.normalizedDomain)}`
    : `${base}/scan/${scan.id}`;
}
