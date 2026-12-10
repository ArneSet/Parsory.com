"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark" style={{ backgroundColor: "#06060A", colorScheme: "dark" }}>
      <body
        className="flex min-h-screen flex-col items-center justify-center bg-[#06060A] px-6 text-[#E6E9F5] antialiased"
        style={{
          margin: 0,
          minHeight: "100vh",
          backgroundColor: "#06060A",
          color: "#E6E9F5",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        }}
      >
        <main
          className="w-full max-w-lg rounded-2xl border border-white/[0.08] bg-[#101018] p-8"
          style={{
            backgroundColor: "#101018",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "16px",
            padding: "32px",
            maxWidth: "32rem",
            width: "100%",
          }}
        >
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#FB7185]">
            500 &middot; Application error
          </p>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#F5F6FA]">
            Parsory hit an unexpected error.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#9BA3B3]">
            Our server could not complete this request. Reload the page or return to the scanner.
          </p>
          {error.digest && (
            <p className="mt-4 font-mono text-xs text-[#7D8597]">Ref: {error.digest}</p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#F3F4F8] px-4 text-sm font-semibold text-[#09090F] hover:bg-white"
            >
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-white/[0.1] px-4 text-sm font-medium text-[#E6E9F5] hover:bg-white/[0.05]"
            >
              Back to Parsory
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
