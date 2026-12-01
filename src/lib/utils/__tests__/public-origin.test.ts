import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicAppOrigin, normalizeOrigin } from "../public-origin";

describe("normalizeOrigin", () => {
  it("reduces http(s) URLs to their origin", () => {
    expect(normalizeOrigin("https://staging.parsory.com/")).toBe("https://staging.parsory.com");
    expect(normalizeOrigin(" http://127.0.0.1:3010/dashboard?x=1 ")).toBe("http://127.0.0.1:3010");
  });

  it("rejects empty, malformed and non-http values", () => {
    expect(normalizeOrigin(undefined)).toBeNull();
    expect(normalizeOrigin("")).toBeNull();
    expect(normalizeOrigin("parsory.com")).toBeNull();
    expect(normalizeOrigin("javascript:alert(1)")).toBeNull();
  });
});

describe("getPublicAppOrigin", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("prefers NEXT_PUBLIC_APP_URL, then APP_ORIGIN", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://staging.parsory.com/");
    vi.stubEnv("APP_ORIGIN", "https://other.example");
    expect(getPublicAppOrigin()).toBe("https://staging.parsory.com");

    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(getPublicAppOrigin()).toBe("https://other.example");
  });

  it("falls back to the production origin", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("APP_ORIGIN", "not a url");
    expect(getPublicAppOrigin()).toBe("https://parsory.com");
  });
});
