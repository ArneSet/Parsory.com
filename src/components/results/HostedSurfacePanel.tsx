"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Play, RadioTower } from "lucide-react";
import { GHOST_BUTTON, INPUT_FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/buttons";
import { CopyButton } from "@/components/ui/CopyButton";
import { HighlightedCode } from "@/components/ui/HighlightedCode";
import { PANEL_CLASS, PanelHeader } from "@/components/ui/panel";
import { tokenize } from "@/components/ui/syntax";
import { cn } from "@/lib/utils/cn";
import type { ScanResult } from "@/types/scan";
import {
  buildSurfacePayloads,
  buildSurfaceSearchPayload,
  cleanSurfaceDomain,
  DEFAULT_SEARCH_QUERY,
  readSurfaceRpcBody,
  SEARCH_QUERY_MAX,
  SHOWCASE_SURFACE_DOMAIN,
  surfaceEndpoints,
  surfaceStatusFromHttp,
  surfaceToolRequest,
  SURFACE_TOOLS,
  type SurfaceStatus,
  type SurfaceToolName,
} from "./headless-bridge-model";
import { formatMs } from "./report-model";

/** In-page anchor of this panel (linked from the Generative-UI lens). */
export const HOSTED_SURFACE_ANCHOR = "hosted-surface";

const STATUS_META: Record<SurfaceStatus, { label: string; ink: string; dot: string; border: string }> = {
  checking: { label: "Checking status…", ink: "#9BA3B3", dot: "#7D8597", border: "rgba(255,255,255,0.1)" },
  live: { label: "Live", ink: "#34D399", dot: "#34D399", border: "rgba(52,211,153,0.35)" },
  "pro-required": { label: "Activates on Pro", ink: "#C4BDFF", dot: "#6A5CFF", border: "rgba(106,92,255,0.4)" },
  "no-scan": { label: "Awaiting a public scan", ink: "#FF8A3D", dot: "#FF8A3D", border: "rgba(255,138,61,0.35)" },
  unavailable: { label: "Status unavailable", ink: "#9BA3B3", dot: "#7D8597", border: "rgba(255,255,255,0.1)" },
};

const ENDPOINT_ROWS = [
  { key: "mcp", label: "MCP endpoint · Streamable HTTP", openable: false },
  { key: "llmsTxt", label: "llms.txt", openable: true },
  { key: "serverCard", label: "MCP Server Card", openable: true },
  { key: "apiCatalog", label: "API Catalog · RFC 9727", openable: true },
] as const;

interface LiveCall {
  target: string;
  tool: SurfaceToolName;
  /** HTTP status; 0 when the request never completed. */
  status: number;
  latencyMs: number;
  payload: unknown;
  error: string | null;
}

interface HostedSurfacePanelProps {
  scan: ScanResult;
  /** Server-resolved public origin (hydration-safe) for endpoint URLs. */
  publicOrigin: string;
  isPro: boolean;
  /** The viewer is on Pro and has this domain as a project, so the surface can be live. */
  hostedByViewer: boolean;
  /** Session or the viewer's projects still loading: stay neutral instead of flashing an upsell. */
  resolving?: boolean;
  monitoring: boolean;
  onUpgrade: () => void;
  onMonitor: () => void;
  className?: string;
}

/** Surface status as a dot + label pill ("Live" pulses gently). */
export function SurfaceStatusPill({
  status,
  showcase = false,
  label,
}: {
  status: SurfaceStatus;
  showcase?: boolean;
  /** Overrides the default label (e.g. "Not hosted yet" for Pro viewers). */
  label?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium"
      style={{ color: meta.ink, borderColor: meta.border }}
    >
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 rounded-full", status === "live" && "animate-pulse motion-reduce:animate-none")}
        style={{ backgroundColor: meta.dot }}
      />
      {label ?? (status === "live" && showcase ? "Live showcase" : meta.label)}
    </span>
  );
}

interface SurfaceStatusOptions {
  /**
   * Probe only where the surface can be live (the showcase, or a domain the
   * viewer hosts): browsers log every 402/404 fetch as a console error, and
   * a report must not reveal whether another customer hosts its domain.
   */
  enabled: boolean;
  /** Status reported without probing. */
  fallback: SurfaceStatus;
  /** Changing it re-probes (e.g. a new scan or a new project). */
  refreshKey?: unknown;
}

/** GET /api/surface/{domain}/mcp answers 200 / 402 / 404: the honest status, never assumed. */
export function useSurfaceStatus(domain: string, { enabled, fallback, refreshKey }: SurfaceStatusOptions): SurfaceStatus {
  const [probed, setProbed] = useState<SurfaceStatus>("checking");
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch(`/api/surface/${encodeURIComponent(domain)}/mcp`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then((res) => setProbed(surfaceStatusFromHttp(res.status)))
      .catch(() => {
        if (!controller.signal.aborted) setProbed("unavailable");
      });
    return () => controller.abort();
  }, [domain, enabled, refreshKey]);
  return enabled ? probed : fallback;
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function prettyJson(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2) ?? "null";
  } catch {
    return String(value);
  }
}

/**
 * The domain's compiled Headless Surface: hosted endpoints, the four
 * read-only MCP tools with the exact payload each one serves (compiled from
 * this scan), and a real JSON-RPC 2.0 call against a live surface. Where the
 * surface can be live (showcase, or hosted by this viewer) the status is
 * probed from the endpoint itself; until then live calls go to the open
 * parsory.com showcase.
 */
export function HostedSurfacePanel({
  scan,
  publicOrigin,
  isPro,
  hostedByViewer,
  resolving = false,
  monitoring,
  onUpgrade,
  onMonitor,
  className,
}: HostedSurfacePanelProps) {
  const idBase = useId();
  const domain = cleanSurfaceDomain(scan.normalizedDomain);
  const isShowcase = domain === SHOWCASE_SURFACE_DOMAIN;
  const origin = publicOrigin.replace(/\/+$/, "");
  const endpoints = surfaceEndpoints(origin, domain);

  // Re-probed once the viewer starts hosting the domain.
  const status = useSurfaceStatus(domain, {
    enabled: isShowcase || (!resolving && hostedByViewer),
    fallback: resolving ? "checking" : "pro-required",
    refreshKey: hostedByViewer,
  });
  const [tool, setTool] = useState<SurfaceToolName>("get_overview");
  const [query, setQuery] = useState(DEFAULT_SEARCH_QUERY);
  const [call, setCall] = useState<LiveCall | null>(null);
  const [running, setRunning] = useState(false);

  const payloads = useMemo(() => buildSurfacePayloads(scan, origin), [scan, origin]);
  const preview =
    tool === "get_overview"
      ? payloads.overview
      : tool === "get_pricing"
        ? payloads.pricing
        : tool === "list_sections"
          ? payloads.sections
          : buildSurfaceSearchPayload(scan, query);
  const previewJson = prettyJson(preview);
  const previewLines = useMemo(() => tokenize(previewJson, "json"), [previewJson]);

  const callJson = call ? prettyJson(call.payload) : "";
  const callLanguage = call !== null && call.payload !== null && typeof call.payload === "object" ? "json" : "plain";
  const callLines = useMemo(() => (callJson ? tokenize(callJson, callLanguage) : []), [callJson, callLanguage]);

  // Until this domain's own surface is live, calls go to the open showcase.
  const target = status === "live" ? domain : SHOWCASE_SURFACE_DOMAIN;
  const targetPath = `/api/surface/${encodeURIComponent(target)}/mcp`;
  const request = surfaceToolRequest(tool, query);
  const requestBody = JSON.stringify(request);
  const curl = `curl -s -X POST ${origin}${targetPath} \\\n  -H "Content-Type: application/json" \\\n  -d ${shellQuote(requestBody)}`;
  const selectedTool = SURFACE_TOOLS.find((item) => item.name === tool) ?? SURFACE_TOOLS[0];
  const queryInvalid = tool === "search_content" && query.trim().length === 0;

  const runLiveCall = async () => {
    if (running || queryInvalid) return;
    setRunning(true);
    const startedAt = performance.now();
    const callTarget = target;
    const callTool = tool;
    try {
      const res = await fetch(`/api/surface/${encodeURIComponent(callTarget)}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
        body: requestBody,
      });
      const text = await res.text();
      const latencyMs = performance.now() - startedAt;
      let body: unknown = text;
      try {
        body = JSON.parse(text);
      } catch {
        // Non-JSON bodies (proxies, gateways) are shown verbatim.
      }
      const read = readSurfaceRpcBody(body);
      setCall({
        target: callTarget,
        tool: callTool,
        status: res.status,
        latencyMs,
        payload: read.payload,
        error: read.error ?? (res.ok ? null : `HTTP ${res.status}`),
      });
    } catch {
      setCall({
        target: callTarget,
        tool: callTool,
        status: 0,
        latencyMs: performance.now() - startedAt,
        payload: null,
        error: "Network error: the request did not complete.",
      });
    } finally {
      setRunning(false);
    }
  };

  const callOk = call !== null && call.status >= 200 && call.status < 300 && !call.error;
  const runLabel = running ? "Calling…" : status === "live" && !isShowcase ? "Run Live Call" : "Run Live Showcase Call";

  return (
    <section
      id={HOSTED_SURFACE_ANCHOR}
      aria-labelledby="hosted-surface-title"
      className={cn(PANEL_CLASS, "scroll-mt-4 overflow-hidden", className)}
    >
      <div className="p-5 pb-4">
        <PanelHeader
          titleId="hosted-surface-title"
          icon={<RadioTower className="h-4 w-4 text-[#9BA3B3]" />}
          title="Hosted Live MCP Surface"
          description={`${domain} compiled into a callable, read-only MCP server and agent manifests. Hosted by Parsory next to any stack.`}
          actions={
            <SurfaceStatusPill
              status={status}
              showcase={isShowcase}
              label={status === "pro-required" && isPro ? "Not hosted yet" : undefined}
            />
          }
        />
      </div>

      {/* Compiled endpoints for this domain */}
      <ul aria-label={`Hosted endpoints for ${domain}`} className="grid gap-px border-t border-white/[0.06] bg-white/[0.06] md:grid-cols-2">
        {ENDPOINT_ROWS.map((row) => {
          const url = endpoints[row.key];
          return (
            <li key={row.key} className="flex min-w-0 items-center justify-between gap-3 bg-[#101018] px-4 py-3">
              <div className="min-w-0">
                <p className="text-[11px] text-[#7D8597]">{row.label}</p>
                <p className="mt-0.5 truncate font-mono text-[12px] text-[#E6E9F5]" title={url}>
                  {url}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {row.openable && status === "live" && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${row.label} (new tab)`}
                    title="Open"
                    className="relative inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-[#E6E9F5] outline-none transition-colors before:absolute before:-inset-x-1 before:-inset-y-[9px] before:content-[''] hover:border-white/20 hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80"
                  >
                    <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </a>
                )}
                <CopyButton iconOnly text={url} label={`Copy ${row.label} URL`} />
              </div>
            </li>
          );
        })}
      </ul>

      {/* Tool console */}
      <div className="border-t border-white/[0.06] p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div role="group" aria-label="Surface MCP tool" className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">
            {SURFACE_TOOLS.map((item) => {
              const active = item.name === tool;
              return (
                <button
                  key={item.name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTool(item.name)}
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center rounded-lg border px-3 font-mono text-[11.5px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80 sm:min-h-8",
                    active
                      ? "border-white/[0.16] bg-[#1C1D2B] text-[#F5F6FA]"
                      : "border-white/[0.07] text-[#9BA3B3] hover:border-white/[0.14] hover:text-[#E6E9F5]",
                  )}
                >
                  {item.name}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#9BA3B3] lg:max-w-sm lg:text-right">{selectedTool.summary}</p>
        </div>

        {tool === "search_content" && (
          <div className="mt-3 flex flex-col gap-1.5 sm:max-w-md">
            <label htmlFor={`${idBase}-query`} className="text-xs font-medium text-[#9BA3B3]">
              Query
            </label>
            <input
              id={`${idBase}-query`}
              type="search"
              value={query}
              maxLength={SEARCH_QUERY_MAX}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void runLiveCall();
                }
              }}
              className={cn(INPUT_FIELD, "h-11 px-3.5 font-mono text-[13px] sm:h-10")}
            />
          </div>
        )}

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {/* Deterministic payload compiled from this scan */}
          <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/[0.06] bg-[#0B0B12] [--code-bg:#0B0B12]">
            <div className="flex min-h-11 items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-2">
              <span className="min-w-0 truncate font-mono text-[11px] text-[#9BA3B3]">
                {tool} &middot; {domain}
              </span>
              <span className="shrink-0 text-[11px] text-[#7D8597]">Compiled from this scan</span>
            </div>
            <pre
              tabIndex={0}
              aria-label={`Compiled ${tool} payload for ${domain}`}
              className="max-h-80 flex-1 overflow-auto py-3 font-mono text-[12px] leading-[1.7] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/70"
            >
              <HighlightedCode code={previewJson} language="json" lines={previewLines} className="px-4" />
            </pre>
          </div>

          {/* Real JSON-RPC 2.0 call */}
          <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/[0.06] bg-[#0B0B12] [--code-bg:#0B0B12]">
            <div className="flex min-h-11 items-center justify-between gap-3 border-b border-white/[0.06] py-2 pl-4 pr-1.5">
              <span className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-[#9BA3B3]">
                <span className="shrink-0 rounded border border-[#6A5CFF]/40 px-1 text-[10px] font-semibold text-[#A9A1FF]">POST</span>
                <span className="truncate" title={`${origin}${targetPath}`}>
                  {targetPath}
                </span>
              </span>
              <CopyButton text={curl} label="cURL" ariaLabel={`Copy cURL command for ${tool}`} />
            </div>
            <div className="border-b border-white/[0.06] px-4 py-3">
              <p className="break-all font-mono text-[11px] leading-relaxed text-[#C9CEDB]">{requestBody}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <button
                  type="button"
                  onClick={() => void runLiveCall()}
                  disabled={running || queryInvalid}
                  className={cn(PRIMARY_BUTTON, "h-10 px-4 text-xs")}
                >
                  {running ? (
                    <span aria-hidden="true" className="parsory-spinner h-3.5 w-3.5" />
                  ) : (
                    <Play aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  {runLabel}
                </button>
                {call && (
                  <span className="parsory-tabular inline-flex items-center gap-2 font-mono text-[11px]">
                    <span
                      className={cn(
                        "rounded border px-1.5 py-0.5 font-semibold",
                        callOk ? "border-[#34D399]/40 text-[#34D399]" : "border-[#F43F5E]/40 text-[#FB7185]",
                      )}
                    >
                      {call.status > 0 ? `HTTP ${call.status}` : "No response"}
                    </span>{" "}
                    <span className="text-[#9BA3B3]">{formatMs(call.latencyMs)} round trip</span>
                  </span>
                )}
              </div>
              {status !== "live" && status !== "checking" && (
                <p className="mt-2 text-[11px] leading-relaxed text-[#7D8597]">
                  {domain}&apos;s own surface is not hosted yet, so this calls the open {SHOWCASE_SURFACE_DOMAIN} showcase.
                </p>
              )}
            </div>
            {call ? (
              <>
                {call.error && (
                  <p role="alert" className="border-b border-white/[0.06] px-4 py-2 text-xs text-[#FB7185]">
                    {call.error}
                  </p>
                )}
                <pre
                  tabIndex={0}
                  aria-label={`Live ${call.tool} response from ${call.target}`}
                  className="max-h-80 flex-1 overflow-auto py-3 font-mono text-[12px] leading-[1.7] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/70"
                >
                  <HighlightedCode code={callJson} language={callLanguage} lines={callLines} className="px-4" />
                </pre>
                <p className="border-t border-white/[0.06] px-4 py-2 font-mono text-[10px] text-[#7D8597]">
                  {call.tool} &middot; {call.target} &middot; result.content[0].text, parsed
                </p>
              </>
            ) : (
              <p className="flex flex-1 items-center px-4 py-6 text-xs leading-relaxed text-[#7D8597]">
                Fires a real JSON-RPC 2.0 request and shows the live response with its round-trip time.
              </p>
            )}
            <p className="sr-only" aria-live="polite">
              {call
                ? call.status > 0
                  ? `Live call to ${call.target} returned HTTP ${call.status} in ${Math.round(call.latencyMs)} milliseconds.`
                  : "Live call failed: no response."
                : ""}
            </p>
          </div>
        </div>
      </div>

      {/* Scope note + activation */}
      <div className="flex flex-col gap-3 border-t border-white/[0.06] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-[#7D8597]">
          Read-only compiled surface &middot; Auto-synced weekly &amp; on every new scan on Pro Continuous
          {status === "no-scan" && " · Serves the latest completed public scan"}
        </p>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {resolving ? null : !isPro ? (
            <>
              <button type="button" onClick={onUpgrade} className={cn(PRIMARY_BUTTON, "h-10 px-4 text-xs")}>
                Launch Hosted Surface &middot; 18.95 €/mo
              </button>
              <span className="text-[11px] text-[#7D8597]">Up to 5 domains, any host</span>
            </>
          ) : status === "pro-required" ? (
            <button type="button" disabled={monitoring} onClick={onMonitor} className={cn(SECONDARY_BUTTON, "h-10 px-4 text-xs")}>
              {monitoring ? "Saving…" : `Monitor ${domain} to go live`}
            </button>
          ) : (
            <Link href="/dashboard?tab=projects" className={cn(GHOST_BUTTON, "h-10 px-4 text-xs")}>
              Manage hosted surfaces
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
