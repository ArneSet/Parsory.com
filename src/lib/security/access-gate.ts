import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

export const ACCESS_GATE_COOKIE_NAME = "parsory_preview_access";
export const ACCESS_GATE_HEADER_NAME = "x-parsory-access-code";
export const ACCESS_GATE_COOKIE_MAX_AGE_SEC = 30 * 24 * 60 * 60; // 30 days
export const NOINDEX_ROBOTS_HEADER = "noindex, nofollow, noarchive";

type EnvSource = Record<string, string | undefined>;

const READ_ONLY_EXEMPT_PATHS = new Set<string>([
  "/",
  "/pricing",
  "/roadmap",
  "/status",
  "/api-docs",
  "/support",
  "/help",
  "/api/health",
  "/access",
  "/robots.txt",
  "/.well-known/security.txt",
  // Statutory German § 5 DDG, DSGVO, PAngV & BGB notices remain reachable
  "/impressum",
  "/legal-notice",
  "/imprint",
  "/datenschutz",
  "/privacy",
  "/agb",
  "/terms",
  "/widerruf",
  "/withdrawal",
  // Static icons & manifest
  "/favicon.ico",
  "/favicon.svg",
  "/apple-touch-icon.png",
  "/safari-pinned-tab.svg",
  "/site.webmanifest",
]);

const MUTATION_EXEMPT_PATHS = new Set<string>([
  "/api/webhooks/stripe",
  "/api/access/unlock",
  "/api/access/lock",
  "/api/access/request-code",
  "/api/access/verify-code",
]);

const PREFIX_EXEMPT_PATHS = ["/_next/static/", "/_next/image/", "/brand/"] as const;

export function isAccessGateEnabled(source: EnvSource = process.env): boolean {
  return (source.ACCESS_GATE_ENABLED ?? "").trim().toLowerCase() === "true";
}

export function parseAccessGateCodes(source: EnvSource = process.env): string[] {
  const raw = source.ACCESS_GATE_CODES ?? "";
  const seen = new Set<string>();
  const codes: string[] = [];

  for (const part of raw.split(/[,;\n\r]+/)) {
    const cleaned = part.trim();
    if (cleaned.length >= 6 && !seen.has(cleaned)) {
      seen.add(cleaned);
      codes.push(cleaned);
    }
  }
  return codes;
}

/**
 * Parses `ACCESS_GATE_ALLOWED_EMAILS` supporting both exact lowercase addresses
 * (`arne@parsory.com`) and domain wildcards (`*@orchspire.com`).
 */
export function parseAccessGateAllowedEmails(
  source: EnvSource = process.env,
): string[] {
  const raw = source.ACCESS_GATE_ALLOWED_EMAILS ?? "";
  const seen = new Set<string>();
  const entries: string[] = [];

  for (const part of raw.split(/[,;\n\r]+/)) {
    const cleaned = part.trim().toLowerCase();
    if (!cleaned || seen.has(cleaned)) continue;
    const isWildcard = /^\*@[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned);
    const isExact = /^[^\s@]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned);
    if (isWildcard || isExact) {
      seen.add(cleaned);
      entries.push(cleaned);
    }
  }
  return entries;
}

export function isEmailWhitelistedForAccessGate(
  email: string | null | undefined,
  source: EnvSource = process.env,
): boolean {
  const normalized = (email ?? "").trim().toLowerCase();
  if (!normalized || !normalized.includes("@") || normalized.length > 254) {
    return false;
  }

  const allowed = parseAccessGateAllowedEmails(source);
  if (allowed.length === 0) return false;

  const atIndex = normalized.lastIndexOf("@");
  const domain = normalized.slice(atIndex + 1);

  for (const entry of allowed) {
    if (entry.startsWith("*@")) {
      if (domain === entry.slice(2)) return true;
    } else if (entry === normalized) {
      return true;
    }
  }

  return false;
}

function getSigningSecret(source: EnvSource = process.env): string {
  return (source.SESSION_SECRET ?? env.sessionSecret).trim();
}

function sha256Buf(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function computePreviewOtpRedisKey(email: string): string {
  const normalized = email.trim().toLowerCase();
  const digest = createHash("sha256")
    .update(`preview-otp:${normalized}`, "utf8")
    .digest("hex");
  return `parsory:access:otp:${digest}`;
}

export function computeAccessCodeId(code: string): string {
  return createHash("sha256")
    .update(`parsory-access-id:${code}`, "utf8")
    .digest("hex")
    .slice(0, 16);
}

function signCodeId(codeId: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`parsory-preview-v1:${codeId}`, "utf8")
    .digest("base64url");
}

function signWhitelistedEmail(normalizedEmail: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`parsory-preview-email-v2:${normalizedEmail}`, "utf8")
    .digest("base64url");
}

/**
 * Constant-time verification of a raw invite code against all active `ACCESS_GATE_CODES`.
 * Iterates all configured codes without short-circuiting to avoid timing side-channels.
 */
export function matchAccessGateCode(
  candidate: string | null | undefined,
  source: EnvSource = process.env,
): string | null {
  const normalized = (candidate ?? "").trim();
  if (!normalized || normalized.length > 256) return null;

  const activeCodes = parseAccessGateCodes(source);
  if (activeCodes.length === 0) return null;

  const candidateDigest = sha256Buf(normalized);
  let matched: string | null = null;

  for (const configured of activeCodes) {
    const configuredDigest = sha256Buf(configured);
    if (timingSafeEqual(candidateDigest, configuredDigest)) {
      matched = configured;
    }
  }

  return matched;
}

/**
 * Creates a stateless, per-code revocable HMAC-SHA256 cookie token (`v1`).
 */
export function createAccessGateCookieValue(
  validCode: string,
  source: EnvSource = process.env,
): string {
  const codeId = computeAccessCodeId(validCode);
  const sig = signCodeId(codeId, getSigningSecret(source));
  return `v1.${codeId}.${sig}`;
}

/**
 * Creates a stateless, per-email revocable HMAC-SHA256 cookie token (`v2`).
 * Removing an email (or wildcard domain) from `ACCESS_GATE_ALLOWED_EMAILS`
 * immediately revokes sessions issued for that email.
 */
export function createEmailAccessGateCookieValue(
  email: string,
  source: EnvSource = process.env,
): string {
  const normalized = email.trim().toLowerCase();
  const encodedEmail = Buffer.from(normalized, "utf8").toString("base64url");
  const sig = signWhitelistedEmail(normalized, getSigningSecret(source));
  return `v2.${encodedEmail}.${sig}`;
}

export function verifyAccessGateCookie(
  cookieValue: string | null | undefined,
  source: EnvSource = process.env,
): boolean {
  if (!cookieValue) return false;
  const parts = cookieValue.split(".");
  if (parts.length !== 3) return false;

  const [version, payload, providedSig] = parts;
  if (!payload || !providedSig) return false;

  if (version === "v1") {
    if (!/^[a-f0-9]{16}$/.test(payload)) return false;

    const activeCodes = parseAccessGateCodes(source);
    if (activeCodes.length === 0) return false;

    let codeStillActive = false;
    for (const code of activeCodes) {
      if (computeAccessCodeId(code) === payload) {
        codeStillActive = true;
      }
    }
    if (!codeStillActive) return false;

    const expectedSig = signCodeId(payload, getSigningSecret(source));
    const providedBuf = Buffer.from(providedSig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (providedBuf.length !== expectedBuf.length) return false;

    return timingSafeEqual(providedBuf, expectedBuf);
  }

  if (version === "v2") {
    if (payload.length > 512) return false;
    let decodedEmail = "";
    try {
      decodedEmail = Buffer.from(payload, "base64url")
        .toString("utf8")
        .trim()
        .toLowerCase();
    } catch {
      return false;
    }
    if (!decodedEmail || !isEmailWhitelistedForAccessGate(decodedEmail, source)) {
      return false;
    }

    const expectedSig = signWhitelistedEmail(decodedEmail, getSigningSecret(source));
    const providedBuf = Buffer.from(providedSig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (providedBuf.length !== expectedBuf.length) return false;

    return timingSafeEqual(providedBuf, expectedBuf);
  }

  return false;
}

export function isAccessGateExemptPath(
  pathname: string,
  method = "GET",
): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;

  if (MUTATION_EXEMPT_PATHS.has(normalized)) {
    return true;
  }

  const upperMethod = method.toUpperCase();
  const isReadMethod = upperMethod === "GET" || upperMethod === "HEAD";
  if (!isReadMethod) {
    return false;
  }

  if (READ_ONLY_EXEMPT_PATHS.has(normalized)) {
    return true;
  }

  for (const prefix of PREFIX_EXEMPT_PATHS) {
    if (pathname.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

/**
 * Prevents open redirects and redirect loops on the `/access?next=...` return parameter.
 */
export function sanitizeAccessNextPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return "/";
  }
  if (trimmed === "/access" || trimmed.startsWith("/access?")) {
    return "/";
  }
  return trimmed;
}
