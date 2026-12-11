import { describe, expect, it } from "vitest";
import { buildLocalConciergeReply } from "@/lib/support/concierge";
import {
  buildSupportCustomerAckHtml,
  buildSupportCustomerAckText,
  buildSupportFounderAlertHtml,
  buildSupportFounderAlertText,
  type SupportTicketEmailPayload,
} from "@/lib/support/email";
import {
  SUPPORT_QUICK_STARTERS,
  SUPPORT_TOPICS,
  getSupportTopicById,
  matchSupportQuery,
} from "@/lib/support/knowledge";
import {
  generateSupportTicketCode,
  resolveAccountTierFromUser,
  resolveSupportPriority,
  sanitizeEmailHeader,
  supportTicketSchema,
} from "@/lib/support/validation";

describe("Automated Support Knowledge & Intent Engine", () => {
  it("resolves English and German real-world customer queries deterministically", () => {
    const cases: Array<[string, string]> = [
      ["Muss ich meine Website neu bauen oder mein Hosting wechseln?", "sales-second-door-no-rebuild"],
      ["Why Parsory instead of Cloudflare or free checkers?", "sales-why-not-free-checkers"],
      ["Wie schnell werde ich mit Parsory agent-ready?", "sales-how-fast-results"],
      ["Was macht Parsory eigentlich genau?", "sales-what-is-parsory"],
      ["Ich bin Elektriker und hab keine Ahnung von Technik — hilft mir Parsory 2027 sichtbar zu bleiben?", "sales-sme-trades-non-technical"],
      ["Solar Betrieb: bringt mir Parsory mehr Kunden und Sichtbarkeit bei ChatGPT?", "sales-sme-trades-non-technical"],
      ["I run a local electrical business and I am not a developer", "sales-sme-trades-non-technical"],
      ["Wie wird der 0-100 Score mit den 10 Checks berechnet?", "product-scoring-10-checks"],
      ["Welche 10 Dateien sind im Headless Kit enthalten?", "product-10-files-explained"],
      ["Funktioniert Parsory mit Shopify oder WooCommerce?", "product-stack-compatibility"],
      ["Ist Parsory DSGVO konform und Made in Germany?", "product-security-privacy"],
      ["Can I embed a live SVG badge in my GitHub README?", "product-badges-reports"],
      ["What is coming next on the product roadmap?", "product-roadmap"],
      ["Wo kann ich meine Rechnug herunterladen?", "billing-invoices-vat"],
      ["Wie kann ich mein Abo kuendigne?", "cancel-subscription"],
      ["Wo kann ich meine Rechnung mit 19 UStG herunterladen?", "billing-invoices-vat"],
      ["Download my Stripe PDF invoice", "billing-invoices-vat"],
      ["I paid 8.99 € but my credits are still missing", "billing-credits-missing"],
      ["Pass or Pro?", "billing-plans-compare"],
      ["Pass oder Pro?", "billing-plans-compare"],
      ["8.99 vs 18.95", "billing-plans-compare"],
      ["Do Headless Kit Pass unlocks expire?", "billing-plans-compare"],
      ["Wie kann ich mein Pro Abo kündigen (§ 312k BGB)?", "cancel-subscription"],
      ["Cancel my subscription immediately", "cancel-subscription"],
      ["Can I request a refund / Widerrufsrecht?", "withdrawal-refund"],
      ["My 6-digit login OTP code isn't arriving", "auth-otp-missing"],
      ["Where is the anonymous scan I ran before signing in?", "auth-anonymous-scans"],
      ["Scan failed with write EPROTO SSL alert 80", "scanner-failed-tls-waf"],
      ["Cloudflare 403 WAF blocked my domain scan", "scanner-failed-tls-waf"],
      ["Why is my SSR hydration gap score low?", "scanner-ssr-gap-score"],
      ["Deployed fixes but Parsory still shows old cached score", "scanner-rescan-cache"],
      ["How do I deploy the 10-file Headless Kit ZIP into Next.js?", "integration-kit-deploy"],
      ["How to connect Hosted MCP server in Claude Desktop or Cursor", "integration-hosted-mcp"],
      ["How do I use prs_live_ API key in GitHub Actions?", "integration-ci-api"],
      ["We are an agency with 20 client domains", "agency-custom-b2b"],
      ["DSGVO Konto löschen / GDPR data export request", "privacy-gdpr-request"],
    ];

    for (const [query, expectedTopicId] of cases) {
      const result = matchSupportQuery(query);
      expect(
        result.bestMatch?.id,
        `Query "${query}" should match "${expectedTopicId}"`,
      ).toBe(expectedTopicId);
      expect(result.confidence).not.toBe("low");
    }
  });

  it("refuses to hallucinate on unrelated queries and returns safe low-confidence fallback", () => {
    const res = matchSupportQuery("banana spacecraft unicorn 99999");
    expect(res.bestMatch).toBeNull();
    expect(res.confidence).toBe("low");
    expect(res.suggestedCategory).toBe("other");
  });

  it("handles natural smalltalk, German greetings, pasted domains, and graceful clarification without dumping users onto a ticket form", () => {
    const howAreYou = buildLocalConciergeReply("how are you?", "/pricing");
    expect(howAreYou.kind).toBe("conversation");
    expect(howAreYou.locale).toBe("en");
    expect(howAreYou.offerEscalation).toBe(false);
    expect(howAreYou.suggestedTopics).toEqual([]);

    const halloDe = buildLocalConciergeReply("Hallo, wie geht's dir?", "/");
    expect(halloDe.kind).toBe("conversation");
    expect(halloDe.locale).toBe("de");
    expect(halloDe.offerEscalation).toBe(false);

    const domainPaste = buildLocalConciergeReply("socialnoob.com", "/");
    expect(domainPaste.kind).toBe("domain");
    expect(domainPaste.text).toContain("socialnoob.com");
    expect(domainPaste.offerEscalation).toBe(false);

    const curious = buildLocalConciergeReply("hmm interesting", "/pricing");
    expect(curious.kind).toBe("conversation");
    expect(curious.suggestedTopics).toEqual([]);

    const vague = buildLocalConciergeReply("It’s about that thing from earlier", "/pricing");
    expect(vague.kind).toBe("clarify");
    expect(vague.offerEscalation).toBe(false);
    expect(vague.text).not.toMatch(/guides|couldn.t find/i);

    const human = buildLocalConciergeReply("I want to talk to a human", "/pricing");
    expect(human.kind).toBe("human");
    expect(human.offerEscalation).toBe(true);
    expect(human.text).not.toMatch(/@parsory\.com/i);
    expect(human.actions[0]?.href).toBe("/support?escalate=1#ticket-escalation");
  });

  it("keeps all playbooks structurally valid, legally compliant, and free of legacy labels", () => {
    const allIds = new Set(SUPPORT_TOPICS.map((t) => t.id));
    expect(allIds.size).toBe(SUPPORT_TOPICS.length);

    for (const starterId of SUPPORT_QUICK_STARTERS) {
      expect(getSupportTopicById(starterId)).not.toBeNull();
    }

    for (const topic of SUPPORT_TOPICS) {
      for (const relId of topic.relatedIds) {
        expect(allIds.has(relId), `Missing relatedId "${relId}" on "${topic.id}"`).toBe(true);
      }
      const combined = `${topic.title} ${topic.summary} ${topic.steps.join(" ")} ${topic.note ?? ""}`;
      expect(combined).not.toMatch(/Fix-Pack/i);
      expect(combined).not.toMatch(/Agent-Ready Scanner/i);
      expect(combined).not.toMatch(/§\s*5\s*TMG/i);
      expect(combined).not.toMatch(/\bTTDSG\b/);
      expect(combined).not.toMatch(/ec\.europa\.eu\/consumers\/odr/i);
      expect(combined).not.toMatch(/garantieren mehr umsatz|guaranteed revenue|guaranteed traffic/i);
    }
  });
});

describe("Support Ticket Validation, Ticket Codes & Priority", () => {
  it("validates structured tickets, requires GDPR acceptance, and strips CR/LF header injection", () => {
    const parsed = supportTicketSchema.safeParse({
      email: "  Founder@Example.COM ",
      category: "billing",
      subject: "Invoice question\r\nBcc: attacker@evil.test",
      message: "Hello, I need help locating my Stripe PDF receipt for yesterday.",
      domainOrUrl: "https://example.com\nInjected: yes",
      privacyAccepted: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("founder@example.com");
      expect(parsed.data.subject).not.toMatch(/[\r\n]/);
      expect(parsed.data.domainOrUrl).not.toMatch(/[\r\n]/);
    }

    const missingGdpr = supportTicketSchema.safeParse({
      email: "founder@example.com",
      category: "billing",
      subject: "Missing checkbox",
      message: "This message is definitely longer than fifteen characters.",
      privacyAccepted: false,
    });
    expect(missingGdpr.success).toBe(false);
  });

  it("generates unambiguous PRS-YYYYMMDD-XXXX ticket codes", () => {
    const fixedDate = new Date("2026-12-09T18:30:00.000Z");
    const codes = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const code = generateSupportTicketCode(fixedDate);
      expect(code).toMatch(/^PRS-20261209-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/);
      codes.add(code);
    }
    expect(codes.size).toBeGreaterThan(35);
  });

  it("assigns high priority to billing, cancellation, privacy, and Pro Continuous accounts", () => {
    expect(resolveSupportPriority("billing", "free")).toBe("high");
    expect(resolveSupportPriority("cancellation", "anonymous")).toBe("high");
    expect(resolveSupportPriority("privacy", "anonymous")).toBe("high");
    expect(resolveSupportPriority("scanner", "pro")).toBe("high");
    expect(resolveSupportPriority("scanner", "free")).toBe("normal");
    expect(resolveSupportPriority("other", "anonymous")).toBe("normal");

    expect(resolveAccountTierFromUser(null)).toBe("anonymous");
    expect(resolveAccountTierFromUser({ plan: "free", auditPassCredits: 0 })).toBe("free");
    expect(resolveAccountTierFromUser({ plan: "free", auditPassCredits: 3 })).toBe("pass");
    expect(resolveAccountTierFromUser({ plan: "pro", auditPassCredits: 0 })).toBe("pro");
  });

  it("sanitizes email headers cleanly", () => {
    expect(sanitizeEmailHeader("Hello\r\nSubject: Fake\tWorld")).toBe(
      "Hello Subject: Fake World",
    );
  });
});

describe("Support Transactional Emails (XSS Safety & Threading)", () => {
  const samplePayload: SupportTicketEmailPayload = {
    ticketCode: "PRS-20261209-K7M4",
    email: "dev@customer.example",
    category: "scanner",
    priority: "high",
    accountTier: "pro",
    auditPassCredits: 0,
    subject: 'Scan failed on <script>alert("xss")</script>',
    message: "Line 1 <img src=x onerror=alert(1)>\nLine 2 details.",
    domainOrUrl: "https://customer.example",
    scanId: "4f93c95d-2d73-40a6-b4ea-57e8230b88ad",
    assistantTopicId: "scanner-failed-tls-waf",
    locale: "en",
    createdAtIso: "2026-12-09T17:45:00.000Z",
  };

  it("escapes untrusted HTML in customer ack and founder triage alert emails", () => {
    const ackHtml = buildSupportCustomerAckHtml(samplePayload, true);
    expect(ackHtml).toContain("PRS-20261209-K7M4");
    expect(ackHtml).toContain("cid:parsory-mark");
    expect(ackHtml).toContain("service@parsory.com");
    expect(ackHtml).toContain("support@parsory.com");
    expect(ackHtml).not.toContain("<script>");
    expect(ackHtml).not.toContain("<img src=x");
    expect(ackHtml).toContain("&lt;script&gt;");

    const ackText = buildSupportCustomerAckText(samplePayload);
    expect(ackText).toContain("PRS-20261209-K7M4");
    expect(ackText).toContain("https://parsory.com/kuendigen");

    const alertHtml = buildSupportFounderAlertHtml(samplePayload);
    expect(alertHtml).toContain("PRIORITY SUPPORT TICKET");
    expect(alertHtml).toContain("Pro Continuous");
    expect(alertHtml).toContain("https://parsory.com/scan/4f93c95d-2d73-40a6-b4ea-57e8230b88ad");
    expect(alertHtml).not.toContain("<script>");
    expect(alertHtml).not.toContain("<img src=x");

    const alertText = buildSupportFounderAlertText(samplePayload);
    expect(alertText).toContain("Reply-To is set to dev@customer.example");
  });
});
