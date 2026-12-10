/** Files generated into every Headless Transformation Kit ZIP (mirrors src/lib/scanner/fix-pack.ts). */
export const FIX_PACK_FILES = [
  "llms.txt",
  "llms-full.txt",
  "well-known-mcp-server-card.json",
  "well-known-api-catalog.json",
  "mcp-server-starter.ts",
  "markdown-middleware.ts",
  "schema-org.jsonld",
  "robots-ai-patch.txt",
  "AI_IDE_FIX_PROMPT.md",
  "MANIFEST.sha256",
] as const;

export type FixPackDownloadResult =
  | { ok: true; unlockedScanId: string }
  | { ok: false; status: number; error: string };

/**
 * Fetches /api/scan/[id]/fix-pack and saves it as a file. Returns the HTTP
 * status on failure so callers can open the OTP modal on 401.
 */
export async function downloadFixPackZip(scanId: string, domain: string): Promise<FixPackDownloadResult> {
  try {
    const res = await fetch(`/api/scan/${scanId}/fix-pack`, { credentials: "same-origin" });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, status: res.status, error: data.error || "Unable to download Headless Kit ZIP." };
    }
    const unlockedScanId =
      res.headers.get("X-Parsory-Unlocked-Scan-Id")?.trim() || scanId;
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `parsory-headless-kit-${domain}.zip`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    // Give the browser a beat to start the download before releasing the blob.
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    return { ok: true, unlockedScanId };
  } catch {
    return { ok: false, status: 0, error: "Network error while downloading the Headless Kit ZIP." };
  }
}
