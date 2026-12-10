import { intlLocale, type Locale } from "./i18n/config";

/** Studio timezone: Abidjan (UTC+0, no DST). All slot times display in studio time. */
export const STUDIO_TZ = "Africa/Abidjan";
export const STUDIO_LOCATION_ID = "019377a0-1111-7000-8000-000000000001";

/**
 * XOF has no minor unit in daily use: the API sends centimes (minor), customers see whole francs.
 * Same in both languages: "26 500 FCFA" (fr-FR grouping, narrow no-break space).
 */
export function fcfa(minor: number): string {
  const whole = Math.round(minor / 100);
  return `${new Intl.NumberFormat("fr-FR").format(whole)} FCFA`;
}

/** Plain number with locale grouping ("1 200" in French, "1,200" in English). */
export const num = (n: number, locale: Locale) => new Intl.NumberFormat(intlLocale(locale)).format(n);

/** "45 min", "1 h", "1 h 30": reads naturally in both languages. */
export function minutes(total: number): string {
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

/** A date-only "YYYY-MM-DD" is read as noon UTC so it never slips a day; anything else is parsed as-is. */
const toDate = (iso: string) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00Z` : iso);

/** Locale-aware date/time in studio time. Prefer the named helpers below; use this for one-offs. */
export function formatDate(iso: string, locale: Locale, opts: Intl.DateTimeFormatOptions, timeZone = STUDIO_TZ): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { ...opts, timeZone }).format(toDate(iso));
}

/** "14:30" (24-hour in both languages). */
export function timeLabel(isoUtc: string, locale: Locale = "en"): string {
  return formatDate(isoUtc, locale, { hour: "2-digit", minute: "2-digit" });
}

/** Calendar chip parts: { weekday: "lun.", day: "7", month: "juin" } / { "Mon", "7", "Jun" }. */
export function dayLabel(isoDate: string, locale: Locale): { weekday: string; day: string; month: string } {
  return {
    weekday: formatDate(isoDate, locale, { weekday: "short" }),
    day: formatDate(isoDate, locale, { day: "numeric" }),
    month: formatDate(isoDate, locale, { month: "short" }),
  };
}

/** "lundi 7 juin à 14:30" / "Monday 7 June at 14:30". */
export function longDate(isoUtc: string, locale: Locale): string {
  return formatDate(isoUtc, locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

/** "lundi 7 juin" / "Monday 7 June". */
export const fullDay = (iso: string, locale: Locale) => formatDate(iso, locale, { weekday: "long", day: "numeric", month: "long" });

/** "7 juin" / "7 June". */
export const dayMonth = (iso: string, locale: Locale) => formatDate(iso, locale, { day: "numeric", month: "long" });

/** "7 juin 2026" / "7 June 2026". */
export const dateLong = (iso: string, locale: Locale) => formatDate(iso, locale, { day: "numeric", month: "long", year: "numeric" });

/** "7 juin 2026" / "7 Jun 2026" (short month). */
export const dateShort = (iso: string, locale: Locale) => formatDate(iso, locale, { day: "numeric", month: "short", year: "numeric" });

/** "7 juin, 14:30" / "7 Jun, 14:30". */
export const dateTimeShort = (iso: string, locale: Locale) =>
  formatDate(iso, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** "lun. 7 juin, 14:30" / "Mon 7 Jun, 14:30". */
export const weekdayDateTime = (iso: string, locale: Locale) =>
  formatDate(iso, locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Capitalise the first letter (French weekdays and months are lower-case mid-sentence, not at line start). */
export const capitalize = (s: string) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);

/** Next `count` calendar days in studio time, as YYYY-MM-DD. */
export function upcomingDays(count: number, startOffset = 1): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = startOffset; i < startOffset + count; i++) {
    const d = new Date(now.getTime() + i * 86_400_000);
    out.push(new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(d));
  }
  return out;
}

/** Every locale-aware helper bound to one locale; `useT().fmt` and `getT().fmt` return this. */
export function formatters(locale: Locale) {
  return {
    locale,
    fcfa,
    minutes,
    num: (n: number) => num(n, locale),
    time: (iso: string) => timeLabel(iso, locale),
    dayLabel: (iso: string) => dayLabel(iso, locale),
    longDate: (iso: string) => longDate(iso, locale),
    fullDay: (iso: string) => fullDay(iso, locale),
    dayMonth: (iso: string) => dayMonth(iso, locale),
    dateLong: (iso: string) => dateLong(iso, locale),
    dateShort: (iso: string) => dateShort(iso, locale),
    dateTimeShort: (iso: string) => dateTimeShort(iso, locale),
    weekdayDateTime: (iso: string) => weekdayDateTime(iso, locale),
    date: (iso: string, opts: Intl.DateTimeFormatOptions, timeZone?: string) => formatDate(iso, locale, opts, timeZone),
  };
}
export type Formatters = ReturnType<typeof formatters>;

