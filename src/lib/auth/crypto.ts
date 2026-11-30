import crypto from "node:crypto";
import { env } from "@/lib/env";

/**
 * Generates a cryptographically secure 6-digit numeric OTP (000000 - 999999).
 */
export function generateSixDigitOtp(): string {
  const num = crypto.randomInt(0, 1_000_000);
  return num.toString().padStart(6, "0");
}

/**
 * Generates an opaque URL-safe random token for sessions or anonymous scan claiming.
 */
export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/**
 * Generates a self-serve developer API key with a recognizable prefix.
 */
export function generateApiKey(): {
  plaintext: string;
  prefix: string;
  hash: string;
} {
  const body = crypto.randomBytes(24).toString("base64url");
  const plaintext = `prs_live_${body}`;
  const prefix = plaintext.slice(0, 16);
  const hash = hashSecret(plaintext);
  return { plaintext, prefix, hash };
}

/**
 * SHA-256 hash keyed with SESSION_SECRET for OTP codes (scoped to normalized email).
 */
export function hashOtpCode(email: string, code: string): string {
  return crypto
    .createHmac("sha256", env.sessionSecret)
    .update(`otp:${email.trim().toLowerCase()}:${code.trim()}`)
    .digest("hex");
}

/**
 * SHA-256 hash for opaque session tokens and API keys stored in PostgreSQL.
 */
export function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret).digest("hex");
}

/**
 * Constant-time hex string comparison to prevent timing side-channels.
 */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
