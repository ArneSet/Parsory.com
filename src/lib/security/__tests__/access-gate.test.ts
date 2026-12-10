import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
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

  it("keeps public showcase, legal, health, and access routes readable while hard-locking functional pages and APIs", () => {
    // Public read-only showcase & statutory legal pages stay readable on GET/HEAD
    expect(isAccessGateExemptPath("/", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/", "HEAD")).toBe(true);
    expect(isAccessGateExemptPath("/pricing", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/api-docs", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/support", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/help", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/api/health", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/access", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/robots.txt", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/impressum", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/datenschutz", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/agb", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/widerruf", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/brand/icons/favicon-32.png", "GET")).toBe(true);
    expect(isAccessGateExemptPath("/_next/static/chunks/app.js", "GET")).toBe(true);

    // Gate unlock + Stripe webhook mutations stay exempt
    expect(isAccessGateExemptPath("/api/webhooks/stripe", "POST")).toBe(true);
    expect(isAccessGateExemptPath("/api/access/unlock", "POST")).toBe(true);
    expect(isAccessGateExemptPath("/api/access/request-code", "POST")).toBe(true);
    expect(isAccessGateExemptPath("/api/access/verify-code", "POST")).toBe(true);

    // Mutations to public showcase routes must still be blocked
    expect(isAccessGateExemptPath("/", "POST")).toBe(false);
    expect(isAccessGateExemptPath("/pricing", "POST")).toBe(false);

    // All interactive app pages & functional APIs must remain hard-locked
    expect(isAccessGateExemptPath("/dashboard", "GET")).toBe(false);
    expect(isAccessGateExemptPath("/scan/123", "GET")).toBe(false);
    expect(isAccessGateExemptPath("/domain/example.com", "GET")).toBe(false);
    expect(isAccessGateExemptPath("/report/123", "GET")).toBe(false);
    expect(isAccessGateExemptPath("/kuendigen", "GET")).toBe(false);
    expect(isAccessGateExemptPath("/api/scan", "POST")).toBe(false);
    expect(isAccessGateExemptPath("/api/v1/scan", "POST")).toBe(false);
    expect(isAccessGateExemptPath("/api/auth/request-otp", "POST")).toBe(false);
    expect(isAccessGateExemptPath("/api/auth/verify-otp", "POST")).toBe(false);
    expect(isAccessGateExemptPath("/api/auth/me", "GET")).toBe(false);
    expect(isAccessGateExemptPath("/api/billing/checkout", "POST")).toBe(false);
    expect(isAccessGateExemptPath("/api/support/tickets", "POST")).toBe(false);
    expect(isAccessGateExemptPath("/api/badge/example.com", "GET")).toBe(false);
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

  it("derives valid v2 email-whitelist smoke-test cookies matching verifyAccessGateCookie", () => {
    const script = readFileSync(
      path.join(process.cwd(), "infra/scripts/smoke-test.sh"),
      "utf8",
    );
    const pyMatch = script.match(/python3 - "\$ENV_FILE" <<'PY'\n([\s\S]*?)\nPY/);
    const pySnippet = pyMatch?.[1];
    expect(pySnippet).toBeDefined();
    if (!pySnippet) return;

    const pythonBin = (() => {
      for (const candidate of ["python3", "python"]) {
        try {
          execFileSync(candidate, ["--version"], { stdio: "ignore" });
          return candidate;
        } catch {
          // try next candidate
        }
      }
      return "python3";
    })();

    const workDir = mkdtempSync(path.join(tmpdir(), "parsory-smoke-test-"));
    try {
      const exactEnvFile = path.join(workDir, ".env.exact");
      writeFileSync(
        exactEnvFile,
        [
          `SESSION_SECRET=${BASE_SECRET}`,
          "ACCESS_GATE_ENABLED=true",
          "ACCESS_GATE_ALLOWED_EMAILS=Tester.One@Example.com, second@example.org",
          "ACCESS_GATE_CODES=",
        ].join("\n") + "\n",
        "utf8",
      );

      const [enabled = "", code = "", cookie = ""] = execFileSync(
        pythonBin,
        ["-c", pySnippet, exactEnvFile],
        { encoding: "utf8" },
      ).split(/\r?\n/);

      expect(enabled).toBe("true");
      expect(code).toBe("");
      expect(cookie.startsWith("v2.")).toBe(true);
      expect(
        verifyAccessGateCookie(cookie, {
          SESSION_SECRET: BASE_SECRET,
          ACCESS_GATE_ALLOWED_EMAILS: "tester.one@example.com,second@example.org",
        }),
      ).toBe(true);

      const wildcardEnvFile = path.join(workDir, ".env.wildcard");
      writeFileSync(
        wildcardEnvFile,
        [
          `SESSION_SECRET=${BASE_SECRET}`,
          "ACCESS_GATE_ENABLED=true",
          "ACCESS_GATE_ALLOWED_EMAILS=*@orchspire.com",
        ].join("\n") + "\n",
        "utf8",
      );

      const [, , wildcardCookie = ""] = execFileSync(
        pythonBin,
        ["-c", pySnippet, wildcardEnvFile],
        { encoding: "utf8" },
      ).split(/\r?\n/);

      expect(wildcardCookie.startsWith("v2.")).toBe(true);
      expect(
        verifyAccessGateCookie(wildcardCookie, {
          SESSION_SECRET: BASE_SECRET,
          ACCESS_GATE_ALLOWED_EMAILS: "*@orchspire.com",
        }),
      ).toBe(true);
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });

  it("unsets empty CI app variables before docker compose in deploy & rollback scripts", () => {
    const requiredUnsets = [
      "ACCESS_GATE_ENABLED",
      "ACCESS_GATE_ALLOWED_EMAILS",
      "ACCESS_GATE_CODES",
      "STRIPE_ALLOW_TEST_IN_PRIVATE_PROD",
      "STRIPE_SECRET_KEY",
      "STRIPE_WEBHOOK_SECRET",
    ];

    for (const relPath of [
      "infra/scripts/deploy-production.sh",
      "infra/scripts/deploy-staging.sh",
      "infra/scripts/rollback.sh",
    ]) {
      const content = readFileSync(path.join(process.cwd(), relPath), "utf8");
      const unsetIdx = content.indexOf("unset \\");
      const composeIdx = content.indexOf("docker compose ");
      expect(unsetIdx, `${relPath} must unset synced vars`).toBeGreaterThan(-1);
      expect(composeIdx, `${relPath} must invoke docker compose`).toBeGreaterThan(unsetIdx);
      const unsetBlock = content.slice(unsetIdx, composeIdx);
      for (const name of requiredUnsets) {
        expect(unsetBlock, `${relPath} must unset ${name}`).toContain(name);
      }
    }
  });
});
