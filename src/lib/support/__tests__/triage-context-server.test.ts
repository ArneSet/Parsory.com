import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserRow } from "@/db/schema";

const { mockSelect, mockFrom } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  env: {
    stripeSecretKey: "sk_test_mock_key_12345",
  },
}));

vi.mock("@/db", () => ({
  getDb: () => ({
    select: mockSelect,
  }),
}));

import { loadSupportTriageContext } from "@/lib/support/triage-context.server";

function buildQueryResult(result: unknown, shouldReject = false) {
  const promise = shouldReject ? Promise.reject(new Error("db timeout")) : Promise.resolve(result);
  const chain: Record<string, unknown> = {
    where: () => chain,
    orderBy: () => chain,
    limit: () => promise,
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
  };
  return chain;
}

describe("loadSupportTriageContext (Server GDPR Boundary & Resilience)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelect.mockImplementation(() => ({ from: mockFrom }));
  });

  it("never queries account billing, scan history, or tickets for unauthenticated guests", async () => {
    const result = await loadSupportTriageContext({
      currentTicketId: "00000000-0000-4000-8000-000000000010",
      category: "billing",
      accountTier: "pro",
      sessionUser: null,
      ownedScanId: null,
      assistantTopicId: "billing-invoices-vat",
      assistantQuery: "Where is my invoice?",
      sourcePath: "/pricing?token=should-strip",
      locale: "de",
      rawUserAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1",
    });

    expect(mockSelect).not.toHaveBeenCalled();
    expect(result.sessionVerified).toBe(false);
    expect(result.unverifiedAccountMatch).toBe("pro");
    expect(result.account).toBeNull();
    expect(result.recentCheckouts).toEqual([]);
    expect(result.recentScans).toEqual([]);
    expect(result.priorTickets).toEqual([]);
    expect(result.latestCancellation).toBeNull();
    expect(result.priorityReasons).toEqual([
      "Billing & Invoices category",
      "Pro Continuous subscriber",
    ]);
    expect(result.assistant.topicTitle).toBeTruthy();
    expect(result.assistant.topicUrl).toBe(
      "https://parsory.com/support?topic=billing-invoices-vat&lang=de",
    );
    expect(result.assistant.lastQuery).toBe("Where is my invoice?");
    expect(result.origin).toEqual({
      sourcePath: "/pricing",
      locale: "de",
      clientSummary: "Safari · iOS",
    });
  });

  it("loads full account triage dossier for signed-in users and degrades gracefully on optional query failure", async () => {
    const user: UserRow = {
      id: "user-verified-1",
      email: "founder@socialnoob.com",
      plan: "pro",
      stripeCustomerId: "cus_Verified123",
      stripeSubscriptionId: "sub_Verified456",
      stripeSubscriptionStatus: "active",
      subscriptionCurrentPeriodEnd: new Date("2027-01-13T10:00:00.000Z"),
      cancelAtPeriodEnd: true,
      auditPassCredits: 2,
      createdAt: new Date("2026-10-01T08:00:00.000Z"),
      lastLoginAt: new Date("2026-12-13T09:00:00.000Z"),
    };

    const callOrder = [
      // 1. affectedScan
      buildQueryResult([
        {
          id: "4f93c95d-2d73-40a6-b4ea-57e8230b88ad",
          domain: "socialnoob.com",
          targetUrl: "https://socialnoob.com/",
          status: "failed",
          filterMode: "full",
          agentReadabilityScore: null,
          metadataIntegrityScore: null,
          errorMessage: "HTTP 403 WAF challenge",
          durationMs: 1450,
          deepUnlocked: false,
          createdAt: new Date("2026-12-13T08:45:00.000Z"),
          completedAt: null,
        },
      ]),
      // 2. projects
      buildQueryResult([{ id: "proj-1" }, { id: "proj-2" }]),
      // 3. checkouts
      buildQueryResult([
        {
          tier: "pro_monthly",
          stripeCheckoutSessionId: "cs_test_1234567890abcdef",
          createdAt: new Date("2026-12-01T10:00:00.000Z"),
        },
      ]),
      // 4. recentScans (simulate failure to verify graceful degradation)
      buildQueryResult([], true),
      // 5. priorTickets
      buildQueryResult([
        {
          ticketCode: "PRS-20261211-AAAA",
          category: "scanner",
          status: "resolved",
          subject: "Old scan question",
          createdAt: new Date("2026-12-11T10:00:00.000Z"),
        },
      ]),
      // 6. cancellations
      buildQueryResult([
        {
          terminationType: "ordinary",
          status: "scheduled",
          effectiveEndDate: new Date("2027-01-13T10:00:00.000Z"),
          requestedEndDate: null,
          createdAt: new Date("2026-12-12T12:00:00.000Z"),
        },
      ]),
    ];

    let idx = 0;
    mockFrom.mockImplementation(() => callOrder[idx++] ?? buildQueryResult([]));

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await loadSupportTriageContext({
      currentTicketId: "00000000-0000-4000-8000-000000000011",
      category: "scanner",
      accountTier: "pro",
      sessionUser: user,
      ownedScanId: "4f93c95d-2d73-40a6-b4ea-57e8230b88ad",
      assistantTopicId: "scanner-failed-tls-waf",
      assistantQuery: "Why did Cloudflare block the scan?",
      sourcePath: "/dashboard",
      locale: "en",
      rawUserAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    });
    warnSpy.mockRestore();

    expect(result.sessionVerified).toBe(true);
    expect(result.unverifiedAccountMatch).toBeNull();
    expect(result.account).toMatchObject({
      plan: "pro",
      auditPassCredits: 2,
      monitoredDomainsCount: 2,
      stripeMode: "test",
      stripeCustomerId: "cus_Verified123",
      stripeCustomerUrl: "https://dashboard.stripe.com/test/customers/cus_Verified123",
      stripeSubscriptionUrl:
        "https://dashboard.stripe.com/test/subscriptions/sub_Verified456",
      cancelAtPeriodEnd: true,
    });
    expect(result.recentCheckouts).toHaveLength(1);
    expect(result.recentCheckouts[0]?.stripeSessionUrl).toBe(
      "https://dashboard.stripe.com/test/search?query=cs_test_1234567890abcdef",
    );
    expect(result.affectedScan?.errorMessage).toBe("HTTP 403 WAF challenge");
    expect(result.recentScans).toEqual([]); // degraded cleanly on rejected query
    expect(result.priorTickets).toHaveLength(1);
    expect(result.latestCancellation?.status).toBe("scheduled");
    expect(result.origin.clientSummary).toBe("Chrome · Windows");
  });
});
