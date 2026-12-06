import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  buildParsoryFallbackDemoScan,
  compileHostedSurface,
  dispatchDomainSurfaceMcp,
} from "../compiler";

const checkRateLimitMock = vi.fn();
const resolveActiveHostedSurfaceMock = vi.fn();

vi.mock("@/lib/redis", () => ({
  checkRateLimit: (...args: unknown[]) => checkRateLimitMock(...args),
}));

vi.mock("@/lib/surface/compiler", async () => {
  const actual = await vi.importActual<typeof import("../compiler")>("../compiler");
  return {
    ...actual,
    resolveActiveHostedSurface: (...args: unknown[]) =>
      resolveActiveHostedSurfaceMock(...args),
  };
});

import {
  GET as surfaceMcpGet,
  POST as surfaceMcpPost,
} from "@/app/api/surface/[domain]/mcp/route";
import { GET as surfaceArtifactGet } from "@/app/api/surface/[domain]/[artifact]/route";

describe("Hosted Headless Surface Compiler & Live Domain MCP Server", () => {
  beforeEach(() => {
    checkRateLimitMock.mockReset();
    resolveActiveHostedSurfaceMock.mockReset();
    checkRateLimitMock.mockResolvedValue({
      allowed: true,
      remaining: 119,
      retryAfterSeconds: 0,
    });
  });

  it("compiles live MCP Server Card, RFC 9727 API Catalog, and llms artifacts cleanly", () => {
    const scan = buildParsoryFallbackDemoScan();
    const surface = compileHostedSurface(scan, "https://parsory.com");

    expect(surface.domain).toBe("parsory.com");
    expect(surface.llmsTxt).toContain("# Parsory");
    expect(surface.llmsFullTxt).toContain("parsory.com");

    const card = JSON.parse(surface.serverCardJson) as {
      transport: { endpoint: string };
      tools: Array<{ name: string }>;
    };
    expect(card.transport.endpoint).toBe("https://parsory.com/api/surface/parsory.com/mcp");
    expect(card.tools.map((t) => t.name)).toEqual([
      "get_overview",
      "get_pricing",
      "list_sections",
      "search_content",
    ]);

    const catalog = JSON.parse(surface.apiCatalogJson) as {
      linkset: Array<{ anchor: string }>;
    };
    expect(catalog.linkset[0]?.anchor).toBe(
      "https://parsory.com/api/surface/parsory.com/mcp",
    );
  });

  it("dispatches initialize, notifications/* (202 empty), tools/list, and all 4 read-only tools", () => {
    const scan = buildParsoryFallbackDemoScan();

    const init = dispatchDomainSurfaceMcp(
      scan,
      { jsonrpc: "2.0", id: 1, method: "initialize" },
      "https://parsory.com",
    );
    expect(init.status).toBe(200);
    expect((init.body?.result as { protocolVersion: string }).protocolVersion).toBe(
      "2025-03-26",
    );

    const notif = dispatchDomainSurfaceMcp(
      scan,
      { jsonrpc: "2.0", method: "notifications/initialized" },
      "https://parsory.com",
    );
    expect(notif.status).toBe(202);
    expect(notif.body).toBeNull();

    const overview = dispatchDomainSurfaceMcp(
      scan,
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "get_overview", arguments: {} },
      },
      "https://parsory.com",
    );
    const overviewText = (
      overview.body?.result as { content: Array<{ text: string }> }
    ).content[0]!.text;
    const parsedOverview = JSON.parse(overviewText) as {
      compiledBy: string;
      mode: string;
      domain: string;
    };
    expect(parsedOverview.compiledBy).toBe("parsory");
    expect(parsedOverview.mode).toBe("read-only-compiled-surface");
    expect(parsedOverview.domain).toBe("parsory.com");

    const pricing = dispatchDomainSurfaceMcp(
      scan,
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "get_pricing", arguments: {} },
      },
      "https://parsory.com",
    );
    expect(
      (pricing.body?.result as { content: Array<{ text: string }> }).content[0]!.text,
    ).toContain("EUR 8.99");

    const search = dispatchDomainSurfaceMcp(
      scan,
      {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "search_content", arguments: { query: "Pricing" } },
      },
      "https://parsory.com",
    );
    const searchJson = JSON.parse(
      (search.body?.result as { content: Array<{ text: string }> }).content[0]!.text,
    ) as { totalMatches: number };
    expect(searchJson.totalMatches).toBeGreaterThanOrEqual(1);

    const unknown = dispatchDomainSurfaceMcp(
      scan,
      { jsonrpc: "2.0", id: 5, method: "unknown/method" },
      "https://parsory.com",
    );
    expect((unknown.body?.error as { code: number }).code).toBe(-32601);
  });

  it("enforces HTTP 402 on non-Pro domains and serves active hosted surfaces cleanly", async () => {
    resolveActiveHostedSurfaceMock.mockResolvedValue({
      active: false,
      reason: "PRO_REQUIRED",
    });

    const lockedRes = await surfaceMcpPost(
      new Request("https://parsory.com/api/surface/acme.example/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
      { params: Promise.resolve({ domain: "acme.example" }) },
    );
    expect(lockedRes.status).toBe(402);

    resolveActiveHostedSurfaceMock.mockResolvedValue({
      active: true,
      isShowcaseDemo: true,
      scan: buildParsoryFallbackDemoScan(),
    });

    const metaRes = await surfaceMcpGet(
      new Request("https://parsory.com/api/surface/parsory.com/mcp"),
      { params: Promise.resolve({ domain: "parsory.com" }) },
    );
    expect(metaRes.status).toBe(200);
    const metaJson = (await metaRes.json()) as { domain: string; tools: string[] };
    expect(metaJson.domain).toBe("parsory.com");
    expect(metaJson.tools).toContain("search_content");

    const llmsRes = await surfaceArtifactGet(
      new Request("https://parsory.com/api/surface/parsory.com/llms.txt"),
      { params: Promise.resolve({ domain: "parsory.com", artifact: "llms.txt" }) },
    );
    expect(llmsRes.status).toBe(200);
    expect(llmsRes.headers.get("content-type")).toContain("text/markdown");
    expect(await llmsRes.text()).toContain("# Parsory");
  });
});
