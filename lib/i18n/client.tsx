"use client";

import { useRouter } from "next/navigation";
import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { formatters, type Formatters } from "@/lib/format";

import { LOCALE_COOKIE, LOCALE_STORAGE_KEY, isLocale, setRuntimeLocale, type Locale } from "./config";
import { errorText, messages, type Messages } from "./index";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

const ONE_YEAR = 60 * 60 * 24 * 365;
const hasLocaleCookie = () => document.cookie.split(/;\s*/).some((c) => c.startsWith(`${LOCALE_COOKIE}=`));

/**
 * Holds the active locale for client components. The root layout resolves the first value on the
 * server (cookie, else Accept-Language) so server and client render the same language. Switching
 * writes the cookie (and a localStorage mirror), re-renders client components at once, and
 * refreshes server components in place: no full reload, so the basket and an open booking survive.
 */
export function LocaleProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  if (typeof window !== "undefined") setRuntimeLocale(locale);

  // A server refresh can bring a new value (e.g. the cookie changed in another tab).
  useEffect(() => setLocaleState(initialLocale), [initialLocale]);

  const setLocale = useCallback(
    (next: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        /* private mode: the cookie is enough */
      }
      setRuntimeLocale(next);
      document.documentElement.lang = next;
      setLocaleState(next);
      startTransition(() => router.refresh());
    },
    [router],
  );

  // Cookie cleared but the device remembers a choice: restore it. Otherwise keep the mirror current.
  useEffect(() => {
    try {
      if (hasLocaleCookie()) {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
        return;
      }
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isLocale(saved) && saved !== locale) setLocale(saved);
    } catch {
      /* storage blocked */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used inside LocaleProvider (root layout)");
  return ctx;
}

/**
 * `const { t, fmt, locale } = useT();` then `t.booking.title`, `t.booking.total({ amount })`,
 * `fmt.fullDay(iso)`, `err(e)` for a caught error in the active language.
 */
export function useT(): { t: Messages; locale: Locale; fmt: Formatters; err: (e: unknown) => string; setLocale: (l: Locale) => void } {
  const { locale, setLocale } = useLocale();
  return useMemo(
    () => ({ t: messages[locale], locale, fmt: formatters(locale), err: (e: unknown) => errorText(e, locale), setLocale }),
    [locale, setLocale],
  );
}
