import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getVatId, LEGAL_ENTITY } from "@/config/legal";
import { validateRuntimeEnv } from "@/lib/env";

describe("2026 German/EU Statutory Legal Compliance", () => {
  it("centralizes verified Berlin Einzelunternehmen & § 19 UStG metadata", () => {
    expect(LEGAL_ENTITY.ownerName).toBe("Arne Setkewitz");
    expect(LEGAL_ENTITY.street).toBe("Hönower Straße 189");
    expect(LEGAL_ENTITY.postalCode).toBe("12623");
    expect(LEGAL_ENTITY.city).toBe("Berlin");
    expect(LEGAL_ENTITY.phoneDisplay).toBe("+49 177 4858753");
    expect(LEGAL_ENTITY.emailPrimary).toBe("service@parsory.com");
    expect(LEGAL_ENTITY.vatNoticeBilingual).toContain("§ 19 UStG");
  });

  it("renders optional § 27a UStG VAT ID only when non-empty", () => {
    expect(getVatId({})).toBeNull();
    expect(getVatId({ NEXT_PUBLIC_VAT_ID: "   " })).toBeNull();
    expect(getVatId({ NEXT_PUBLIC_VAT_ID: "DE123456789" })).toBe("DE123456789");
    expect(getVatId({ PUBLIC_VAT_ID: "DE987654321" })).toBe("DE987654321");
  });

  it("contains zero repealed German/EU statutes (no TMG, RStV, TTDSG, or EU ODR link)", () => {
    const legalDocs = readFileSync(
      path.join(process.cwd(), "src", "components", "legal", "LegalDocuments.tsx"),
      "utf8",
    );
    const legalConfig = readFileSync(
      path.join(process.cwd(), "src", "config", "legal.ts"),
      "utf8",
    );
    const combined = `${legalConfig}\n${legalDocs}`;

    // Required late-2026 statutes present
    expect(legalDocs).toContain("§ 5 DDG");
    expect(legalDocs).toContain("§ 18 Abs. 2 MStV");
    expect(legalDocs).toContain("§ 25 TDDDG");
    expect(legalDocs).toContain("§ 36 VSBG");
    expect(legalDocs).toContain("§ 19 UStG");
    expect(legalDocs).toContain("§ 356 Abs. 4");
    expect(legalDocs).toContain("§ 312k BGB");
    expect(legalDocs).toContain("§§ 327–327u BGB");
    expect(legalDocs).toContain("99,0 %");
    expect(combined).toContain("Berliner Beauftragte für Datenschutz und Informationsfreiheit");

    // Repealed statutes & abolished EU ODR platform strictly absent
    expect(combined).not.toMatch(/§\s*5\s*TMG/i);
    expect(combined).not.toMatch(/§\s*55\s*RStV/i);
    expect(combined).not.toMatch(/\bTTDSG\b/);
    expect(combined).not.toMatch(/ec\.europa\.eu\/consumers\/odr/i);
    expect(combined).not.toMatch(/OS-Plattform/i);
    expect(combined).not.toMatch(/Online-Streitbeilegung/i);
    expect(legalDocs).not.toMatch(/Steuernummer/i);
  });

  it("enforces fail-fast production env validation", () => {
    const badProd = validateRuntimeEnv({
      NODE_ENV: "production",
      APP_ENV: "production",
      DATABASE_URL: "postgresql://parsory:secret@postgres:5432/parsory",
      REDIS_URL: "redis://:secret@redis:6379",
      SESSION_SECRET: "local-dev-session-secret-change-in-staging-and-prod",
      STRIPE_SECRET_KEY: "sk_test_never_allow_in_prod",
    });
    expect(badProd.ok).toBe(false);
    expect(badProd.errors.some((e) => e.includes("SESSION_SECRET"))).toBe(true);
    expect(badProd.errors.some((e) => e.includes("sk_test_"))).toBe(true);

    const goodStaging = validateRuntimeEnv({
      NODE_ENV: "production",
      APP_ENV: "staging",
      DATABASE_URL: "postgresql://parsory:secret@postgres:5432/parsory",
      REDIS_URL: "redis://:secret@redis:6379",
      SESSION_SECRET: "a".repeat(48),
      STRIPE_SECRET_KEY: "sk_test_allowed_in_staging",
    });
    expect(goodStaging.ok).toBe(true);

    const localProdBuild = validateRuntimeEnv({
      NODE_ENV: "production",
      APP_ENV: "development",
      DATABASE_URL: "postgresql://parsory:secret@127.0.0.1:5442/parsory_dev",
      SESSION_SECRET: "local-dev-session-secret-change-in-staging-and-prod",
    });
    expect(localProdBuild.ok).toBe(true);

    // Production with a Stripe key but no webhook secret takes payments it can
    // never fulfil: this must fail the health check (503) instead of warning.
    const prodWithoutWebhookSecret = validateRuntimeEnv({
      NODE_ENV: "production",
      APP_ENV: "production",
      DATABASE_URL: "postgresql://parsory:secret@postgres:5432/parsory",
      REDIS_URL: "redis://:secret@redis:6379",
      SESSION_SECRET: "b".repeat(48),
      STRIPE_SECRET_KEY: "sk_live_configured_without_webhook",
    });
    expect(prodWithoutWebhookSecret.ok).toBe(false);
    expect(
      prodWithoutWebhookSecret.errors.some((e) => e.includes("STRIPE_WEBHOOK_SECRET")),
    ).toBe(true);

    const prodWithWebhookSecret = validateRuntimeEnv({
      NODE_ENV: "production",
      APP_ENV: "production",
      DATABASE_URL: "postgresql://parsory:secret@postgres:5432/parsory",
      REDIS_URL: "redis://:secret@redis:6379",
      SESSION_SECRET: "b".repeat(48),
      STRIPE_SECRET_KEY: "sk_live_configured_with_webhook",
      STRIPE_WEBHOOK_SECRET: "whsec_configured",
    });
    expect(prodWithWebhookSecret.ok).toBe(true);
  });
});
