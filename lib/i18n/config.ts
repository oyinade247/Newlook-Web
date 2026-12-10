/**
 * Locale settings shared by the server (layout, getT) and the client (LocaleProvider, switch).
 * No React and no Next imports here, so both sides (and middleware) can use it.
 */

export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];

/** Cookie that remembers the visitor's explicit choice. Server components read it; the switch writes it. */
export const LOCALE_COOKIE = "nl_locale";
/** localStorage mirror of the cookie, so a cleared cookie can be restored on the next visit. */
export const LOCALE_STORAGE_KEY = "nl_locale";
export const DEFAULT_LOCALE: Locale = "en";

export const isLocale = (v: unknown): v is Locale => v === "en" || v === "fr";

/** BCP 47 tag for Intl formatters: French as written in France/Côte d'Ivoire, British English (24 h clock). */
export const intlLocale = (l: Locale) => (l === "fr" ? "fr-FR" : "en-GB");

/**
 * First visit (no cookie): French when the browser's preferred language is French, English otherwise.
 * "Preferred" = the highest-q language in Accept-Language, ties keep header order.
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: (tag ?? "").toLowerCase(), q: q ? Number(q.slice(2)) || 0 : 1, i };
    })
    .filter((x) => x.tag && x.tag !== "*" && x.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i);
  const top = ranked[0]?.tag ?? "";
  return top === "fr" || top.startsWith("fr-") ? "fr" : DEFAULT_LOCALE;
}

/** Resolve the locale for a request: explicit cookie first, then the browser's language. */
export const resolveLocale = (cookieValue: string | null | undefined, acceptLanguage: string | null | undefined): Locale =>
  isLocale(cookieValue) ? cookieValue : negotiateLocale(acceptLanguage);

/** Plural pick. French treats 0 and 1 as singular ("0 article", "1 article", "2 articles"). */
export function plural(locale: Locale, n: number, one: string, other: string): string {
  const singular = locale === "fr" ? Math.abs(n) < 2 : n === 1;
  return singular ? one : other;
}

/*
 * Runtime locale for code that runs outside React (ApiError messages, plain helpers). The client
 * LocaleProvider keeps it in sync; on the server it stays at the default, so server code passes
 * the locale explicitly instead.
 */
let runtime: Locale = DEFAULT_LOCALE;
export const setRuntimeLocale = (l: Locale) => {
  runtime = l;
};
export const runtimeLocale = (): Locale => runtime;
