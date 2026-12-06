import { describe, expect, it, vi, beforeEach } from "vitest";

const authenticateApiKeyMock = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  authenticateApiKey: (...args: unknown[]) => authenticateApiKeyMock(...args),
}));

import { POST } from "../route";

describe("Programmatic CI/CD API (POST /api/v1/scan) entitlement guard", () => {
  beforeEach(() => {
    authenticateApiKeyMock.mockReset();
  });

  it("rejects missing/invalid API keys with 401", async () => {
    authenticateApiKeyMock.mockResolvedValue(null);
    const res = await POST(
      new Request("https://parsory.com/api/v1/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "https://example.com" }),
      }),
    );
    expect(res.status).toBe(401);
  });

  it("blocks cancelled/downgraded Pro API keys (plan === free) with 402 PAYMENT_REQUIRED", async () => {
    authenticateApiKeyMock.mockResolvedValue({
      apiKeyId: "key-downgraded",
      user: { id: "user-1", email: "ex-pro@example.com", plan: "free" },
    });
    const res = await POST(
      new Request("https://parsory.com/api/v1/scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer prs_live_downgraded",
        },
        body: JSON.stringify({ url: "https://example.com" }),
      }),
    );
    expect(res.status).toBe(402);
    const json = (await res.json()) as { code: string; error: string };
    expect(json.code).toBe("PAYMENT_REQUIRED");
    expect(json.error).toContain("18.95");
  });
});
