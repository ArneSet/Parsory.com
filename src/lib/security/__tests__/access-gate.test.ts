import { describe, expect, it } from "vitest";
import { validateRuntimeEnv } from "@/lib/env";
import {
  createAccessGateCookieValue,
  createEmailAccessGateCookieValue,
  isAccessGateEnabled,
  isAccessGateExemptPath,
  isEmailWhitelistedForAccessGate,
  matchAccessGateCode,
  parseAccessGateAllowedEmails,
  parseAccessGateCodes,
  sanitizeAccessNextPath,
  verifyAccessGateCookie,
} from "@/lib/security/access-gate";

const BASE_SECRET = "a".repeat(64);

describe("Private Beta Access Gate security", () => {
  it("stays disabled by default and parses comma/newline separated invite codes", () => {
    expect(isAccessGateEnabled({})).toBe(false);
    expect(isAccessGateEnabled({ ACCESS_GATE_ENABLED: "false" })).toBe(false);
    expect(isAccessGateEnabled({ ACCESS_GATE_ENABLED: "true" })).toBe(true);

    expect(
      parseAccessGateCodes({
        ACCESS_GATE_CODES: "arne-master-01, beta-guest-02;\nshort\n beta-guest-02 ",
      }),
    ).toEqual(["arne-master-01", "beta-guest-02"]);
  });

  it("matches valid codes in constant time and rejects invalid/empty inputs", () => {
    const envSource = {
      ACCESS_GATE_ENABLED: "true",
      ACCESS_GATE_CODES: "arne-prod-key-99,friend-invite-42",
      SESSION_SECRET: BASE_SECRET,
    };

    expect(matchAccessGateCode("arne-prod-key-99", envSource)).toBe("arne-prod-key-99");
    expect(matchAccessGateCode("  friend-invite-42  ", envSource)).toBe("friend-invite-42");
    expect(matchAccessGateCode("wrong-code-123", envSource)).toBeNull();
    expect(matchAccessGateCode("", envSource)).toBeNull();
    expect(matchAccessGateCode(null, envSource)).toBeNull();
  });

  it("issues signed cookies and immediately revokes a single removed invite code without affecting others", () => {
    const initialEnv = {
      ACCESS_GATE_ENABLED: "true",
      ACCESS_GATE_CODES: "owner-master-key,guest-beta-01",
      SESSION_SECRET: BASE_SECRET,
    };

    const ownerCookie = createAccessGateCookieValue("owner-master-key", initialEnv);
    const guestCookie = createAccessGateCookieValue("guest-beta-01", initialEnv);

    expect(verifyAccessGateCookie(ownerCookie, initialEnv)).toBe(true);
    expect(verifyAccessGateCookie(guestCookie, initialEnv)).toBe(true);
    expect(verifyAccessGateCookie(`${ownerCookie}tampered`, initialEnv)).toBe(false);
    expect(verifyAccessGateCookie("v1.0000000000000000.forged", initialEnv)).toBe(false);

    // Revoke only guest-beta-01
    const rotatedEnv = {
      ...initialEnv,
      ACCESS_GATE_CODES: "owner-master-key",
    };

    expect(verifyAccessGateCookie(ownerCookie, rotatedEnv)).toBe(true);
    expect(verifyAccessGateCookie(guestCookie, rotatedEnv)).toBe(false);
  });

  it("keeps health, Stripe webhooks, robots, and statutory DE legal notices exempt while gating app/API routes", () => {
    // Must stay exempt
    expect(isAccessGateExemptPath("/api/health")).toBe(true);
    expect(isAccessGateExemptPath("/api/webhooks/stripe")).toBe(true);
    expect(isAccessGateExemptPath("/access")).toBe(true);
    expect(isAccessGateExemptPath("/api/access/unlock")).toBe(true);
    expect(isAccessGateExemptPath("/api/access/request-code")).toBe(true);
    expect(isAccessGateExemptPath("/api/access/verify-code")).toBe(true);
    expect(isAccessGateExemptPath("/robots.txt")).toBe(true);
    expect(isAccessGateExemptPath("/impressum")).toBe(true);
    expect(isAccessGateExemptPath("/datenschutz")).toBe(true);
    expect(isAccessGateExemptPath("/brand/icons/favicon-32.png")).toBe(true);
    expect(isAccessGateExemptPath("/_next/static/chunks/app.js")).toBe(true);

    // Must remain protected
    expect(isAccessGateExemptPath("/")).toBe(false);
    expect(isAccessGateExemptPath("/pricing")).toBe(false);
    expect(isAccessGateExemptPath("/dashboard")).toBe(false);
    expect(isAccessGateExemptPath("/api/scan")).toBe(false);
    expect(isAccessGateExemptPath("/api/v1/scan")).toBe(false);
    expect(isAccessGateExemptPath("/api/billing/checkout")).toBe(false);
  });

  it("prevents open redirects and redirect loops via sanitizeAccessNextPath", () => {
    expect(sanitizeAccessNextPath("/pricing")).toBe("/pricing");
    expect(sanitizeAccessNextPath("/scan/123?tab=dom")).toBe("/scan/123?tab=dom");
    expect(sanitizeAccessNextPath("https://evil.example")).toBe("/");
    expect(sanitizeAccessNextPath("//evil.example/phish")).toBe("/");
    expect(sanitizeAccessNextPath("/\\evil.example")).toBe("/");
    expect(sanitizeAccessNextPath("/access")).toBe("/");
    expect(sanitizeAccessNextPath("/access?next=/")).toBe("/");
  });

  it("enforces fail-closed runtime env rules for gated production & Stripe test-mode guard", () => {
    const baseProd = {
      NODE_ENV: "production",
      APP_ENV: "production",
      DATABASE_URL: "postgresql://parsory:secret@postgres:5432/parsory_prod",
      REDIS_URL: "redis://:secret@redis:6379",
      SESSION_SECRET: BASE_SECRET,
      RESEND_API_KEY: "re_live_example",
      STRIPE_WEBHOOK_SECRET: "whsec_example",
    };

    // Gate ON without codes -> ERROR (fail-closed)
    const missingCodes = validateRuntimeEnv({
      ...baseProd,
      ACCESS_GATE_ENABLED: "true",
      ACCESS_GATE_CODES: "",
    });
    expect(missingCodes.ok).toBe(false);
    expect(missingCodes.errors.some((e) => e.includes("ACCESS_GATE_CODES"))).toBe(true);

    // Public prod + sk_test_ -> ERROR (never allow public test billing)
    const publicTestStripe = validateRuntimeEnv({
      ...baseProd,
      ACCESS_GATE_ENABLED: "false",
      STRIPE_SECRET_KEY: "sk_test_123456",
      STRIPE_ALLOW_TEST_IN_PRIVATE_PROD: "true",
    });
    expect(publicTestStripe.ok).toBe(false);
    expect(publicTestStripe.errors.some((e) => e.includes("sk_test_"))).toBe(true);

    // Private gated prod + email whitelist ONLY (no static codes) + sk_test_ -> OK with warning
    const emailWhitelistOnly = validateRuntimeEnv({
      ...baseProd,
      ACCESS_GATE_ENABLED: "true",
      ACCESS_GATE_ALLOWED_EMAILS: "arne@parsory.com, *@orchspire.com",
      STRIPE_SECRET_KEY: "sk_test_123456",
      STRIPE_ALLOW_TEST_IN_PRIVATE_PROD: "true",
    });
    expect(emailWhitelistOnly.ok).toBe(true);

    // Private gated prod + explicit opt-in + sk_test_ -> OK with warning
    const privateGatedTestStripe = validateRuntimeEnv({
      ...baseProd,
      ACCESS_GATE_ENABLED: "true",
      ACCESS_GATE_CODES: "arne-owner-code-2026",
      STRIPE_SECRET_KEY: "sk_test_123456",
      STRIPE_ALLOW_TEST_IN_PRIVATE_PROD: "true",
    });
    expect(privateGatedTestStripe.ok).toBe(true);
    expect(privateGatedTestStripe.warnings.some((w) => w.includes("sk_test_"))).toBe(true);
  });

  it("supports email whitelists (exact + domain wildcard) and instant per-email revocation", () => {
    const initialEnv = {
      ACCESS_GATE_ENABLED: "true",
      ACCESS_GATE_ALLOWED_EMAILS: "Arne@Parsory.com, guest@example.de; *@orchspire.com, invalid-entry",
      SESSION_SECRET: BASE_SECRET,
    };

    expect(parseAccessGateAllowedEmails(initialEnv)).toEqual([
      "arne@parsory.com",
      "guest@example.de",
      "*@orchspire.com",
    ]);

    expect(isEmailWhitelistedForAccessGate("ARNE@parsory.com", initialEnv)).toBe(true);
    expect(isEmailWhitelistedForAccessGate("team@orchspire.com", initialEnv)).toBe(true);
    expect(isEmailWhitelistedForAccessGate("stranger@evil.com", initialEnv)).toBe(false);

    const arneCookie = createEmailAccessGateCookieValue("arne@parsory.com", initialEnv);
    const guestCookie = createEmailAccessGateCookieValue("guest@example.de", initialEnv);
    const domainCookie = createEmailAccessGateCookieValue("qa@orchspire.com", initialEnv);

    expect(verifyAccessGateCookie(arneCookie, initialEnv)).toBe(true);
    expect(verifyAccessGateCookie(guestCookie, initialEnv)).toBe(true);
    expect(verifyAccessGateCookie(domainCookie, initialEnv)).toBe(true);
    expect(verifyAccessGateCookie(`${guestCookie}x`, initialEnv)).toBe(false);

    // Revoke guest@example.de only
    const updatedEnv = {
      ...initialEnv,
      ACCESS_GATE_ALLOWED_EMAILS: "arne@parsory.com, *@orchspire.com",
    };

    expect(verifyAccessGateCookie(arneCookie, updatedEnv)).toBe(true);
    expect(verifyAccessGateCookie(domainCookie, updatedEnv)).toBe(true);
    expect(verifyAccessGateCookie(guestCookie, updatedEnv)).toBe(false);
  });
});
