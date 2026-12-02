"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { LEGAL_POLICY_VERSION } from "@/config/legal";
import { EYEBROW_CLASS } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";

export type LegalLang = "de" | "en";
export type LegalKey = "impressum" | "datenschutz" | "agb" | "widerruf" | "kuendigen";

const LEGAL_LINKS: ReadonlyArray<{
  key: LegalKey;
  labelDe: string;
  labelEn: string;
  hrefDe: string;
  hrefEn: string;
}> = [
  {
    key: "impressum",
    labelDe: "Impressum",
    labelEn: "Legal Notice",
    hrefDe: "/impressum",
    hrefEn: "/legal-notice",
  },
  {
    key: "datenschutz",
    labelDe: "Datenschutz",
    labelEn: "Privacy",
    hrefDe: "/datenschutz",
    hrefEn: "/privacy",
  },
  {
    key: "agb",
    labelDe: "AGB",
    labelEn: "Terms",
    hrefDe: "/agb",
    hrefEn: "/terms",
  },
  {
    key: "widerruf",
    labelDe: "Widerruf",
    labelEn: "Withdrawal",
    hrefDe: "/widerruf",
    hrefEn: "/withdrawal",
  },
  {
    key: "kuendigen",
    labelDe: "Vertrag kündigen",
    labelEn: "Cancel Subscription",
    hrefDe: "/kuendigen",
    hrefEn: "/cancel-subscription",
  },
];

interface LegalPageProps {
  current: LegalKey;
  defaultLang?: LegalLang;
  titleDe: string;
  titleEn: string;
  subtitleDe?: string;
  subtitleEn?: string;
  contentDe: ReactNode;
  contentEn: ReactNode;
}

/**
 * Precision bilingual (DE / EN) statutory legal layout matching Parsory's
 * dark obsidian surface system. Explicitly marks the German text as the
 * legally binding version (rechtsverbindliche Fassung).
 */
export function LegalPage({
  current,
  defaultLang = "de",
  titleDe,
  titleEn,
  subtitleDe,
  subtitleEn,
  contentDe,
  contentEn,
}: LegalPageProps) {
  const [lang, setLang] = useState<LegalLang>(defaultLang);
  const title = lang === "de" ? titleDe : titleEn;
  const subtitle = lang === "de" ? subtitleDe : subtitleEn;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
      {/* Legal document navigation */}
      <nav
        aria-label={lang === "de" ? "Rechtliche Seiten" : "Legal pages"}
        className="flex flex-wrap items-center gap-x-1 gap-y-0 border-b border-white/[0.07]"
      >
        {LEGAL_LINKS.map((link) => {
          const active = link.key === current;
          const href = lang === "de" ? link.hrefDe : link.hrefEn;
          const label = lang === "de" ? link.labelDe : link.labelEn;
          return (
            <Link
              key={link.key}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6A5CFF]/80 sm:min-h-10",
                active
                  ? "border-[#F5F6FA] text-[#F5F6FA]"
                  : "border-transparent text-[#8A93A5] hover:text-[#D5DAE8]",
              )}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Header + DE/EN language toggle */}
      <div className="mt-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className={EYEBROW_CLASS}>
            {lang === "de" ? "Rechtliches & Compliance" : "Legal & Compliance"}
            <span className="mx-2 text-[#5F6678]">&middot;</span>
            <span className="font-mono text-[#7D8597]">Stand {LEGAL_POLICY_VERSION}</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.035em] text-[#F5F6FA] sm:text-[2.4rem]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-3 text-[15px] leading-relaxed text-[#9BA3B3]">{subtitle}</p>
          )}
        </div>

        {/* Tactile DE / EN Switcher */}
        <div
          role="group"
          aria-label="Language / Sprache"
          className="inline-flex shrink-0 self-start rounded-xl border border-white/[0.08] bg-[#0B0B12] p-1"
        >
          <button
            type="button"
            onClick={() => setLang("de")}
            aria-pressed={lang === "de"}
            className={cn(
              "inline-flex min-h-9 items-center rounded-lg px-3 font-mono text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
              lang === "de"
                ? "bg-[#1C1D2B] text-[#F5F6FA] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                : "text-[#8A93A5] hover:text-[#D5DAE8]",
            )}
          >
            DE
          </button>
          <button
            type="button"
            onClick={() => setLang("en")}
            aria-pressed={lang === "en"}
            className={cn(
              "inline-flex min-h-9 items-center rounded-lg px-3 font-mono text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#6A5CFF]/80",
              lang === "en"
                ? "bg-[#1C1D2B] text-[#F5F6FA] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                : "text-[#8A93A5] hover:text-[#D5DAE8]",
            )}
          >
            EN
          </button>
        </div>
      </div>

      {/* Statutory binding language notice */}
      <div className="mt-6 rounded-xl border border-white/[0.07] bg-[#101018] px-4 py-3 text-[13px] leading-relaxed text-[#9BA3B3]">
        {lang === "de" ? (
          <>
            <strong className="font-semibold text-[#F5F6FA]">Rechtsverbindliche Fassung (Deutsch):</strong>{" "}
            Für alle gesetzlichen Pflichtangaben, Vertragsbedingungen und Verbraucherbelehrungen ist
            ausschließlich die deutsche Fassung maßgeblich. Eine unverbindliche englische Übersetzung
            steht oben rechts über <span className="font-mono text-[#E6E9F5]">EN</span> zur Verfügung.
          </>
        ) : (
          <>
            <strong className="font-semibold text-[#F5F6FA]">Non-binding English translation:</strong>{" "}
            The German version (<span className="font-mono text-[#E6E9F5]">DE</span>) is the sole
            legally binding version (<em>rechtsverbindliche Fassung</em>) under German and EU law.
            This English version is provided for international convenience only.
          </>
        )}
      </div>

      {/* Legal body */}
      <article
        lang={lang}
        className="mt-8 space-y-8 text-[15px] leading-[1.75] text-[#B7BDCB] [&_a]:text-[#F5F6FA] [&_a]:underline [&_a]:decoration-white/25 [&_a]:underline-offset-2 [&_a:hover]:decoration-white/60 [&_code]:rounded [&_code]:border [&_code]:border-white/[0.08] [&_code]:bg-[#0B0B12] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_code]:text-[#E6E9F5] [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-[#F5F6FA] [&_h3]:text-[15px] [&_h3]:font-semibold [&_h3]:text-[#E6E9F5] [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-semibold [&_strong]:text-[#F5F6FA]"
      >
        {lang === "de" ? contentDe : contentEn}
      </article>
    </div>
  );
}
