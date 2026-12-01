import { describe, expect, it } from "vitest";
import { isRootUrl, resolveShareUrl } from "../share-url";

const base = {
  id: "c0163d2d-e081-4f30-8851-f517278b09b3",
  normalizedDomain: "example.com",
  targetUrl: "https://example.com/",
  isPublic: true,
};

describe("isRootUrl", () => {
  it("accepts only the bare root without a query", () => {
    expect(isRootUrl("https://example.com/")).toBe(true);
    expect(isRootUrl("https://example.com")).toBe(true);
    expect(isRootUrl("https://example.com/pricing")).toBe(false);
    expect(isRootUrl("https://example.com/?ref=hn")).toBe(false);
    expect(isRootUrl("not a url")).toBe(false);
  });
});

describe("resolveShareUrl", () => {
  it("shares the domain permalink for public root scans", () => {
    expect(resolveShareUrl(base, "http://localhost:3010/")).toBe("http://localhost:3010/domain/example.com");
  });

  it("shares the exact scan for private scans", () => {
    expect(resolveShareUrl({ ...base, isPublic: false }, "https://parsory.com")).toBe(
      `https://parsory.com/scan/${base.id}`,
    );
  });

  it("shares the exact scan for deep URLs", () => {
    expect(resolveShareUrl({ ...base, targetUrl: "https://example.com/pricing" }, "https://parsory.com")).toBe(
      `https://parsory.com/scan/${base.id}`,
    );
  });
});
