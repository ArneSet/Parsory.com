import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockCheckRateLimit,
  mockGetCurrentUser,
  mockSendAck,
  mockSendAlert,
  mockInsertValues,
  mockInsertReturning,
  mockUpdateSet,
  mockSelectLimit,
} = vi.hoisted(() => ({
  mockCheckRateLimit: vi.fn(),
  mockGetCurrentUser: vi.fn(),
  mockSendAck: vi.fn(),
  mockSendAlert: vi.fn(),
  mockInsertValues: vi.fn(),
  mockInsertReturning: vi.fn(),
  mockUpdateSet: vi.fn(),
  mockSelectLimit: vi.fn(),
}));

vi.mock("@/lib/redis", () => ({
  checkRateLimit: mockCheckRateLimit,
}));

vi.mock("@/lib/auth/session", () => ({
  getClientIp: () => "203.0.113.42",
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock("@/lib/support/email", () => ({
  sendSupportTicketCustomerAckEmail: mockSendAck,
  sendSupportTicketFounderAlertEmail: mockSendAlert,
}));

vi.mock("@/db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: mockSelectLimit,
        }),
      }),
    }),
    insert: () => ({
      values: (vals: unknown) => {
        mockInsertValues(vals);
        return { returning: mockInsertReturning };
      },
    }),
    update: () => ({
      set: (vals: unknown) => {
        mockUpdateSet(vals);
        return { where: vi.fn().mockResolvedValue(undefined) };
      },
    }),
  }),
}));

import { POST } from "../route";

function makeRequest(body: unknown): Request {
  return new Request("https://parsory.com/api/support/tickets", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Vitest/1.0",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/support/tickets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    mockGetCurrentUser.mockResolvedValue(null);
    mockSelectLimit.mockResolvedValue([]);
    mockInsertReturning.mockResolvedValue([
      { id: "00000000-0000-4000-8000-000000000001", ticketCode: "PRS-20261209-K7M4" },
    ]);
    mockSendAck.mockResolvedValue({ deliveredVia: "dev-console" });
    mockSendAlert.mockResolvedValue({ deliveredVia: "dev-console" });
  });

  it("enforces IP rate limiting with HTTP 429 and Retry-After", async () => {
    mockCheckRateLimit.mockResolvedValueOnce({
      allowed: false,
      retryAfterSeconds: 420,
    });

    const res = await POST(makeRequest({}));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("420");
    expect(mockInsertValues).not.toHaveBeenCalled();
  });

  it("rejects invalid payloads with HTTP 400", async () => {
    const res = await POST(
      makeRequest({
        email: "not-an-email",
        category: "billing",
        subject: "Hi",
        message: "Short",
        privacyAccepted: false,
      }),
    );
    expect(res.status).toBe(400);
    expect(mockInsertValues).not.toHaveBeenCalled();
  });

  it("silently absorbs honeypot spam without touching PostgreSQL or Resend", async () => {
    const res = await POST(
      makeRequest({
        email: "bot@spam.example",
        category: "other",
        subject: "Buy cheap SEO links",
        message: "Automated spam bot message filling every input including hidden website.",
        privacyAccepted: true,
        website: "https://spam-bot.example",
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; ticketCode: string };
    expect(json.ok).toBe(true);
    expect(json.ticketCode).toMatch(/^PRS-\d{8}-/);
    expect(mockInsertValues).not.toHaveBeenCalled();
    expect(mockSendAck).not.toHaveBeenCalled();
    expect(mockSendAlert).not.toHaveBeenCalled();
  });

  it("persists ticket, sends customer ack + founder alert, and prevents account enumeration", async () => {
    mockSelectLimit.mockResolvedValueOnce([
      { id: "user-pro-1", email: "pro@customer.example", plan: "pro", auditPassCredits: 0 },
    ]);

    const res = await POST(
      makeRequest({
        email: "PRO@customer.example",
        category: "scanner",
        subject: "WAF 403 error on my site",
        message: "Scanning my production site returns a 403 challenge after enabling bot fight mode.",
        domainOrUrl: "https://customer.example",
        assistantTopicId: "scanner-failed-tls-waf",
        privacyAccepted: true,
      }),
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.ok).toBe(true);
    expect(json.ticketCode).toBe("PRS-20261209-K7M4");
    expect(json.emailAckDelivered).toBe(true);
    // Anti-enumeration: HTTP response must NEVER leak matched user/tier
    expect(json.accountTier).toBeUndefined();
    expect(json.userId).toBeUndefined();

    // Internal DB record & founder triage alert receive full Pro priority context
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "pro@customer.example",
        accountTier: "pro",
        priority: "high",
        category: "scanner",
        assistantTopicId: "scanner-failed-tls-waf",
      }),
    );
    expect(mockSendAck).toHaveBeenCalledTimes(1);
    expect(mockSendAlert).toHaveBeenCalledTimes(1);
    expect(mockUpdateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        customerAckSentAt: expect.any(Date),
        founderAlertSentAt: expect.any(Date),
      }),
    );
  });
});
