"use client";

import clsx from "clsx";
import { motion } from "framer-motion";

import { LOCALES, type Locale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";

const LABEL: Record<Locale, { short: string; long: string }> = {
  en: { short: "EN", long: "English" },
  fr: { short: "FR", long: "Français" },
};

/**
 * Compact "EN | FR" segmented control (44 px targets). Remembers the choice on this device and
 * switches in place: client text changes at once, server text follows via router.refresh().
 */
export function LanguageSwitch({ className, layoutId = "lang-switch" }: { className?: string; layoutId?: string }) {
  const { locale, setLocale, t } = useT();
  return (
    <div
      role="radiogroup"
      aria-label={t.common.language}
      className={clsx("relative inline-flex shrink-0 items-center rounded-full border border-glass bg-charcoal/60 p-0.5", className)}
    >
      {LOCALES.map((l) => {
        const active = l === locale;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={active}
            lang={l}
            title={LABEL[l].long}
            aria-label={LABEL[l].long}
            onClick={() => (active ? undefined : setLocale(l))}
            className={clsx(
              "relative inline-flex h-11 min-w-11 items-center justify-center rounded-full px-2.5 text-micro font-medium tracking-[0.12em] transition-colors duration-200",
              active ? "text-pearl" : "text-ash hover:text-pearl",
            )}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={transition.petal}
                className="absolute inset-0 rounded-full border border-magenta/60 bg-magenta/15"
              />
            ) : null}
            <span className="relative">{LABEL[l].short}</span>
          </button>
        );
      })}
    </div>
  );
}
