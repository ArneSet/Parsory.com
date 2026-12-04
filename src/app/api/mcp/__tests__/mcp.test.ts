import { describe, expect, it, vi, beforeEach } from "vitest";

const authenticateApiKeyMock = vi.fn();
const checkRateLimitMock = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  authenticateApiKey: (...args: unknown[]) => authenticateApiKeyMock(...args),
}));

vi.mock("@/lib/redis", () => ({
  checkRateLimit: (...args: unknown[]) => checkRateLimitMock(...args),
}));

import { POST, GET } from "../route";

function makeRpcRequest(body: unknown, authHeader?: string): Request {
  return new Request("https://parsory.com/api/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authHeader ? { Authorization: authHeader } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("Pro Native Remote MCP Server (POST /api/mcp)", () => {
  beforeEach(() => {
    authenticateApiKeyMock.mockReset();
    checkRateLimitMock.mockReset();
    checkRateLimitMock.mockResolvedValue({
      allowed: true,
      remaining: 59,
      retryAfterSeconds: 0,
    });
  });

  it("advertises streamable-http server discovery on GET", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      server: string;
      transport: string;
      tools: string[];
    };
    expect(json.server).toBe("parsory");
    expect(json.transport).toBe("streamable-http");
    expect(json.tools).toEqual([
      "parsory_audit_url",
      "parsory_get_report",
      "parsory_generate_headless_kit",
    ]);
  });

  it("rejects unauthenticated requests with 401 and JSON-RPC -32001", async () => {
    authenticateApiKeyMock.mockResolvedValue(null);
    const res = await POST(makeRpcRequest({ jsonrpc: "2.0", id: 1, method: "ping" }));
    expect(res.status).toBe(401);
    const json = (await res.json()) as { error: { code: number } };
    expect(json.error.code).toBe(-32001);
  });

  it("rejects Free-tier callers with 402 and JSON-RPC -32002", async () => {
    authenticateApiKeyMock.mockResolvedValue({
      apiKeyId: "key-free",
      user: { id: "user-free", email: "free@example.com", plan: "free" },
    });
    const res = await POST(
      makeRpcRequest({ jsonrpc: "2.0", id: 1, method: "tools/list" }, "Bearer prs_live_free"),
    );
    expect(res.status).toBe(402);
    const json = (await res.json()) as { error: { code: number; message: string } };
    expect(json.error.code).toBe(-32002);
    expect(json.error.message).toContain("18.95");
  });

  it("handles initialize, notifications/initialized, ping, tools/list, and unknown methods for Pro users", async () => {
    authenticateApiKeyMock.mockResolvedValue({
      apiKeyId: "key-pro",
      user: { id: "user-pro", email: "pro@example.com", plan: "pro" },
    });

    const initRes = await POST(
      makeRpcRequest({ jsonrpc: "2.0", id: 1, method: "initialize" }, "Bearer prs_live_pro"),
    );
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as {
      result: { protocolVersion: string; serverInfo: { name: string } };
    };
    expect(initJson.result.protocolVersion).toBe("2025-03-26");
    expect(initJson.result.serverInfo.name).toBe("parsory");

    const notifRes = await POST(
      makeRpcRequest(
        { jsonrpc: "2.0", method: "notifications/initialized" },
        "Bearer prs_live_pro",
      ),
    );
    expect(notifRes.status).toBe(202);
    expect(await notifRes.text()).toBe("");

    const pingRes = await POST(
      makeRpcRequest({ jsonrpc: "2.0", id: 2, method: "ping" }, "Bearer prs_live_pro"),
    );
    expect(pingRes.status).toBe(200);
    expect(await pingRes.json()).toEqual({ jsonrpc: "2.0", id: 2, result: {} });

    const listRes = await POST(
      makeRpcRequest({ jsonrpc: "2.0", id: 3, method: "tools/list" }, "Bearer prs_live_pro"),
    );
    const listJson = (await listRes.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    expect(listJson.result.tools.map((t) => t.name)).toEqual([
      "parsory_audit_url",
      "parsory_get_report",
      "parsory_generate_headless_kit",
    ]);

    const unknownRes = await POST(
      makeRpcRequest(
        { jsonrpc: "2.0", id: 4, method: "resources/secret" },
        "Bearer prs_live_pro",
      ),
    );
    const unknownJson = (await unknownRes.json()) as { error: { code: number } };
    expect(unknownJson.error.code).toBe(-32601);
  });

  it("blocks SSRF loopback URLs inside parsory_audit_url before touching DB/queue", async () => {
    authenticateApiKeyMock.mockResolvedValue({
      apiKeyId: "key-pro",
      user: { id: "user-pro", email: "pro@example.com", plan: "pro" },
    });

    const res = await POST(
      makeRpcRequest(
        {
          jsonrpc: "2.0",
          id: 9,
          method: "tools/call",
          params: {
            name: "parsory_audit_url",
            arguments: { url: "http://127.0.0.1:8080/admin" },
          },
        },
        "Bearer prs_live_pro",
      ),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      result: { isError?: boolean; content: Array<{ text: string }> };
    };
    expect(json.result.isError).toBe(true);
    expect(json.result.content[0]?.text).toMatch(/loopback|blocked|private|port|invalid/i);
  });
});
