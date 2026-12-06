import { describe, expect, it } from "vitest";
import {
  buildParsoryFallbackDemoScan,
  compileHostedSurface,
  dispatchDomainSurfaceMcp,
  DOMAIN_SURFACE_MCP_TOOLS,
} from "@/lib/surface/compiler";
import type { OpenProtocolSignals, ScanResult } from "@/types/scan";
import {
  buildProtocolMatrix,
  buildSurfacePayloads,
  buildSurfaceSearchPayload,
  readPillars,
  readSurfaceRpcBody,
  stackLabel,
  surfaceEndpoints,
  surfaceStatusFromHttp,
  surfaceToolRequest,
  SURFACE_TOOLS,
} from "../headless-bridge-model";

const ORIGIN = "https://parsory.com";

function demoScan(overrides: Partial<ScanResult> = {}): ScanResult {
  return { ...buildParsoryFallbackDemoScan(), ...overrides };
}

/** A pre-v1.1 row: no pillars, protocols, routes, capabilities or Generative-UI preview. */
function legacyScan(): ScanResult {
  const base = buildParsoryFallbackDemoScan();
  const mo = base.machineOutputJson!;
  return {
    ...base,
    normalizedDomain: "example.com",
    targetUrl: "https://example.com/",
    entities: null,
    machineOutputJson: {
      ...mo,
      domain: "example.com",
      pillars: undefined,
      detectedStack: undefined,
      openProtocols: undefined,
      discoveredRoutes: undefined,
      capabilities: undefined,
      generativeUiPreview: undefined,
      entities: [{ type: "Organization", label: "Example Org", verified: false }],
      telemetry: {
        ttfbMs: 80,
        httpStatus: 200,
        nodeCount: 12,
        tokenEstimate: 40,
        rawTextLength: 120,
        renderedTextLength: 120,
        ssrRetentionRatio: 1,
        wafOrChallengeDetected: false,
        supportsMarkdownAccept: false,
        hasLlmsTxt: false,
        hasLlmsFullTxt: false,
        hasSitemapXml: false,
        hasAgentManifest: false,
      },
    },
  };
}

function toolText(scan: ScanResult, name: string, args: Record<string, unknown> = {}): unknown {
  const { body } = dispatchDomainSurfaceMcp(
    scan,
    { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
    ORIGIN,
  );
  const result = (body as { result: { content: Array<{ text: string }> } }).result;
  return JSON.parse(result.content[0]!.text);
}

describe("hosted surface parity with src/lib/surface/compiler.ts", () => {
  it("lists exactly the tools the hosted surface serves", () => {
    expect(SURFACE_TOOLS.map((tool) => tool.name)).toEqual(DOMAIN_SURFACE_MCP_TOOLS.map((tool) => tool.name));
  });

  it("compiles identical overview, pricing and sections payloads", () => {
    for (const scan of [demoScan(), legacyScan(), demoScan({ machineOutputJson: null })]) {
      const server = compileHostedSurface(scan, ORIGIN);
      const client = buildSurfacePayloads(scan, ORIGIN);
      expect(client.overview).toEqual(server.overviewPayload);
      expect(client.pricing).toEqual(server.pricingPayload);
      expect(client.sections).toEqual(server.sectionsPayload);
    }
  });

  it("keeps the overview key order the server serializes", () => {
    const scan = demoScan();
    expect(Object.keys(buildSurfacePayloads(scan, ORIGIN).overview)).toEqual(
      Object.keys(compileHostedSurface(scan, ORIGIN).overviewPayload),
    );
  });

  it("answers search_content like the live tool", () => {
    for (const scan of [demoScan(), legacyScan()]) {
      for (const query of ["pricing", "  MCP surface ", "x", "nothing-matches-this"]) {
        expect(buildSurfaceSearchPayload(scan, query)).toEqual(toolText(scan, "search_content", { query }));
      }
    }
  });

  it("returns the tool's own error payload for an empty query", () => {
    expect(buildSurfaceSearchPayload(demoScan(), "   ")).toEqual(toolText(demoScan(), "search_content", { query: "   " }));
  });

  it("builds endpoints that match the compiled hostedEndpoints", () => {
    const scan = demoScan();
    const endpoints = surfaceEndpoints(`${ORIGIN}/`, scan.normalizedDomain);
    expect(endpoints).toEqual(compileHostedSurface(scan, ORIGIN).overviewPayload.hostedEndpoints);
  });

  it("emits a JSON-RPC 2.0 tools/call body the surface accepts", () => {
    const { status, body } = dispatchDomainSurfaceMcp(demoScan(), surfaceToolRequest("get_pricing", ""), ORIGIN);
    expect(status).toBe(200);
    expect(readSurfaceRpcBody(body)).toMatchObject({ error: null, payload: { domain: "parsory.com" } });
    expect(surfaceToolRequest("search_content", "  pricing ").params.arguments).toEqual({ query: "pricing" });
  });
});

describe("readSurfaceRpcBody", () => {
  it("surfaces JSON-RPC errors", () => {
    expect(readSurfaceRpcBody({ jsonrpc: "2.0", id: null, error: { code: -32002, message: "Pro required" } }).error).toBe(
      "Pro required",
    );
  });

  it("flags tool errors and keeps plain-text output", () => {
    const toolError = { result: { content: [{ type: "text", text: '{"error":"Bad query"}' }], isError: true } };
    expect(readSurfaceRpcBody(toolError)).toEqual({ payload: { error: "Bad query" }, error: "Bad query" });
    expect(readSurfaceRpcBody({ result: { content: [{ type: "text", text: "plain" }] } })).toEqual({
      payload: "plain",
      error: null,
    });
    expect(readSurfaceRpcBody(null).error).toBe("Empty response body.");
  });
});

describe("surfaceStatusFromHttp", () => {
  it("maps the probe statuses", () => {
    expect(surfaceStatusFromHttp(200)).toBe("live");
    expect(surfaceStatusFromHttp(402)).toBe("pro-required");
    expect(surfaceStatusFromHttp(404)).toBe("no-scan");
    expect(surfaceStatusFromHttp(401)).toBe("unavailable");
    expect(surfaceStatusFromHttp(500)).toBe("unavailable");
  });
});

describe("buildProtocolMatrix", () => {
  const protocols: OpenProtocolSignals = {
    hasMcpServerCard: false,
    hasLegacyMcpJson: true,
    hasAgentCard: false,
    hasApiCatalog: false,
    hasAgentSkills: true,
    hasOpenApiSpec: true,
    hasAgentLinkHeaders: true,
    agentLinkRelations: ["api-catalog", "service-desc", "describedby", "service-doc", "extra"],
    contentSignal: { present: true, raw: "search=yes, ai-train=no", search: "yes", aiTrain: "no" },
    hasWebMcp: false,
    hasPotentialActions: true,
    commerceProtocols: [],
  };

  it("grades every v1.1 signal and keeps commerce neutral", () => {
    const matrix = buildProtocolMatrix(protocols, { supportsMarkdownAccept: true });
    const byId = Object.fromEntries(matrix.rows.map((row) => [row.id, row]));
    expect(matrix.rows).toHaveLength(8);
    expect(matrix.legacy).toBe(false);
    expect(byId["content-signal"]).toMatchObject({ state: "found", detail: "search=yes, ai-train=no" });
    expect(byId.markdown?.state).toBe("found");
    expect(byId["link-headers"]?.detail).toBe("api-catalog, service-desc, describedby, service-doc");
    expect(byId["server-card"]?.state).toBe("partial");
    expect(byId["api-catalog"]?.state).toBe("partial");
    expect(byId["agent-skills"]?.state).toBe("found");
    expect(byId.actions).toMatchObject({ state: "found", detail: "Schema.org PotentialAction" });
    expect(byId.commerce?.state).toBe("optional");
    expect(matrix).toMatchObject({ scored: 7, found: 5, partial: 2 });
  });

  it("lists commerce protocols when present", () => {
    const matrix = buildProtocolMatrix({ ...protocols, commerceProtocols: ["x402", "ACP"] }, null);
    expect(matrix.rows.find((row) => row.id === "commerce")).toMatchObject({ state: "found", detail: "x402, ACP" });
  });

  it("never claims a missing signal for pre-v1.1 scans", () => {
    const matrix = buildProtocolMatrix(undefined, legacyScan().machineOutputJson?.telemetry);
    const states = Object.fromEntries(matrix.rows.map((row) => [row.id, row.state]));
    expect(matrix.legacy).toBe(true);
    expect(states).toEqual({
      "content-signal": "unmeasured",
      markdown: "missing",
      "link-headers": "unmeasured",
      "server-card": "unmeasured",
      "api-catalog": "unmeasured",
      "agent-skills": "unmeasured",
      actions: "unmeasured",
      commerce: "unmeasured",
    });
    expect(buildProtocolMatrix(undefined, undefined).rows.every((row) => row.state === "unmeasured")).toBe(true);
  });
});

describe("readPillars and stackLabel", () => {
  it("clamps pillar scores and rejects partial or legacy data", () => {
    expect(readPillars({ perception: 101.4, structure: -3, operability: 64.6 })).toEqual({
      perception: 100,
      structure: 0,
      operability: 65,
    });
    expect(readPillars(undefined)).toBeNull();
    expect(readPillars({ perception: 80, structure: Number.NaN, operability: 10 })).toBeNull();
  });

  it("labels known stacks and ignores unknown values", () => {
    expect(stackLabel("nextjs")).toBe("Next.js");
    expect(stackLabel("static-html")).toBe("Static HTML");
    expect(stackLabel(undefined)).toBeNull();
    expect(stackLabel("svelte-kit")).toBeNull();
  });
});
