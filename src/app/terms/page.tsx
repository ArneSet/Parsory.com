import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of service for Parsory.com — An Orchspire Product.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#E6E9F5]">
        Terms of Service
      </h1>
      <div className="space-y-4 rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6 text-sm leading-relaxed text-[#9BA3B3]">
        <p>
          By using Parsory.com (&ldquo;An Orchspire Product&rdquo;), you agree
          to scan only publicly accessible websites and never attempt to probe
          private networks, bypass rate limits, or disrupt third-party
          infrastructure.
        </p>
        <p>
          All automated analysis scores, generated{" "}
          <code className="text-[#E6E9F5]">llms.txt</code> files, and Fix-Pack
          recommendations are provided as deterministic engineering guidance on
          an &ldquo;as-is&rdquo; basis.
        </p>
      </div>
    </div>
  );
}
