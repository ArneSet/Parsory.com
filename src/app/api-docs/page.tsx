import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Terminal } from "lucide-react";

export const metadata: Metadata = {
  title: "API Reference",
  description:
    "Programmatic AI-agent readability scanning via POST /api/v1/scan, SSE live streams, and dynamic SVG badges.",
};

export default function ApiDocsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-[#A855F7]">
          Developer API
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#E6E9F5] sm:text-4xl">
          Parsory Programmatic API
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#9BA3B3]">
          Integrate deterministic AI-agent readability audits directly into your
          CI/CD pipeline, release checks, or monitoring stack.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#6A5CFF]/35 bg-[#131320] p-5">
        <div className="flex items-center gap-3">
          <KeyRound className="h-5 w-5 text-[#6A5CFF]" />
          <div>
            <p className="text-sm font-semibold text-[#E6E9F5]">
              Self-Serve API Keys
            </p>
            <p className="text-xs text-[#9BA3B3]">
              Generate and revoke <code className="text-[#E6E9F5]">prs_live_...</code>{" "}
              Bearer tokens from your dashboard.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard?tab=api-keys"
          className="rounded-xl bg-[#6A5CFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B4DF0]"
        >
          Manage API Keys &rarr;
        </Link>
      </div>

      <section className="space-y-4 rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6">
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#6A5CFF]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#6A5CFF]">
            POST
          </span>
          <code className="font-mono text-sm font-semibold text-[#E6E9F5]">
            /api/v1/scan
          </code>
        </div>
        <p className="text-xs text-[#9BA3B3]">
          Queues an SSRF-hardened deterministic scan for any public HTTP/HTTPS
          URL. Rate limit: 60 scans/hour per API key.
        </p>
        <pre className="overflow-x-auto rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12] p-4 font-mono text-xs text-[#E6E9F5]">
          <code>{`curl -X POST https://parsory.com/api/v1/scan \\
  -H "Authorization: Bearer prs_live_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://example.com",
    "filterMode": "full",
    "isPublic": true
  }'`}</code>
        </pre>
      </section>

      <section className="space-y-4 rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6">
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#34D399]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#34D399]">
            GET
          </span>
          <code className="font-mono text-sm font-semibold text-[#E6E9F5]">
            /api/scan/[id]
          </code>
          <span className="text-xs text-[#9BA3B3]">and</span>
          <code className="font-mono text-sm font-semibold text-[#E6E9F5]">
            /api/scan/[id]/stream
          </code>
        </div>
        <p className="text-xs text-[#9BA3B3]">
          Retrieve full typed scan JSON (scores, 10 deterministic checks, DOM
          structure map, extracted entities, and generated{" "}
          <code className="text-[#E6E9F5]">llms.txt</code>) or subscribe to live
          Server-Sent Events across{" "}
          <code className="text-[#E6E9F5]">parse &rarr; perceive &rarr; analyze &rarr; signalize</code>.
        </p>
      </section>

      <section className="space-y-4 rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#FF8A3D]" />
          <code className="font-mono text-sm font-semibold text-[#E6E9F5]">
            GET /api/badge/[domain]
          </code>
        </div>
        <p className="text-xs text-[#9BA3B3]">
          Returns a cacheable Obsidian + Signal Mint SVG badge reflecting the
          latest completed public score for any domain.
        </p>
        <pre className="overflow-x-auto rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12] p-4 font-mono text-xs text-[#E6E9F5]">
          <code>{`[![Parsory Score](https://parsory.com/api/badge/example.com)](https://parsory.com/domain/example.com)`}</code>
        </pre>
      </section>
    </div>
  );
}
