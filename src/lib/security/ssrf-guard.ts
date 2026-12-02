import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { LookupAddress } from "node:dns";
import type { Route } from "playwright";

export class SsrfBlockedError extends Error {
  public readonly code: string;
  public readonly target: string;

  constructor(message: string, code: string, target: string) {
    super(message);
    this.name = "SsrfBlockedError";
    this.code = code;
    this.target = target;
  }
}

export type DnsResolver = (hostname: string) => Promise<LookupAddress[]>;

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const ALLOWED_PORTS = new Set(["", "80", "443"]);

const BLOCKED_EXACT_HOSTS = new Set([
  "localhost",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
  "host.docker.internal",
  "gateway.docker.internal",
  "kubernetes.default",
  "kubernetes.default.svc",
]);

const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home.arpa",
  ".localdomain",
  ".intranet",
  ".corp",
];

/**
 * Parse a dotted-decimal IPv4 string into an unsigned 32-bit integer.
 */
export function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith("0")) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value << 8) | octet;
  }
  return value >>> 0;
}

function inIpv4Cidr(ipInt: number, baseIp: string, prefixLen: number): boolean {
  const baseInt = ipv4ToInt(baseIp);
  if (baseInt === null) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

const BLOCKED_IPV4_CIDRS: Array<[string, number, string]> = [
  ["0.0.0.0", 8, "unspecified/this-network"],
  ["10.0.0.0", 8, "private RFC1918"],
  ["100.64.0.0", 10, "CGNAT/shared address space (Tailscale)"],
  ["127.0.0.0", 8, "loopback"],
  ["169.254.0.0", 16, "link-local / cloud metadata"],
  ["172.16.0.0", 12, "private RFC1918"],
  ["192.0.0.0", 24, "IETF protocol assignments"],
  ["192.0.2.0", 24, "TEST-NET-1"],
  ["192.88.99.0", 24, "6to4 relay anycast"],
  ["192.168.0.0", 16, "private RFC1918"],
  ["198.18.0.0", 15, "benchmarking"],
  ["198.51.100.0", 24, "TEST-NET-2"],
  ["203.0.113.0", 24, "TEST-NET-3"],
  ["224.0.0.0", 4, "multicast"],
  ["240.0.0.0", 4, "reserved/broadcast"],
];

/**
 * Expand any valid IPv6 address (including :: compression and embedded IPv4) into 8 16-bit groups.
 */
export function expandIpv6ToGroups(rawIp: string): number[] | null {
  // Strip zone index (e.g. %eth0)
  const ip = rawIp.split("%")[0]?.toLowerCase() ?? "";
  if (!ip) return null;

  // Handle embedded IPv4 suffix (e.g., ::ffff:127.0.0.1)
  let normalized = ip;
  const lastColon = ip.lastIndexOf(":");
  if (lastColon !== -1 && ip.slice(lastColon + 1).includes(".")) {
    const v4Part = ip.slice(lastColon + 1);
    const v4Int = ipv4ToInt(v4Part);
    if (v4Int === null) return null;
    const hi = ((v4Int >>> 16) & 0xffff).toString(16);
    const lo = (v4Int & 0xffff).toString(16);
    normalized = `${ip.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const doubleColonSplit = normalized.split("::");
  if (doubleColonSplit.length > 2) return null;

  const left = doubleColonSplit[0]
    ? doubleColonSplit[0].split(":").filter(Boolean)
    : [];
  const right =
    doubleColonSplit.length === 2 && doubleColonSplit[1]
      ? doubleColonSplit[1].split(":").filter(Boolean)
      : [];

  let groupsStr: string[];
  if (doubleColonSplit.length === 2) {
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groupsStr = [...left, ...Array<string>(missing).fill("0"), ...right];
  } else {
    if (left.length !== 8) return null;
    groupsStr = left;
  }

  const groups: number[] = [];
  for (const g of groupsStr) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    groups.push(Number.parseInt(g, 16));
  }
  return groups.length === 8 ? groups : null;
}

export function isBlockedIpAddress(rawIp: string): { blocked: boolean; reason?: string } {
  const ip = rawIp.trim().replace(/^\[|\]$/g, "");
  const ipVersion = net.isIP(ip.split("%")[0] ?? ip);

  if (ipVersion === 4) {
    const v4Int = ipv4ToInt(ip);
    if (v4Int === null) {
      return { blocked: true, reason: "malformed IPv4 address" };
    }
    for (const [base, prefix, reason] of BLOCKED_IPV4_CIDRS) {
      if (inIpv4Cidr(v4Int, base, prefix)) {
        return { blocked: true, reason: `blocked IPv4 range ${base}/${prefix} (${reason})` };
      }
    }
    return { blocked: false };
  }

  if (ipVersion === 6) {
    const groups = expandIpv6ToGroups(ip);
    if (!groups) {
      return { blocked: true, reason: "malformed IPv6 address" };
    }

    const g0 = groups[0]!;
    const g1 = groups[1]!;
    const g2 = groups[2]!;
    const g3 = groups[3]!;
    const g4 = groups[4]!;
    const g5 = groups[5]!;
    const g6 = groups[6]!;
    const g7 = groups[7]!;

    // :: (unspecified)
    if (groups.every((g) => g === 0)) {
      return { blocked: true, reason: "IPv6 unspecified address ::" };
    }

    // ::1 (loopback)
    if (
      g0 === 0 &&
      g1 === 0 &&
      g2 === 0 &&
      g3 === 0 &&
      g4 === 0 &&
      g5 === 0 &&
      g6 === 0 &&
      g7 === 1
    ) {
      return { blocked: true, reason: "IPv6 loopback ::1" };
    }

    // ::/96 (deprecated IPv4-compatible IPv6, e.g. ::127.0.0.1 or ::169.254.169.254)
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
      return {
        blocked: true,
        reason: "deprecated IPv4-compatible IPv6 range ::/96 is disallowed",
      };
    }

    // ::ffff:0:0:0/96 (IPv4-translated SIIT)
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0xffff && g5 === 0) {
      return {
        blocked: true,
        reason: "IPv4-translated SIIT range ::ffff:0:0:0/96 is disallowed",
      };
    }

    // ::ffff:0:0/96 (IPv4-mapped IPv6) -> inspect embedded IPv4
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
      const embeddedIpv4 = `${(g6 >>> 8) & 0xff}.${g6 & 0xff}.${(g7 >>> 8) & 0xff}.${g7 & 0xff}`;
      const v4Check = isBlockedIpAddress(embeddedIpv4);
      if (v4Check.blocked) {
        return {
          blocked: true,
          reason: `IPv4-mapped IPv6 (${embeddedIpv4}): ${v4Check.reason}`,
        };
      }
      // Even public IPv4-mapped IPv6 can be an evasion vector; disallow ::ffff:0:0/96 outright
      return {
        blocked: true,
        reason: "IPv4-mapped IPv6 range ::ffff:0:0/96 is disallowed",
      };
    }

    // 64:ff9b::/96 (NAT64 well-known) & 64:ff9b:1::/48 (NAT64 local-use)
    if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0x0001) {
      return { blocked: true, reason: "NAT64 local-use range 64:ff9b:1::/48" };
    }
    if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
      const embeddedIpv4 = `${(g6 >>> 8) & 0xff}.${g6 & 0xff}.${(g7 >>> 8) & 0xff}.${g7 & 0xff}`;
      const v4Check = isBlockedIpAddress(embeddedIpv4);
      if (v4Check.blocked) {
        return {
          blocked: true,
          reason: `NAT64 embedded IPv4 (${embeddedIpv4}): ${v4Check.reason}`,
        };
      }
    }

    // 2002::/16 (6to4 tunneling embedding IPv4 in groups 1..2)
    if (g0 === 0x2002) {
      return { blocked: true, reason: "IPv6 6to4 tunnel range 2002::/16 is disallowed" };
    }

    // 2001::/32 (Teredo tunneling)
    if (g0 === 0x2001 && g1 === 0x0000) {
      return { blocked: true, reason: "IPv6 Teredo tunnel range 2001::/32 is disallowed" };
    }

    // fc00::/7 (Unique Local Address: fc00:: - fdff::)
    if ((g0 & 0xfe00) === 0xfc00) {
      return { blocked: true, reason: "IPv6 unique local fc00::/7" };
    }

    // fe80::/10 (Link-local: fe80:: - febf::)
    if ((g0 & 0xffc0) === 0xfe80) {
      return { blocked: true, reason: "IPv6 link-local fe80::/10" };
    }

    // fec0::/10 (Deprecated site-local)
    if ((g0 & 0xffc0) === 0xfec0) {
      return { blocked: true, reason: "IPv6 site-local fec0::/10" };
    }

    // ff00::/8 (Multicast)
    if ((g0 & 0xff00) === 0xff00) {
      return { blocked: true, reason: "IPv6 multicast ff00::/8" };
    }

    // 2001:db8::/32 (Documentation)
    if (g0 === 0x2001 && g1 === 0x0db8) {
      return { blocked: true, reason: "IPv6 documentation 2001:db8::/32" };
    }

    // 100::/64 (Discard-only)
    if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) {
      return { blocked: true, reason: "IPv6 discard-only 100::/64" };
    }

    return { blocked: false };
  }

  return { blocked: true, reason: "unrecognized IP address literal" };
}

export function validateStaticUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError("Invalid target URL syntax.", "INVALID_URL", rawUrl);
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new SsrfBlockedError(
      `Protocol '${parsed.protocol}' is blocked. Only http: and https: are permitted.`,
      "DISALLOWED_PROTOCOL",
      rawUrl,
    );
  }

  if (parsed.username || parsed.password) {
    throw new SsrfBlockedError(
      "URLs containing embedded credentials are strictly blocked.",
      "CREDENTIALS_NOT_ALLOWED",
      rawUrl,
    );
  }

  if (!ALLOWED_PORTS.has(parsed.port)) {
    throw new SsrfBlockedError(
      `Port '${parsed.port}' is blocked. Only ports 80 and 443 are permitted.`,
      "DISALLOWED_PORT",
      rawUrl,
    );
  }

  const normalizedHost = parsed.hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.+$/, "");

  if (!normalizedHost) {
    throw new SsrfBlockedError("Missing hostname.", "MISSING_HOST", rawUrl);
  }

  if (BLOCKED_EXACT_HOSTS.has(normalizedHost)) {
    throw new SsrfBlockedError(
      `Hostname '${normalizedHost}' is blocked (local/internal target).`,
      "BLOCKED_HOSTNAME",
      rawUrl,
    );
  }

  for (const suffix of BLOCKED_HOST_SUFFIXES) {
    if (normalizedHost.endsWith(suffix)) {
      throw new SsrfBlockedError(
        `Hostname '${normalizedHost}' matches blocked local suffix '${suffix}'.`,
        "BLOCKED_HOSTNAME_SUFFIX",
        rawUrl,
      );
    }
  }

  // If hostname is an IP literal, validate immediately (also catches hex/octal/decimal IPv4 normalized by WHATWG URL)
  if (net.isIP(normalizedHost) !== 0) {
    const ipCheck = isBlockedIpAddress(normalizedHost);
    if (ipCheck.blocked) {
      throw new SsrfBlockedError(
        `Direct IP '${normalizedHost}' is blocked: ${ipCheck.reason}`,
        "BLOCKED_IP_LITERAL",
        rawUrl,
      );
    }
  } else {
    // Reject single-label hostnames (e.g. 'redis', 'postgres', 'router')
    if (!normalizedHost.includes(".")) {
      throw new SsrfBlockedError(
        `Single-label internal hostname '${normalizedHost}' is blocked.`,
        "BLOCKED_SINGLE_LABEL_HOST",
        rawUrl,
      );
    }
  }

  return parsed;
}

const defaultDnsResolver: DnsResolver = async (hostname: string) => {
  return dns.lookup(hostname, { all: true, verbatim: true });
};

export interface VerifiedTarget {
  url: URL;
  hostname: string;
  resolvedIps: LookupAddress[];
  pinnedIp: string;
  pinnedFamily: 4 | 6;
}

/**
 * Full SSRF check: static URL validation + DNS A/AAAA resolution + verification of EVERY resolved IP.
 */
export async function assertSafeUrl(
  rawUrl: string,
  resolver: DnsResolver = defaultDnsResolver,
): Promise<VerifiedTarget> {
  const url = validateStaticUrl(rawUrl);
  const cleanHost = url.hostname.replace(/^\[|\]$/g, "");
  const literalType = net.isIP(cleanHost);

  if (literalType === 4 || literalType === 6) {
    const check = isBlockedIpAddress(cleanHost);
    if (check.blocked) {
      throw new SsrfBlockedError(
        `Blocked IP literal '${cleanHost}': ${check.reason}`,
        "BLOCKED_IP_LITERAL",
        rawUrl,
      );
    }
    return {
      url,
      hostname: cleanHost,
      resolvedIps: [{ address: cleanHost, family: literalType }],
      pinnedIp: cleanHost,
      pinnedFamily: literalType,
    };
  }

  let records: LookupAddress[];
  try {
    records = await resolver(cleanHost);
  } catch (err) {
    throw new SsrfBlockedError(
      `DNS resolution failed for '${cleanHost}': ${err instanceof Error ? err.message : "ENOTFOUND"}`,
      "DNS_RESOLUTION_FAILED",
      rawUrl,
    );
  }

  if (!records || records.length === 0) {
    throw new SsrfBlockedError(
      `DNS returned no A/AAAA records for '${cleanHost}'.`,
      "DNS_EMPTY",
      rawUrl,
    );
  }

  for (const record of records) {
    const check = isBlockedIpAddress(record.address);
    if (check.blocked) {
      throw new SsrfBlockedError(
        `DNS for '${cleanHost}' resolved to blocked IP '${record.address}' (${check.reason}).`,
        "BLOCKED_RESOLVED_IP",
        rawUrl,
      );
    }
  }

  // Prefer IPv4 when available for widest compatibility, else first verified IPv6
  const preferred = records.find((r) => r.family === 4) ?? records[0]!;

  return {
    url,
    hostname: cleanHost,
    resolvedIps: records,
    pinnedIp: preferred.address,
    pinnedFamily: preferred.family === 6 ? 6 : 4,
  };
}

export interface SafeFetchOptions {
  method?: "GET" | "HEAD";
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRedirects?: number;
  maxBytes?: number;
  resolver?: DnsResolver;
}

export interface SafeFetchResponse {
  url: string;
  status: number;
  headers: Record<string, string>;
  body: string;
  ttfbMs: number;
  redirectChain: string[];
}

/**
 * SSRF-hardened HTTP(S) fetch with IP pinning (prevents DNS rebinding) and strict 3xx redirect re-validation.
 */
export async function safeFetch(
  inputUrl: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResponse> {
  const method = options.method ?? "GET";
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxRedirects = options.maxRedirects ?? 5;
  const maxBytes = options.maxBytes ?? 4 * 1024 * 1024;
  const resolver = options.resolver ?? defaultDnsResolver;

  let currentUrl = inputUrl;
  const redirectChain: string[] = [];

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const verified = await assertSafeUrl(currentUrl, resolver);
    const startTime = Date.now();

    const response = await executePinnedRequest(verified, {
      method,
      headers: {
        "user-agent":
          "ParsoryBot/1.0 (+https://parsory.com; Agentic Web Sensory Scanner)",
        accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-encoding": "identity",
        ...options.headers,
      },
      timeoutMs,
      maxBytes,
    });

    const ttfbMs = Date.now() - startTime;

    if (
      response.status >= 300 &&
      response.status < 400 &&
      response.headers["location"]
    ) {
      if (hop === maxRedirects) {
        throw new SsrfBlockedError(
          `Exceeded maximum redirect hops (${maxRedirects}).`,
          "TOO_MANY_REDIRECTS",
          currentUrl,
        );
      }
      const nextUrl = new URL(
        response.headers["location"],
        verified.url,
      ).toString();
      redirectChain.push(nextUrl);
      currentUrl = nextUrl;
      continue;
    }

    return {
      url: verified.url.toString(),
      status: response.status,
      headers: response.headers,
      body: response.body,
      ttfbMs,
      redirectChain,
    };
  }

  throw new SsrfBlockedError(
    "Exceeded maximum redirect hops.",
    "TOO_MANY_REDIRECTS",
    inputUrl,
  );
}

function executePinnedRequest(
  target: VerifiedTarget,
  opts: {
    method: "GET" | "HEAD";
    headers: Record<string, string>;
    timeoutMs: number;
    maxBytes: number;
  },
): Promise<{ status: number; headers: Record<string, string>; body: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let hardTimer: ReturnType<typeof setTimeout> | null = null;
    const finishResolve = (value: { status: number; headers: Record<string, string>; body: string }) => {
      if (settled) return;
      settled = true;
      if (hardTimer) clearTimeout(hardTimer);
      resolve(value);
    };
    const finishReject = (err: Error) => {
      if (settled) return;
      settled = true;
      if (hardTimer) clearTimeout(hardTimer);
      reject(err);
    };

    const isHttps = target.url.protocol === "https:";
    const mod = isHttps ? https : http;
    const port = target.url.port
      ? Number(target.url.port)
      : isHttps
        ? 443
        : 80;

    const reqOptions: https.RequestOptions = {
      protocol: target.url.protocol,
      hostname: target.hostname,
      port,
      path: `${target.url.pathname}${target.url.search}`,
      method: opts.method,
      headers: {
        host: target.url.host,
        ...opts.headers,
      },
      timeout: opts.timeoutMs,
      // Pin DNS lookup directly to our pre-validated IP to defeat DNS rebinding
      lookup: (_hostname, _lookupOpts, callback) => {
        if (typeof _lookupOpts === "function") {
          (_lookupOpts as (err: NodeJS.ErrnoException | null, address: string, family: number) => void)(
            null,
            target.pinnedIp,
            target.pinnedFamily,
          );
          return;
        }
        const optsObj = _lookupOpts as { all?: boolean };
        if (optsObj?.all) {
          (
            callback as unknown as (
              err: NodeJS.ErrnoException | null,
              addresses: LookupAddress[],
            ) => void
          )(null, [{ address: target.pinnedIp, family: target.pinnedFamily }]);
        } else {
          callback(null, target.pinnedIp, target.pinnedFamily);
        }
      },
      ...(isHttps ? { servername: target.hostname } : {}),
    };

    const req = mod.request(reqOptions, (res) => {
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(res.headers)) {
        if (Array.isArray(v)) {
          headers[k.toLowerCase()] = v.join(", ");
        } else if (typeof v === "string") {
          headers[k.toLowerCase()] = v;
        }
      }

      if (opts.method === "HEAD" || (res.statusCode && res.statusCode >= 300 && res.statusCode < 400)) {
        res.destroy();
        finishResolve({
          status: res.statusCode ?? 0,
          headers,
          body: "",
        });
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;

      res.on("data", (chunk: Buffer) => {
        totalBytes += chunk.length;
        if (totalBytes <= opts.maxBytes) {
          chunks.push(chunk);
        } else {
          // Stop reading past maxBytes gracefully without emitting rejection
          finishResolve({
            status: res.statusCode ?? 0,
            headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
          res.destroy();
          req.destroy();
        }
      });

      res.on("end", () => {
        finishResolve({
          status: res.statusCode ?? 0,
          headers,
          body: Buffer.concat(chunks).toString("utf8"),
        });
      });

      res.on("error", (err) => finishReject(err));
    });

    // Total wall-clock deadline defeats slowloris / 1-byte-per-second drip attacks
    hardTimer = setTimeout(() => {
      const err = new Error(`HTTP request exceeded total deadline (${opts.timeoutMs}ms)`);
      finishReject(err);
      req.destroy(err);
    }, opts.timeoutMs);

    req.on("timeout", () => {
      const err = new Error(`HTTP request timed out after ${opts.timeoutMs}ms`);
      finishReject(err);
      req.destroy(err);
    });

    req.on("error", (err) => finishReject(err));
    req.end();
  });
}

const HEAVY_RESOURCE_TYPES = new Set([
  "media",
  "font",
  "websocket",
  "eventsource",
  "manifest",
]);

const HEAVY_ASSET_EXT_REGEX =
  /\.(?:mp4|webm|ogg|mp3|wav|flac|avi|mov|m4v|m3u8|woff2?|ttf|otf|eot)(?:$|\?)/i;

export function shouldAbortHeavyAsset(resourceType: string, url: string): boolean {
  if (HEAVY_RESOURCE_TYPES.has(resourceType)) return true;
  if (HEAVY_ASSET_EXT_REGEX.test(url)) return true;
  return false;
}

/**
 * Creates a Playwright route interceptor (`context.route` catch-all) that:
 * 1. Validates EVERY sub-request against SSRF rules + DNS resolution (cached per hostname within the scan).
 * 2. Immediately aborts private/loopback/non-HTTP(S) requests.
 * 3. Aborts heavy media/font assets so headless scans stay fast (< 4s).
 */
export function createPlaywrightRouteGuard(options?: {
  resolver?: DnsResolver;
  onBlocked?: (url: string, reason: string) => void;
}) {
  const resolver = options?.resolver ?? defaultDnsResolver;
  const hostDecisionCache = new Map<string, { allowed: boolean; reason?: string }>();

  return async function handleRoute(route: Route): Promise<void> {
    const request = route.request();
    const reqUrl = request.url();
    const resourceType = request.resourceType();

    // Allow harmless inline data/blob URLs for stylesheets/images only if not document navigation
    if (reqUrl.startsWith("data:") || reqUrl.startsWith("about:blank")) {
      if (resourceType === "document" && reqUrl.startsWith("data:")) {
        await route.abort("blockedbyclient");
        return;
      }
      await route.continue();
      return;
    }

    if (shouldAbortHeavyAsset(resourceType, reqUrl)) {
      await route.abort("blockedbyclient");
      return;
    }

    let parsed: URL;
    try {
      parsed = validateStaticUrl(reqUrl);
    } catch (err) {
      const reason = err instanceof Error ? err.message : "SSRF blocked";
      options?.onBlocked?.(reqUrl, reason);
      await route.abort("blockedbyclient");
      return;
    }

    const cacheKey = `${parsed.protocol}//${parsed.host}`;
    const cached = hostDecisionCache.get(cacheKey);
    if (cached) {
      if (cached.allowed) {
        await route.continue();
      } else {
        options?.onBlocked?.(reqUrl, cached.reason ?? "Cached SSRF block");
        await route.abort("blockedbyclient");
      }
      return;
    }

    try {
      await assertSafeUrl(reqUrl, resolver);
      hostDecisionCache.set(cacheKey, { allowed: true });
      await route.continue();
    } catch (err) {
      const reason = err instanceof Error ? err.message : "SSRF DNS block";
      hostDecisionCache.set(cacheKey, { allowed: false, reason });
      options?.onBlocked?.(reqUrl, reason);
      await route.abort("blockedbyclient");
    }
  };
}
