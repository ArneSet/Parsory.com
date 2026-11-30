export function normalizeTargetUrl(rawInput: string): {
  url: URL;
  targetUrl: string;
  normalizedDomain: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error("Please enter a website URL.");
  }

  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error("Invalid URL format. Example: https://example.com");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }

  // Strip fragment for canonical scan URL
  parsed.hash = "";
  const normalizedDomain = normalizeDomain(parsed.hostname);

  return {
    url: parsed,
    targetUrl: parsed.toString(),
    normalizedDomain,
  };
}

export function normalizeDomain(hostOrDomain: string): string {
  const cleaned = hostOrDomain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "")
    .replace(/^www\./, "");

  return cleaned;
}

export function isValidDomainSlug(slug: string): boolean {
  const cleaned = normalizeDomain(slug);
  if (!cleaned || cleaned.length > 253) return false;
  if (cleaned === "localhost" || cleaned.endsWith(".local")) return false;
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(
    cleaned,
  );
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms == null || Number.isNaN(ms)) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatRelativeTime(isoDate: string | null | undefined): string {
  if (!isoDate) return "just now";
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000),
  );
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
