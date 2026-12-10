"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { STUDIO_TZ, fcfa, formatDate } from "@/lib/format";
import { messages, type Locale } from "@/lib/i18n";
import type { Promotion } from "@/lib/types";

/** Today in studio time, YYYY-MM-DD. */
export const studioToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(new Date());

let cache: Promise<Promotion[]> | null = null;

/** Current and upcoming festival discounts (public). One request per page load. */
export function usePromotions(): Promotion[] {
  const [list, setList] = useState<Promotion[]>([]);
  useEffect(() => {
    cache ??= api<{ items: Promotion[] }>("/scheduling/promotions", { cache: "no-store" })
      .then((r) => r.items ?? [])
      .catch(() => {
        cache = null;
        return [];
      });
    let live = true;
    void cache.then((p) => live && setList(p));
    return () => {
      live = false;
    };
  }, []);
  return list;
}

export const isRunningOn = (p: Promotion, day: string) => p.is_active && p.starts_on <= day && day <= p.ends_on;

/** Does this discount cover the treatment? Empty disciplines and treatments means every treatment. */
export function promotionCovers(p: Promotion, s: { id: string; discipline: string }): boolean {
  if (!p.disciplines.length && !p.service_ids.length) return true;
  return p.disciplines.includes(s.discipline) || p.service_ids.includes(s.id);
}

/** "−20%" or "−2 000 FCFA". */
export const promotionAmount = (p: Pick<Promotion, "discount_type" | "percent_off" | "amount_off_minor">) =>
  p.discount_type === "PERCENT" ? `−${p.percent_off ?? 0}%` : `−${fcfa(p.amount_off_minor ?? 0)}`;

/** "Tabaski glow −20%: −3 600 FCFA". Falls back to the name alone if the discount isn't in the list. */
export function savingLabel(name: string, discountMinor: number, promos: Promotion[], locale: Locale = "en"): string {
  const p = promos.find((x) => x.name === name);
  // French typography: a space before "%" and ":".
  const fr = locale === "fr";
  const pct = p?.discount_type === "PERCENT" ? ` −${p.percent_off}${fr ? "\u00a0%" : "%"}` : "";
  return `${name}${pct}${fr ? "\u00a0:" : ":"} −${fcfa(discountMinor)}`;
}

/** "7 June" / "7 juin" for a YYYY-MM-DD date. */
export const dayMonth = (iso: string, locale: Locale = "en") => formatDate(iso, locale, { day: "numeric", month: "long" }, "UTC");

/** "5 to 8 June", "30 November to 3 December", "5 June" ("5 au 8 juin" in French). */
export function dateRange(from: string, to: string, locale: Locale = "en"): string {
  if (from === to) return dayMonth(from, locale);
  const [a, b] = [dayMonth(from, locale), dayMonth(to, locale)];
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return messages[locale].booking.promo.range({ from: sameMonth ? (a.split(" ")[0] ?? a) : a, to: b });
}

/** "nails treatments", "nails and lashes treatments", "Gel manicure and Lash lift", "every treatment". */
export function scopeLabel(
  p: Pick<Promotion, "disciplines" | "service_ids">,
  serviceName: (id: string) => string | undefined,
  locale: Locale = "en",
  lineLabel?: (code: string) => string,
): string {
  const m = messages[locale];
  const join = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} ${m.booking.rules.and} ${xs[xs.length - 1]}`);
  const names = p.service_ids.map(serviceName).filter((x): x is string => Boolean(x));
  const kinds = p.disciplines.map((d) => (lineLabel ? lineLabel(d) : (m.common.disciplines[d] ?? d)).toLowerCase());
  const parts: string[] = [];
  if (kinds.length) parts.push(m.booking.promo.kindTreatments({ kinds: join(kinds) }));
  if (names.length) parts.push(names.length > 3 ? m.booking.promo.chosenCount({ n: names.length }) : join(names));
  return parts.length ? join(parts) : m.booking.promo.every;
}
