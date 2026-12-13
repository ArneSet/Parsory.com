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
  mockResolveOwnedScan,
  mockLoadTriageContext,
} = vi.hoisted(() => ({
  mockCheckRateLimit: vi.fn(),
  mockGetCurrentUser: vi.fn(),
  mockSendAck: vi.fn(),
  mockSendAlert: vi.fn(),
  mockInsertValues: vi.fn(),
  mockInsertReturning: vi.fn(),
  mockUpdateSet: vi.fn(),
  mockSelectLimit: vi.fn(),
  mockResolveOwnedScan: vi.fn(),
  mockLoadTriageContext: vi.fn(),
}));

vi.mock("@/lib/redis", () => ({
  checkRateLimit: mockCheckRateLimit,
}));

vi.mock("@/lib/auth/session", () => ({
  getClientIp: () => "203.0.113.42",
  getCurrentUser: mockGetCurrentUser,
  getAnonToken: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/support/ticket-scans.server", () => ({
  resolveOwnedSupportScan: mockResolveOwnedScan,
}));

vi.mock("@/lib/support/triage-context.server", () => ({
  loadSupportTriageContext: mockLoadTriageContext,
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
    mockResolveOwnedScan.mockResolvedValue(null);
    mockLoadTriageContext.mockResolvedValue({
      sessionVerified: false,
      unverifiedAccountMatch: null,
      priorityReasons: [],
      account: null,
      recentCheckouts: [],
      affectedScan: null,
      recentScans: [],
      priorTickets: [],
      latestCancellation: null,
      assistant: { topicId: null, topicTitle: null, topicUrl: null, lastQuery: null },
      origin: { sourcePath: "/support", locale: "en", clientSummary: "Automated client" },
    });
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

  it("always replies to the signed-in account address, whatever the client sends", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({
      id: "user-pass-1",
      email: "owner@customer.example",
      plan: "free",
      auditPassCredits: 2,
    });

    const res = await POST(
      makeRequest({
        email: "someone-else@elsewhere.example",
        category: "billing",
        subject: "Invoice question",
        message: "Where can I download the PDF invoice for my Headless Kit Pass?",
        privacyAccepted: true,
      }),
    );

    expect(res.status).toBe(201);
    expect(mockInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({ email: "owner@customer.example", userId: "user-pass-1" }),
    );
    expect(mockSendAck).toHaveBeenCalledWith(
      expect.objectContaining({ email: "owner@customer.example" }),
    );
    const json = (await res.json()) as { message: string };
    expect(json.message).toContain("owner@customer.example");
    expect(json.message).not.toContain("elsewhere.example");
  });

  it("keeps an owned scan (filling its domain) and drops a foreign one", async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "owner@customer.example",
      plan: "free",
      auditPassCredits: 0,
    });
    const ownedId = "4f93c95d-2d73-4a7e-9a51-0c1d2e3f4a5b";
    mockResolveOwnedScan.mockResolvedValueOnce({ id: ownedId, domain: "customer.example" });

    const base = {
      email: "owner@customer.example",
      category: "scanner",
      subject: "Score looks wrong",
      message: "The SSR score dropped after a deploy although nothing changed in the markup.",
      privacyAccepted: true,
    };

    await POST(makeRequest({ ...base, scanId: ownedId }));
    expect(mockInsertValues).toHaveBeenLastCalledWith(
      expect.objectContaining({ scanId: ownedId, domainOrUrl: "customer.example" }),
    );

    await POST(makeRequest({ ...base, scanId: "9a9a9a9a-0000-4000-8000-000000000999" }));
    expect(mockInsertValues).toHaveBeenLastCalledWith(
      expect.objectContaining({ scanId: null, domainOrUrl: null }),
    );
    mockGetCurrentUser.mockResolvedValue(null);
  });

  it("attaches internal triage context only to founder alert, never to customer ack or HTTP output", async () => {
    mockGetCurrentUser.mockResolvedValueOnce({
      id: "user-pro-2",
      email: "pro@customer.example",
      plan: "pro",
      auditPassCredits: 0,
    });
    const fakeTriage = {
      sessionVerified: true,
      unverifiedAccountMatch: null,
      priorityReasons: ["Billing & Invoices category", "Pro Continuous subscriber"],
      account: null,
      recentCheckouts: [],
      affectedScan: null,
      recentScans: [],
      priorTickets: [],
      latestCancellation: null,
      assistant: {
        topicId: "billing-invoices-vat",
        topicTitle: "How do I download my § 19 UStG PDF invoice?",
        topicUrl: "https://parsory.com/support?topic=billing-invoices-vat",
        lastQuery: "Where is my invoice?",
      },
      origin: { sourcePath: "/pricing", locale: "en" as const, clientSummary: "Chrome · Windows" },
    };
    mockLoadTriageContext.mockResolvedValueOnce(fakeTriage);

    const res = await POST(
      makeRequest({
        email: "pro@customer.example",
        category: "billing",
        subject: "Invoice missing",
        message: "Cannot find yesterday's PDF receipt in the billing portal.",
        assistantTopicId: "billing-invoices-vat",
        assistantQuery: "Where is my invoice?",
        sourcePath: "/pricing?utm_source=ignored#section",
        privacyAccepted: true,
      }),
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.triage).toBeUndefined();

    expect(mockLoadTriageContext).toHaveBeenCalledWith(
      expect.objectContaining({
        category: "billing",
        accountTier: "pro",
        assistantTopicId: "billing-invoices-vat",
        assistantQuery: "Where is my invoice?",
        sourcePath: "/pricing",
      }),
    );

    // Founder alert receives triage dossier; customer ack must NOT.
    expect(mockSendAlert).toHaveBeenCalledWith(
      expect.objectContaining({ triage: fakeTriage }),
    );
    const ackPayload = mockSendAck.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(ackPayload.triage).toBeUndefined();
  });
});
