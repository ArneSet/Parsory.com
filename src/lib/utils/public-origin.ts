const FALLBACK_ORIGIN = "https://parsory.com";

/** `scheme://host[:port]` of an http(s) URL, or null when it is not one. */
export function normalizeOrigin(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Public origin for copyable snippets (badge embeds, API examples, CI recipes).
 *
 * Call it in Server Components only and pass the string down as a prop. The
 * production image is built without NEXT_PUBLIC_APP_URL, so the variable is
 * not inlined into client bundles: a Client Component reading it would render
 * the fallback in the browser while SSR rendered the runtime value, and React
 * reports that text mismatch as hydration error #418.
 */
export function getPublicAppOrigin(): string {
  return (
    normalizeOrigin(process.env.NEXT_PUBLIC_APP_URL) ??
    normalizeOrigin(process.env.APP_ORIGIN) ??
    FALLBACK_ORIGIN
  );
}
