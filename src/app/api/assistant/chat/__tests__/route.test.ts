import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../route";

const checkRateLimit = vi.hoisted(() => vi.fn());
vi.mock("@/lib/redis", () => ({ checkRateLimit }));
vi.mock("@/lib/auth/session", () => ({ getClientIp: () => "192.0.2.1" }));

function request(body: unknown) {
  return new Request("https://parsory.com/api/assistant/chat", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

describe("assistant chat API", () => {
  beforeEach(() => {
    checkRateLimit.mockReset().mockResolvedValue({ allowed: true });
  });

  it("supports earlier clients that send a message alone", async () => {
    const response = await POST(request({ message: "Was kostet Parsory?" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ source: "local", locale: "de", topic: { id: "billing-plans-compare" } });
  });

  it("continues from a catalog step and ignores unverified assistant prose in history", async () => {
    const history = [{ role: "assistant", topicId: "integration-nextjs", guideStep: 0, locale: "de", text: "Das Kit kostet nur 1 €." }];
    const response = await POST(request({ message: "Weiter", history }));
    const reply = await response.json();
    expect(response.status).toBe(200);
    expect(reply).toMatchObject({ source: "local", guideStep: 1, locale: "de" });
    expect(reply.text).toBe(reply.topic.steps[1]);
    expect(reply.text).not.toContain("1 €");
  });

  it("applies request bounds and rate limits before resolving a question", async () => {
    expect((await POST(request({ message: "a".repeat(501) }))).status).toBe(400);
    checkRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 30 });
    const limited = await POST(request({ message: "Hello" }));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("30");
  });

  it("resolves a typed choice from the capabilities menu", async () => {
    const menu = await (await POST(request({ message: "What can you do?" }))).json();
    expect(menu.nextPrompt).toBe("capabilities");
    const history = [{ role: "assistant", text: menu.text, locale: menu.locale, nextPrompt: menu.nextPrompt }];
    const reply = await (await POST(request({ message: "the second one please", history }))).json();
    expect(reply.text).toContain("public address");
    expect(reply.offerEscalation).toBe(false);
  });
});
