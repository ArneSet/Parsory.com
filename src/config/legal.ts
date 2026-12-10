/**
 * Central statutory legal, business entity, and tax configuration for Parsory.com.
 *
 * Legal baseline: December 2026 (Germany / EU).
 * - Impressum: § 5 DDG (Digitale-Dienste-Gesetz)
 * - Editorial responsibility: § 18 Abs. 2 MStV (Medienstaatsvertrag)
 * - Terminal storage / cookies: § 25 TDDDG + DSGVO (GDPR)
 * - Consumer dispute notice: § 36 VSBG (NO repealed EU ODR/OS link)
 * - Small business VAT regime: § 19 UStG (0% VAT)
 *
 * SECURITY RULE: Never store, hardcode, or expose a personal German Steuernummer.
 */

export const LEGAL_POLICY_VERSION = "2026-12-01";

export const LEGAL_ENTITY = {
  brandName: "Parsory",
  productLine: "Parsory.com — An Orchspire Product",
  domain: "parsory.com",
  websiteUrl: "https://parsory.com",
  legalFormDe: "Einzelunternehmen",
  legalFormEn: "Sole Proprietorship (Einzelunternehmen, registered in Germany)",
  ownerName: "Arne Setkewitz",
  street: "Hönower Straße 189",
  postalCode: "12623",
  city: "Berlin",
  countryDe: "Deutschland",
  countryEn: "Germany",
  phoneDisplay: "+49 177 4858753",
  phoneHref: "tel:+491774858753",
  emailPrimary: "service@parsory.com",
  emailSupport: "support@parsory.com",
  emailSecondary: "info@parsory.com",
  taxRegimeDe: "Kleinunternehmer gemäß § 19 UStG",
  taxRegimeEn: "Small Business Regulation pursuant to § 19 UStG (Germany)",
  vatNoticeDe: "Endpreis – gemäß § 19 UStG wird keine Umsatzsteuer berechnet.",
  vatNoticeEn: "Final price — no VAT charged pursuant to § 19 UStG.",
  vatNoticeBilingual:
    "Final price — no VAT charged pursuant to § 19 UStG (Endpreis – gemäß § 19 UStG wird keine Umsatzsteuer berechnet).",
  invoiceVatFooter:
    "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet (VAT exempt under German Small Business Regulation § 19 UStG).",
  supervisoryAuthority: {
    name: "Berliner Beauftragte für Datenschutz und Informationsfreiheit",
    street: "Alt-Moabit 59-61",
    postalCity: "10555 Berlin",
    country: "Deutschland",
    website: "https://www.datenschutz-berlin.de",
  },
} as const;

/**
 * Returns the optional German VAT ID (§ 27a UStG) from public runtime env.
 * Returns null when unset/blank so the Impressum and invoices cleanly omit it
 * until issued by BZSt.
 */
export function getVatId(
  source: Record<string, string | undefined> = process.env,
): string | null {
  const raw = (source.NEXT_PUBLIC_VAT_ID ?? source.PUBLIC_VAT_ID ?? "").trim();
  return raw.length > 0 ? raw : null;
}

export function getFormattedSupplierAddress(lang: "de" | "en" = "de"): string {
  const country = lang === "de" ? LEGAL_ENTITY.countryDe : LEGAL_ENTITY.countryEn;
  return `${LEGAL_ENTITY.ownerName} (${LEGAL_ENTITY.brandName}), ${LEGAL_ENTITY.street}, ${LEGAL_ENTITY.postalCode} ${LEGAL_ENTITY.city}, ${country}`;
}

export const LEGAL_ROUTES = {
  impressum: "/impressum",
  legalNotice: "/legal-notice",
  imprint: "/imprint",
  datenschutz: "/datenschutz",
  privacy: "/privacy",
  agb: "/agb",
  terms: "/terms",
  widerruf: "/widerruf",
  withdrawal: "/withdrawal",
  kuendigen: "/kuendigen",
  cancelSubscription: "/cancel-subscription",
  pricing: "/pricing",
  support: "/support",
} as const;
