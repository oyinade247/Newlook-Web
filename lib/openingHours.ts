"use client";

/**
 * The studio's weekly opening hours and upcoming whole-studio closures, fetched once per page
 * and shared by every calendar (customer booking sheet, front desk, footer). Studio time is
 * Abidjan (UTC+0), so local wall times and UTC line up.
 */

import { useEffect, useState } from "react";

import { api } from "./api";
import { STUDIO_LOCATION_ID, capitalize } from "./format";
import type { Locale } from "./i18n/config";
import { messages } from "./i18n";

/** day_of_week: 0 = Monday … 6 = Sunday. Times are "HH:MM" in studio time. */
export type OpeningDay = { day_of_week: number; open_local: string; close_local: string };
export type StudioClosure = { start_utc: string; end_utc: string };
export type OpeningHours = {
  location_id: string;
  /** False when the studio has no hours set: booking then follows each team member's shifts only. */
  configured: boolean;
  days: OpeningDay[];
  /** Upcoming whole-studio closures. Older APIs leave this out. */
  closures?: StudioClosure[];
};

const TTL_MS = 5 * 60_000;
let cached: { value: OpeningHours | null; at: number } | null = null;
let inflight: Promise<OpeningHours | null> | null = null;
const listeners = new Set<(v: OpeningHours | null) => void>();

/** Load (or reuse) the opening hours. A failed load resolves to null so calendars still work. */
export function loadOpeningHours(force = false): Promise<OpeningHours | null> {
  if (!force && cached && Date.now() - cached.at < TTL_MS) return Promise.resolve(cached.value);
  if (!force && inflight) return inflight;
  const p = api<OpeningHours>(`/scheduling/opening-hours/${STUDIO_LOCATION_ID}`, { cache: "no-store" })
    .catch(() => (cached?.value ?? null))
    .then((value) => {
      cached = { value, at: Date.now() };
      if (inflight === p) inflight = null;
      listeners.forEach((l) => l(value));
      return value;
    });
  inflight = p;
  return p;
}

/** Fetch again now, e.g. after an admin edit or when a booking was refused as closed. */
export const refreshOpeningHours = () => loadOpeningHours(true);

/** Opening hours for this page. `ready` is false until the first answer (or failure). */
export function useOpeningHours(): { hours: OpeningHours | null; ready: boolean } {
  const [state, setState] = useState<{ hours: OpeningHours | null; ready: boolean }>(() => ({ hours: cached?.value ?? null, ready: Boolean(cached) }));
  useEffect(() => {
    const on = (v: OpeningHours | null) => setState({ hours: v, ready: true });
    listeners.add(on);
    void loadOpeningHours().then(on);
    return () => {
      listeners.delete(on);
    };
  }, []);
  return state;
}

/** 0 = Monday … 6 = Sunday for a YYYY-MM-DD studio date. */
export const weekdayOf = (isoDate: string) => (new Date(`${isoDate}T12:00:00Z`).getUTCDay() + 6) % 7;

const nextDay = (isoDate: string) => new Date(Date.parse(`${isoDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export type DayStatus =
  | { closed: false; open: string | null; close: string | null }
  | { closed: true; why: "weekly" | "closure" };

/**
 * Whether the studio takes bookings on a date. A day is closed when its weekday has no hours, or
 * when a whole-studio closure covers all of that day's opening hours. `extra` adds closures the
 * caller already knows about (the front desk reads them from the admin list).
 */
export function dayStatus(hours: OpeningHours | null, isoDate: string, extra: StudioClosure[] = []): DayStatus {
  const configured = Boolean(hours?.configured && hours.days.length);
  const day = configured ? hours!.days.find((d) => d.day_of_week === weekdayOf(isoDate)) : undefined;
  if (configured && !day) return { closed: true, why: "weekly" };
  const from = Date.parse(`${isoDate}T${day ? day.open_local : "00:00"}:00Z`);
  const to = day ? Date.parse(`${isoDate}T${day.close_local}:00Z`) : Date.parse(`${nextDay(isoDate)}T00:00:00Z`);
  const covered = [...(hours?.closures ?? []), ...extra].some((c) => Date.parse(c.start_utc) <= from && Date.parse(c.end_utc) >= to);
  if (covered) return { closed: true, why: "closure" };
  return { closed: false, open: day?.open_local ?? null, close: day?.close_local ?? null };
}

/** Weekday name for 0 = Monday … 6 = Sunday ("lundi" / "Monday"). */
export const dayName = (dow: number, locale: Locale) => messages[locale].common.weekdays[dow] ?? "";

/** The week grouped into runs of days with the same hours, for the footer and contact area. */
export function weekSummary(hours: OpeningHours | null, locale: Locale): { days: string; hours: string | null }[] {
  const names = messages[locale].common.weekdays;
  const short = messages[locale].common.weekdaysShort;
  if (!hours?.configured || !hours.days.length) return [];
  const byDay = new Map(hours.days.map((d) => [d.day_of_week, `${d.open_local} – ${d.close_local}`]));
  const rows: { from: number; to: number; hours: string | null }[] = [];
  for (let d = 0; d < 7; d++) {
    const h = byDay.get(d) ?? null;
    const last = rows[rows.length - 1];
    if (last && last.hours === h) last.to = d;
    else rows.push({ from: d, to: d, hours: h });
  }
  return rows.map((r) => ({
    days: capitalize(r.from === r.to ? names[r.from]! : `${short[r.from]} – ${short[r.to]}`),
    hours: r.hours,
  }));
}
