import { describe, expect, it } from "vitest";
import {
  assertSafeUrl,
  isBlockedIpAddress,
  shouldAbortHeavyAsset,
  SsrfBlockedError,
  validateStaticUrl,
  type DnsResolver,
} from "../ssrf-guard";

const publicResolver: DnsResolver = async () => [
  { address: "93.184.216.34", family: 4 },
];

describe("SSRF Guard — IP Address & CIDR Shield", () => {
  it("blocks all loopback, private RFC1918, CGNAT/Tailscale, and metadata IPv4 ranges", () => {
    const blockedIpv4 = [
      "0.0.0.0",
      "0.1.2.3",
      "127.0.0.1",
      "127.255.255.254",
      "10.0.0.1",
      "10.255.255.255",
      "100.64.0.1",
      "100.71.222.107", // Tailscale range
      "100.127.255.254",
      "169.254.169.254", // Cloud metadata
      "172.16.0.1",
      "172.31.255.254",
      "192.168.0.1",
      "192.168.178.1", // Common home router
      "192.88.99.1", // 6to4 relay anycast
      "224.0.0.1",
      "255.255.255.255",
    ];

    for (const ip of blockedIpv4) {
      expect(isBlockedIpAddress(ip).blocked, `Expected ${ip} to be blocked`).toBe(true);
    }
  });

  it("allows legitimate public IPv4 addresses", () => {
    const allowedIpv4 = [
      "1.1.1.1",
      "8.8.8.8",
      "93.184.216.34",
      "172.15.255.255",
      "172.32.0.1",
      "100.63.255.255",
      "100.128.0.1",
    ];

    for (const ip of allowedIpv4) {
      expect(isBlockedIpAddress(ip).blocked, `Expected ${ip} to be allowed`).toBe(false);
    }
  });

  it("blocks IPv6 loopback, ULA, link-local, multicast, and IPv4-mapped addresses", () => {
    const blockedIpv6 = [
      "::",
      "::1",
      "fc00::1",
      "fd12:3456:789a::1",
      "fe80::1",
      "febf::dead:beef",
      "ff02::1",
      "::ffff:127.0.0.1",
      "::ffff:192.168.1.1",
      "::ffff:7f00:1",
      "::ffff:a00:1",
      "::ffff:93.184.216.34",
      "64:ff9b::127.0.0.1",
      "64:ff9b:1::1",
      "::127.0.0.1",
      "::169.254.169.254",
      "::ffff:0:127.0.0.1",
      "2002:7f00:0001::1",
      "2001::1",
      "2001:db8::1",
    ];

    for (const ip of blockedIpv6) {
      expect(isBlockedIpAddress(ip).blocked, `Expected ${ip} to be blocked`).toBe(true);
    }
  });

  it("allows global unicast public IPv6 addresses", () => {
    const allowedIpv6 = [
      "2606:2800:220:1:248:1893:25c8:1946",
      "2001:4860:4860::8888",
      "2606:4700:4700::1111",
    ];

    for (const ip of allowedIpv6) {
      expect(isBlockedIpAddress(ip).blocked, `Expected ${ip} to be allowed`).toBe(false);
    }
  });
});

describe("SSRF Guard — Static URL & Host Validation", () => {
  it("blocks non-HTTP(S) protocols", () => {
    expect(() => validateStaticUrl("file:///etc/passwd")).toThrow(SsrfBlockedError);
    expect(() => validateStaticUrl("ftp://example.com")).toThrow(SsrfBlockedError);
    expect(() => validateStaticUrl("gopher://127.0.0.1:6379/_INFO")).toThrow(SsrfBlockedError);
    expect(() => validateStaticUrl("javascript:alert(1)")).toThrow(SsrfBlockedError);
  });

  it("blocks URLs with embedded credentials", () => {
    expect(() => validateStaticUrl("https://admin:secret@example.com")).toThrow(SsrfBlockedError);
    expect(() => validateStaticUrl("https://user@example.com")).toThrow(SsrfBlockedError);
  });

  it("blocks non-standard ports (only 80 and 443 allowed)", () => {
    expect(() => validateStaticUrl("http://example.com:8080")).toThrow(SsrfBlockedError);
    expect(() => validateStaticUrl("https://example.com:8443")).toThrow(SsrfBlockedError);
    expect(() => validateStaticUrl("http://example.com:6379")).toThrow(SsrfBlockedError);
    expect(() => validateStaticUrl("http://example.com:5432")).toThrow(SsrfBlockedError);
    expect(() => validateStaticUrl("http://example.com:80")).not.toThrow();
    expect(() => validateStaticUrl("https://example.com:443")).not.toThrow();
  });

  it("blocks localhost, mDNS .local, .internal, .lan, .home.arpa, and single-label Docker service names", () => {
    const blockedUrls = [
      "http://localhost/",
      "http://localhost./",
      "http://sub.localhost/",
      "http://mac-mini.local/",
      "http://printer.lan/",
      "http://router.home.arpa/",
      "http://metadata.google.internal/computeMetadata/v1/",
      "http://postgres/",
      "http://redis/",
      "http://host.docker.internal/",
      "http://127.0.0.1/",
      "http://[::1]/",
      "http://0x7f000001/", // hex loopback normalized by WHATWG URL
      "http://2130706433/", // decimal loopback normalized by WHATWG URL
    ];

    for (const u of blockedUrls) {
      expect(() => validateStaticUrl(u), `Expected ${u} to be blocked`).toThrow(
        SsrfBlockedError,
      );
    }
  });
});

describe("SSRF Guard — DNS Resolution & Multi-Record Checks", () => {
  it("allows domains resolving strictly to public IPs and pins the resolved IP", async () => {
    const verified = await assertSafeUrl("https://example.com/pricing", publicResolver);
    expect(verified.pinnedIp).toBe("93.184.216.34");
    expect(verified.pinnedFamily).toBe(4);
  });

  it("blocks DNS rebinding / split-horizon domains when ANY returned A/AAAA record is private", async () => {
    const mixedResolver: DnsResolver = async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "192.168.1.50", family: 4 },
    ];
    await expect(
      assertSafeUrl("https://evil-rebind.example.com/", mixedResolver),
    ).rejects.toThrow(SsrfBlockedError);
  });

  it("blocks domains resolving to IPv6 loopback or Tailscale CGNAT", async () => {
    const v6Loopback: DnsResolver = async () => [{ address: "::1", family: 6 }];
    await expect(
      assertSafeUrl("https://loopback6.example.com/", v6Loopback),
    ).rejects.toThrow(SsrfBlockedError);

    const tailscaleResolver: DnsResolver = async () => [
      { address: "100.71.222.107", family: 4 },
    ];
    await expect(
      assertSafeUrl("https://ts.example.com/", tailscaleResolver),
    ).rejects.toThrow(SsrfBlockedError);
  });

  it("aborts heavy media/font assets in Playwright route guard helper", () => {
    expect(shouldAbortHeavyAsset("media", "https://cdn.example.com/hero.mp4")).toBe(true);
    expect(shouldAbortHeavyAsset("font", "https://cdn.example.com/sora.woff2")).toBe(true);
    expect(shouldAbortHeavyAsset("other", "https://cdn.example.com/clip.webm?v=1")).toBe(true);
    expect(shouldAbortHeavyAsset("document", "https://example.com/")).toBe(false);
    expect(shouldAbortHeavyAsset("script", "https://example.com/app.js")).toBe(false);
  });
});
