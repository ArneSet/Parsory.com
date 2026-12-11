import { useEffect, useRef, useState } from "react";

type Locale = "en" | "de";

/** Present local replies with a short beat. Replacing or clearing a reply cancels its delivery. */
export function useReplyPause() {
  const [pendingLocale, setPendingLocale] = useState<Locale | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const sequence = useRef(0);
  useEffect(() => () => {
    sequence.current++;
    window.clearTimeout(timer.current);
  }, []);

  function cancel() {
    sequence.current++;
    window.clearTimeout(timer.current);
    setPendingLocale(null);
  }

  function deliver<T>(locale: Locale, result: T | Promise<T>, onReady: (value: T) => void) {
    window.clearTimeout(timer.current);
    const turn = ++sequence.current;
    setPendingLocale(locale);
    const beat = new Promise<void>((resolve) => { timer.current = window.setTimeout(resolve, 560); });
    void Promise.all([result, beat]).then(([value]) => {
      if (sequence.current !== turn) return;
      setPendingLocale(null);
      onReady(value);
    }, () => {
      if (sequence.current === turn) setPendingLocale(null);
    });
  }

  return { pendingLocale, deliver, cancel };
}

export function ReplyPending({ locale }: { locale: Locale }) {
  return (
    <span role="status" lang={locale} className="inline-flex items-center gap-2.5 px-1 py-2 text-[13px] text-[#c6bece]">
      <span aria-hidden="true" className="parsory-spinner size-6" />
      {locale === "de" ? "Einen Moment …" : "One moment…"}
    </span>
  );
}
