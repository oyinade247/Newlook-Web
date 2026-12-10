import { cookies, headers } from "next/headers";

import { formatters, type Formatters } from "@/lib/format";

import { LOCALE_COOKIE, resolveLocale, type Locale } from "./config";
import { errorText, messages, type Messages } from "./index";

/** The request's locale: the `nl_locale` cookie if set, else French when the browser prefers it. */
export async function getLocale(): Promise<Locale> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  return resolveLocale(c.get(LOCALE_COOKIE)?.value, h.get("accept-language"));
}

/** Server components: `const { t, fmt } = await getT();` */
export async function getT(): Promise<{ t: Messages; locale: Locale; fmt: Formatters; err: (e: unknown) => string }> {
  const locale = await getLocale();
  return { t: messages[locale], locale, fmt: formatters(locale), err: (e: unknown) => errorText(e, locale) };
}
