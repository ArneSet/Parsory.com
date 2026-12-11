import { ArrowRight, ListOrdered } from "lucide-react";

type GuideLocale = "en" | "de";

export function stepButtonLabel(locale: GuideLocale, nextStep: number) {
  if (locale === "de") return nextStep === 0 ? "Schritt für Schritt" : "Nächster Schritt";
  return nextStep === 0 ? "Walk me through it" : "Next step";
}

export function StepButton({ locale, nextStep, onClick }: { locale: GuideLocale; nextStep: number; onClick: () => void }) {
  const Icon = nextStep === 0 ? ListOrdered : ArrowRight;
  return (
    <button
      type="button"
      lang={locale}
      onClick={onClick}
      className="inline-flex min-h-10 items-center gap-2 justify-self-start rounded-lg border border-[#D2B9E6]/20 bg-[#302636] px-3 text-[13px] font-medium text-[#EEE2F5] outline-none transition-colors hover:bg-[#3D3046] focus-visible:ring-2 focus-visible:ring-[#D5B9FC]"
    >
      <Icon aria-hidden="true" size={15} />
      {stepButtonLabel(locale, nextStep)}
    </button>
  );
}

export function StepProgress({ locale, index, total }: { locale: GuideLocale; index: number; total: number }) {
  return (
    <div lang={locale} className="flex items-center gap-3 text-[12px] font-medium text-[#D8C4E7]">
      {locale === "de" ? `Schritt ${index + 1} von ${total}` : `Step ${index + 1} of ${total}`}
      <span aria-hidden="true" className="h-[3px] w-16 overflow-hidden rounded-full bg-white/10">
        <span className="block h-full bg-[#CDA9E5]" style={{ width: `${100 * (index + 1) / total}%` }} />
      </span>
    </div>
  );
}
