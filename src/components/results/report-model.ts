/**
 * Pure view-model helpers for the scan report workbench. No React, no DOM:
 * everything here is unit-tested and safe to call during SSR.
 */
import type { CheckCategory, FilterMode, MachineOutputJson, ScanCheck } from "@/types/scan";

export type Tone = "pass" | "info" | "warn" | "fail" | "neutral";

/** Mark + text colors per tone. Signal Mint is reserved for "pass". */
export const TONE_COLORS: Record<Tone, { accent: string; ink: string }> = {
  pass: { accent: "#34D399", ink: "#34D399" },
  info: { accent: "#6A5CFF", ink: "#A9A1FF" },
  warn: { accent: "#FF8A3D", ink: "#FF8A3D" },
  fail: { accent: "#F43F5E", ink: "#FB7185" },
  neutral: { accent: "#7D8597", ink: "#9BA3B3" },
};

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * "17.1%", "100%", "<0.1%": one decimal everywhere (integers drop the ".0"),
 * so neighbouring shares never contradict each other through mixed rounding.
 */
export function formatPercent(fraction: number): string {
  if (!Number.isFinite(fraction) || fraction <= 0) return "0%";
  const pct = clamp01(fraction) * 100;
  if (pct < 0.1) return "<0.1%";
  if (pct > 99.9 && pct < 100) return ">99.9%";
  const rounded = Math.round(pct * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

/** "47 ms", "1.24 s". */
export function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
}

/* -------------------------------------------------------------------------- */
/* SSR vs. hydrated reality                                                    */
/* -------------------------------------------------------------------------- */

export interface SsrReality {
  /** Text characters in the raw HTTP response (what curl / non-JS crawlers get). */
  rawChars: number;
  /** Text characters after Chromium executed the page's JavaScript. */
  renderedChars: number;
  /** 0..1 share of the hydrated text already present in the raw HTML. */
  retention: number;
  /** 0..1 share of the hydrated text that only exists after JavaScript runs. */
  jsOnlyShare: number;
  /** Mirrors the scanner's SSR check: >= 65% pass, >= 25% warn, else fail. */
  verdict: "pass" | "warn" | "fail";
  /** Under half the text survives without JavaScript. */
  blindSpot: boolean;
}

export function readSsrReality(telemetry: Partial<MachineOutputJson["telemetry"]> | null | undefined): SsrReality | null {
  if (!telemetry) return null;
  const raw = finiteOrNull(telemetry.rawTextLength);
  const rendered = finiteOrNull(telemetry.renderedTextLength);
  const ratio = finiteOrNull(telemetry.ssrRetentionRatio);
  if (raw === null || rendered === null || ratio === null) return null;

  const rawChars = Math.max(0, Math.round(raw));
  const renderedChars = Math.max(0, Math.round(rendered));
  const retention = clamp01(ratio);
  const nearlyEmpty = rawChars < 50 && renderedChars < 50;
  const verdict = nearlyEmpty || retention < 0.25 ? "fail" : retention < 0.65 ? "warn" : "pass";
  return {
    rawChars,
    renderedChars,
    retention,
    jsOnlyShare: 1 - retention,
    verdict,
    blindSpot: !nearlyEmpty && retention < 0.5,
  };
}

/* -------------------------------------------------------------------------- */
/* Telemetry ribbon                                                            */
/* -------------------------------------------------------------------------- */

const HTTP_REASONS: Record<number, string> = {
  200: "OK",
  201: "Created",
  202: "Accepted",
  203: "Non-Authoritative",
  204: "No Content",
  206: "Partial Content",
  301: "Moved Permanently",
  302: "Found",
  303: "See Other",
  304: "Not Modified",
  307: "Temporary Redirect",
  308: "Permanent Redirect",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  408: "Request Timeout",
  410: "Gone",
  429: "Too Many Requests",
  451: "Unavailable",
  500: "Server Error",
  502: "Bad Gateway",
  503: "Unavailable",
  504: "Gateway Timeout",
};

/** "200 OK", "503 Unavailable", "599". */
export function httpStatusLabel(status: number): string {
  if (!Number.isFinite(status) || status <= 0) return "—";
  const reason = HTTP_REASONS[status];
  return reason ? `${status} ${reason}` : String(status);
}

export function httpStatusTone(status: number): Tone {
  if (status >= 200 && status < 300) return "pass";
  if (status >= 300 && status < 400) return "info";
  if (status >= 400) return "fail";
  return "neutral";
}

/* -------------------------------------------------------------------------- */
/* Blockers                                                                    */
/* -------------------------------------------------------------------------- */

export function pointsLost(check: Pick<ScanCheck, "score" | "maxScore">): number {
  return Math.max(0, check.maxScore - check.score);
}

/** Failing / warning checks, costliest first (stable within ties). */
export function topBlockers(checks: readonly ScanCheck[] | null | undefined, limit = 3): ScanCheck[] {
  return (checks ?? [])
    .map((check, index) => ({ check, index }))
    .filter(({ check }) => check.status !== "pass" && pointsLost(check) > 0)
    .sort((a, b) => pointsLost(b.check) - pointsLost(a.check) || a.index - b.index)
    .slice(0, limit)
    .map(({ check }) => check);
}

/* -------------------------------------------------------------------------- */
/* Report lenses (the scan-focus slider, reused as a workbench lens)           */
/* -------------------------------------------------------------------------- */

export const REPORT_LENSES: Record<FilterMode, { label: string; summary: string }> = {
  full: {
    label: "Full Analysis",
    summary: "Executive overview: top fixes, DOM map, signals, machine output and the full audit.",
  },
  dom: {
    label: "DOM & Structure",
    summary: "The semantic skeleton agents navigate, with the rendering and landmark checks.",
  },
  signals: {
    label: "Content Signals",
    summary: "How clearly the rendered text reads: signals, entities and the agent digest.",
  },
  agent: {
    label: "Agent View",
    summary: "Exactly what agents receive: digest, llms.txt, raw JSON, crawler policy and badge.",
  },
};

/** Audit categories a lens narrows the check list to (null = every check). */
export const LENS_CHECK_CATEGORIES: Record<FilterMode, readonly CheckCategory[] | null> = {
  full: null,
  dom: ["semantics", "rendering"],
  signals: null,
  agent: null,
};

export function isFilterMode(value: unknown): value is FilterMode {
  return value === "full" || value === "dom" || value === "signals" || value === "agent";
}

/* -------------------------------------------------------------------------- */
/* Agent digest                                                                */
/* -------------------------------------------------------------------------- */

export interface DigestHeading {
  level: 1 | 2 | 3;
  text: string;
}

/** H1-H3 outline with whitespace collapsed and empty headings dropped. */
export function digestOutline(headings: MachineOutputJson["headings"] | null | undefined, limit = 40): DigestHeading[] {
  const outline: DigestHeading[] = [];
  for (const heading of headings ?? []) {
    const level = heading?.level;
    const text = typeof heading?.text === "string" ? heading.text.replace(/\s+/g, " ").trim() : "";
    if ((level === 1 || level === 2 || level === 3) && text) outline.push({ level, text });
    if (outline.length >= limit) break;
  }
  return outline;
}

/** Plain-markdown rendering of the digest (what the Copy action puts on the clipboard). */
export function digestToMarkdown(output: MachineOutputJson): string {
  const lines: string[] = [`# ${output.title?.trim() || output.domain}`];
  if (output.description?.trim()) lines.push("", `> ${output.description.trim()}`);
  lines.push("", `URL: ${output.url}`);
  if (output.summaryExcerpt?.trim()) lines.push("", "## Summary", "", output.summaryExcerpt.trim());

  const outline = digestOutline(output.headings);
  if (outline.length > 0) {
    lines.push("", "## Outline", "");
    for (const heading of outline) lines.push(`${"  ".repeat(heading.level - 1)}- H${heading.level} ${heading.text}`);
  }
  if (output.keyLinks?.length) {
    lines.push("", "## Key links", "");
    for (const link of output.keyLinks) lines.push(`- [${link.label}](${link.href})`);
  }
  if (output.schemaTypes?.length) lines.push("", "## Schema.org types", "", output.schemaTypes.join(", "));
  return lines.join("\n");
}
