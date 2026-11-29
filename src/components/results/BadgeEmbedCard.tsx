"use client";

import { useState } from "react";
import { Award, Check, Copy } from "lucide-react";

interface BadgeEmbedCardProps {
  domain: string;
}

export function BadgeEmbedCard({ domain }: BadgeEmbedCardProps) {
  const [copiedFormat, setCopiedFormat] = useState<"md" | "html" | null>(null);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://parsory.com";
  const badgeUrl = `${origin}/api/badge/${encodeURIComponent(domain)}`;
  const reportUrl = `${origin}/domain/${encodeURIComponent(domain)}`;

  const markdownSnippet = `[![Parsory Agent-Readiness](${badgeUrl})](${reportUrl})`;
  const htmlSnippet = `<a href="${reportUrl}" target="_blank" rel="noopener noreferrer"><img src="${badgeUrl}" alt="Parsory Agent-Readiness Score" /></a>`;

  const copySnippet = async (format: "md" | "html") => {
    const text = format === "md" ? markdownSnippet : htmlSnippet;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFormat(format);
      setTimeout(() => setCopiedFormat(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[#34D399]" />
            <h3 className="font-display text-sm font-semibold text-[#E6E9F5]">
              Dynamic Parsory SVG Badge
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#9BA3B3]">
            Embed your live agent-readiness score in your README, footer, or docs.
          </p>
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/badge/${encodeURIComponent(domain)}`}
          alt={`Parsory score badge for ${domain}`}
          height={28}
          className="h-7 w-auto"
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12] p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[11px] text-[#9BA3B3]">Markdown</span>
            <button
              type="button"
              onClick={() => void copySnippet("md")}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6A5CFF] hover:text-[#A855F7]"
            >
              {copiedFormat === "md" ? (
                <>
                  <Check className="h-3 w-3 text-[#34D399]" />
                  <span className="text-[#34D399]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <code className="block truncate font-mono text-[11px] text-[#E6E9F5]/80">
            {markdownSnippet}
          </code>
        </div>

        <div className="rounded-xl border border-[rgba(155,163,179,0.12)] bg-[#0B0B12] p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[11px] text-[#9BA3B3]">HTML</span>
            <button
              type="button"
              onClick={() => void copySnippet("html")}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6A5CFF] hover:text-[#A855F7]"
            >
              {copiedFormat === "html" ? (
                <>
                  <Check className="h-3 w-3 text-[#34D399]" />
                  <span className="text-[#34D399]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <code className="block truncate font-mono text-[11px] text-[#E6E9F5]/80">
            {htmlSnippet}
          </code>
        </div>
      </div>
    </div>
  );
}
