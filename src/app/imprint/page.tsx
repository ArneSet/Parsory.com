import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Imprint",
  description: "Legal imprint for Parsory.com — An Orchspire Product.",
};

export default function ImprintPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#E6E9F5]">Imprint</h1>
      <div className="space-y-4 rounded-2xl border border-[rgba(155,163,179,0.14)] bg-[#131320] p-6 text-sm leading-relaxed text-[#9BA3B3]">
        <p className="text-[#E6E9F5] font-semibold">
          Parsory.com &mdash; An Orchspire Product
        </p>
        <p>
          Responsible for content in accordance with applicable statutory
          disclosure requirements: Orchspire / Arne Setkewitz.
        </p>
        <p>
          Contact:{" "}
          <a
            href="mailto:support@parsory.com"
            className="text-[#6A5CFF] hover:underline"
          >
            support@parsory.com
          </a>
        </p>
      </div>
    </div>
  );
}
