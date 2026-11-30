import { describe, expect, it } from "vitest";
import {
  generateApiKey,
  generateOpaqueToken,
  generateSixDigitOtp,
  hashOtpCode,
  timingSafeEqualHex,
} from "../crypto";

describe("Auth Crypto Helpers", () => {
  it("generates valid 6-digit zero-padded CSPRNG OTP codes", () => {
    for (let i = 0; i < 50; i++) {
      const code = generateSixDigitOtp();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it("hashes OTP codes deterministically per normalized email and compares in constant time", () => {
    const h1 = hashOtpCode("Arne@Parsory.com", "042819");
    const h2 = hashOtpCode("  arne@parsory.com ", "042819");
    const h3 = hashOtpCode("other@parsory.com", "042819");
    const h4 = hashOtpCode("arne@parsory.com", "042818");

    expect(timingSafeEqualHex(h1, h2)).toBe(true);
    expect(timingSafeEqualHex(h1, h3)).toBe(false);
    expect(timingSafeEqualHex(h1, h4)).toBe(false);
  });

  it("generates opaque session tokens and prs_live_ API keys", () => {
    const token = generateOpaqueToken(32);
    expect(token.length).toBeGreaterThanOrEqual(40);

    const apiKey = generateApiKey();
    expect(apiKey.plaintext.startsWith("prs_live_")).toBe(true);
    expect(apiKey.prefix).toBe(apiKey.plaintext.slice(0, 16));
    expect(apiKey.hash).toMatch(/^[a-f0-9]{64}$/);
  });
});
