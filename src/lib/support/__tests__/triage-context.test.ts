import { describe, expect, it } from "vitest";
import {
  buildSupportCustomerAckHtml,
  buildSupportCustomerAckText,
  buildSupportFounderAlertHtml,
  buildSupportFounderAlertText,
  type SupportTicketEmailPayload,
} from "@/lib/support/email";
import {
  buildStripeCheckoutSearchUrl,
  buildStripeCustomerDashboardUrl,
  buildStripeSubscriptionDashboardUrl,
  formatDurationCompact,
  formatSubscriptionStatusLabel,
  resolveStripeDashboardMode,
  summarizeUserAgent,
  type SupportTriageContext,
} from "@/lib/support/triage-context";
import {
  describePriorityReasons,
  sanitizeInternalPath,
} from "@/lib/support/validation";

describe("Support Triage Context Helpers (GDPR Data Minimization & URL Safety)", () => {
  it("reduces raw User-Agent strings to coarse browser/OS labels without versions or fingerprints", () => {
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.86 Safari/537.36",
      ),
    ).toBe("Chrome · Windows");
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.51",
      ),
    ).toBe("Edge · Windows");
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("Safari · iOS");
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:132.0) Gecko/20100101 Firefox/132.0",
      ),
    ).toBe("Firefox · macOS");
    expect(summarizeUserAgent("")).toBeNull();
    expect(summarizeUserAgent(null)).toBeNull();
  });

  it("builds Stripe dashboard URLs in test vs live mode and rejects malformed IDs", () => {
    expect(resolveStripeDashboardMode("sk_test_123")).toBe("test");
    expect(resolveStripeDashboardMode("sk_live_123")).toBe("live");
    expect(resolveStripeDashboardMode("")).toBeNull();

    expect(buildStripeCustomerDashboardUrl("cus_R9abc12345", "test")).toBe(
      "https://dashboard.stripe.com/test/customers/cus_R9abc12345",
    );
    expect(buildStripeCustomerDashboardUrl("cus_R9abc12345", "live")).toBe(
      "https://dashboard.stripe.com/customers/cus_R9abc12345",
    );
    expect(buildStripeCustomerDashboardUrl("cus_evil/../admin", "live")).toBeNull();
    expect(buildStripeCustomerDashboardUrl("javascript:alert(1)", "live")).toBeNull();

    expect(buildStripeSubscriptionDashboardUrl("sub_1QxAbcDef99", "test")).toBe(
      "https://dashboard.stripe.com/test/subscriptions/sub_1QxAbcDef99",
    );
    expect(buildStripeSubscriptionDashboardUrl("not_a_sub", "test")).toBeNull();

    expect(buildStripeCheckoutSearchUrl("cs_test_a1b2c3d4e5f6", "live")).toBe(
      "https://dashboard.stripe.com/test/search?query=cs_test_a1b2c3d4e5f6",
    );
    expect(buildStripeCheckoutSearchUrl("cs_live_a1b2c3d4e5f6", "test")).toBe(
      "https://dashboard.stripe.com/search?query=cs_live_a1b2c3d4e5f6",
    );
    expect(buildStripeCheckoutSearchUrl("cs_evil_123", "live")).toBeNull();
  });

  it("sanitizes internal source paths and strips query strings, hashes, and external origins", () => {
    expect(sanitizeInternalPath("/pricing?ref=abc&token=secret#plans")).toBe("/pricing");
    expect(sanitizeInternalPath("/scan/4f93c95d-2d73-4a7e-9a51-0c1d2e3f4a5b")).toBe(
      "/scan/4f93c95d-2d73-4a7e-9a51-0c1d2e3f4a5b",
    );
    expect(sanitizeInternalPath("https://evil.example/phish")).toBeUndefined();
    expect(sanitizeInternalPath("//evil.example/phish")).toBeUndefined();
    expect(sanitizeInternalPath("/pricing\\..\\etc")).toBeUndefined();
    expect(sanitizeInternalPath("")).toBeUndefined();
  });

  it("explains priority reasons and formats scan duration & subscription statuses", () => {
    expect(describePriorityReasons("billing", "pro")).toEqual([
      "Billing & Invoices category",
      "Pro Continuous subscriber",
    ]);
    expect(describePriorityReasons("cancellation", "free")).toEqual([
      "Statutory cancellation (§ 312k BGB)",
    ]);
    expect(describePriorityReasons("scanner", "free")).toEqual([]);

    expect(formatDurationCompact(420)).toBe("420 ms");
    expect(formatDurationCompact(3480)).toBe("3.5 s");
    expect(formatSubscriptionStatusLabel("active", true)).toBe(
      "Active (cancels at period end)",
    );
    expect(formatSubscriptionStatusLabel("past_due", false)).toBe(
      "Past due (payment failed)",
    );
  });
});

describe("Founder Triage Alert Rendering (Verified vs Unverified Guest)", () => {
  const verifiedTriage: SupportTriageContext = {
    sessionVerified: true,
    unverifiedAccountMatch: null,
    priorityReasons: ["Billing & Invoices category", "Pro Continuous subscriber"],
    account: {
      createdAtIso: "2026-10-01T10:00:00.000Z",
      lastLoginAtIso: "2026-12-13T09:15:00.000Z",
      plan: "pro",
      auditPassCredits: 2,
      subscriptionStatus: "active",
      subscriptionPeriodEndIso: "2027-01-01T10:00:00.000Z",
      cancelAtPeriodEnd: true,
      monitoredDomainsCount: 3,
      stripeMode: "test",
      stripeCustomerId: "cus_Test123456",
      stripeCustomerUrl: "https://dashboard.stripe.com/test/customers/cus_Test123456",
      stripeSubscriptionId: "sub_Test987654",
      stripeSubscriptionUrl: "https://dashboard.stripe.com/test/subscriptions/sub_Test987654",
    },
    recentCheckouts: [
      {
        tier: "pro_monthly",
        tierLabel: "Pro Continuous (18,95 €/mo)",
        createdAtIso: "2026-12-01T10:00:00.000Z",
        stripeSessionId: "cs_test_a1b2c3d4e5f6g7h8",
        stripeSessionUrl: "https://dashboard.stripe.com/test/search?query=cs_test_a1b2c3d4e5f6g7h8",
      },
    ],
    affectedScan: {
      id: "4f93c95d-2d73-40a6-b4ea-57e8230b88ad",
      domain: "socialnoob.com",
      targetUrl: "https://socialnoob.com/pricing",
      status: "failed",
      filterMode: "full",
      agentReadabilityScore: null,
      metadataIntegrityScore: null,
      errorMessage: "HTTP 403 WAF challenge <script>alert(1)</script>",
      durationMs: 2840,
      deepUnlocked: false,
      createdAtIso: "2026-12-13T09:10:00.000Z",
      completedAtIso: null,
      reportUrl: "https://parsory.com/scan/4f93c95d-2d73-40a6-b4ea-57e8230b88ad",
    },
    recentScans: [
      {
        id: "4f93c95d-2d73-40a6-b4ea-57e8230b88ad",
        domain: "socialnoob.com",
        status: "failed",
        agentReadabilityScore: null,
        metadataIntegrityScore: null,
        errorMessage: "HTTP 403 WAF challenge",
        deepUnlocked: false,
        createdAtIso: "2026-12-13T09:10:00.000Z",
        reportUrl: "https://parsory.com/scan/4f93c95d-2d73-40a6-b4ea-57e8230b88ad",
      },
      {
        id: "11111111-2222-4333-8444-555555555555",
        domain: "parsory.com",
        status: "completed",
        agentReadabilityScore: 96,
        metadataIntegrityScore: 98,
        errorMessage: null,
        deepUnlocked: true,
        createdAtIso: "2026-12-12T14:00:00.000Z",
        reportUrl: "https://parsory.com/scan/11111111-2222-4333-8444-555555555555",
      },
    ],
    priorTickets: [
      {
        ticketCode: "PRS-20261210-AB12",
        category: "scanner",
        status: "resolved",
        subject: "Earlier TLS check",
        createdAtIso: "2026-12-10T11:00:00.000Z",
      },
    ],
    latestCancellation: {
      terminationType: "ordinary",
      status: "scheduled",
      effectiveEndDateIso: "2027-01-01T10:00:00.000Z",
      requestedEndDate: null,
      createdAtIso: "2026-12-12T18:00:00.000Z",
    },
    assistant: {
      topicId: "scanner-failed-tls-waf",
      topicTitle: "Scan failed with 403 / WAF or TLS error",
      topicUrl: "https://parsory.com/support?topic=scanner-failed-tls-waf",
      lastQuery: "Why did my scan fail with 403 <img src=x>?",
    },
    origin: {
      sourcePath: "/pricing",
      locale: "en",
      clientSummary: "Chrome · Windows",
    },
  };

  const payload: SupportTicketEmailPayload = {
    ticketCode: "PRS-20261213-TRG1",
    email: "owner@socialnoob.com",
    category: "billing",
    priority: "high",
    accountTier: "pro",
    auditPassCredits: 2,
    subject: "Scan failed and invoice check",
    message: "Please check my 403 scan error and upcoming renewal.",
    domainOrUrl: "socialnoob.com",
    scanId: "4f93c95d-2d73-40a6-b4ea-57e8230b88ad",
    assistantTopicId: "scanner-failed-tls-waf",
    locale: "en",
    createdAtIso: "2026-12-13T09:30:00.000Z",
    triage: verifiedTriage,
  };

  it("renders full verified triage dossier with Stripe links, scan errors, prior tickets, and strict XSS escaping", () => {
    const html = buildSupportFounderAlertHtml(payload);
    expect(html).toContain("VERIFIED SESSION");
    expect(html).toContain("Billing &amp; Invoices category · Pro Continuous subscriber");
    expect(html).toContain("https://dashboard.stripe.com/test/customers/cus_Test123456");
    expect(html).toContain("https://dashboard.stripe.com/test/subscriptions/sub_Test987654");
    expect(html).toContain("https://dashboard.stripe.com/test/search?query=cs_test_a1b2c3d4e5f6g7h8");
    expect(html).toContain("Active (cancels at period end)");
    expect(html).toContain("HTTP 403 WAF challenge &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x>");
    expect(html).toContain("PRS-20261210-AB12");
    expect(html).toContain("https://parsory.com/support?topic=scanner-failed-tls-waf");
    expect(html).toContain("Page: /pricing · Locale: EN · Client: Chrome · Windows");
    expect(html).toContain("Ordinary (scheduled)");

    const text = buildSupportFounderAlertText(payload);
    expect(text).toContain("Priority Why : Billing & Invoices category | Pro Continuous subscriber");
    expect(text).toContain("https://dashboard.stripe.com/test/customers/cus_Test123456");
    expect(text).toContain("Scan Error     : HTTP 403 WAF challenge <script>alert(1)</script>");
    expect(text).toContain("PRS-20261210-AB12");

    // Customer ack must never expose internal triage details
    const ackHtml = buildSupportCustomerAckHtml(payload);
    const ackText = buildSupportCustomerAckText(payload);
    expect(ackHtml).not.toContain("cus_Test123456");
    expect(ackHtml).not.toContain("PRS-20261210-AB12");
    expect(ackText).not.toContain("cus_Test123456");
  });

  it("warns on unverified guest matching an existing account and omits all private billing/scan history", () => {
    const unverifiedPayload: SupportTicketEmailPayload = {
      ...payload,
      triage: {
        sessionVerified: false,
        unverifiedAccountMatch: "pro",
        priorityReasons: ["Billing & Invoices category", "Pro Continuous subscriber"],
        account: null,
        recentCheckouts: [],
        affectedScan: null,
        recentScans: [],
        priorTickets: [],
        latestCancellation: null,
        assistant: {
          topicId: null,
          topicTitle: null,
          topicUrl: null,
          lastQuery: "Can you cancel my account?",
        },
        origin: {
          sourcePath: "/support",
          locale: "en",
          clientSummary: "Safari · iOS",
        },
      },
    };

    const html = buildSupportFounderAlertHtml(unverifiedPayload);
    expect(html).toContain("UNVERIFIED GUEST");
    expect(html).toContain("Verify ownership before disclosing account details");
    expect(html).not.toContain("Account &amp; Billing Triage");
    expect(html).not.toContain("cus_Test123456");
    expect(html).not.toContain("Recent Account Scans");
    expect(html).not.toContain("Prior Tickets");

    const text = buildSupportFounderAlertText(unverifiedPayload);
    expect(text).toContain("(UNVERIFIED guest)");
    expect(text).toContain("Account/Stripe/scan history omitted");
    expect(text).not.toContain("cus_Test123456");
  });
});
