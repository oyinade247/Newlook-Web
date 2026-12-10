"use client";

import clsx from "clsx";

import { upcomingDays } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { dayName, dayStatus, useOpeningHours, weekSummary, weekdayOf } from "@/lib/openingHours";

/** The week's opening hours, read from the API so it always matches the booking calendar. */
export function OpeningHoursList({ className }: { className?: string }) {
  const { hours, ready } = useOpeningHours();
  const { t, locale } = useT();
  const rows = weekSummary(hours, locale);
  if (!ready) return <p className={clsx("animate-pulse text-ash/60", className)}>{t.common.hours.loading}</p>;
  if (!rows.length) return <p className={className}>{t.common.hours.none}</p>;
  return (
    <dl className={clsx("space-y-1", className)}>
      {rows.map((r) => (
        <div key={r.days} className="flex justify-between gap-4 sm:max-w-64">
          <dt>{r.days}</dt>
          <dd className="tabular-nums">{r.hours ?? t.common.closed}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One line for today: "Open today 09:00 – 20:00", or the next day the studio opens. */
export function OpenToday({ className }: { className?: string }) {
  const { hours } = useOpeningHours();
  const { t, locale } = useT();
  if (!hours?.configured || !hours.days.length) return null;
  const [today, ...next] = upcomingDays(15, 0);
  const now = dayStatus(hours, today!);
  if (!now.closed && now.open && now.close) {
    return <p className={className}>{t.common.hours.openToday({ open: now.open, close: now.close })}</p>;
  }
  const nextOpen = next.find((d) => !dayStatus(hours, d).closed);
  const s = nextOpen ? dayStatus(hours, nextOpen) : null;
  if (!nextOpen || !s || s.closed) return <p className={className}>{t.common.hours.closedToday}</p>;
  return <p className={className}>{t.common.hours.closedTodayOpenAgain({ day: dayName(weekdayOf(nextOpen), locale), open: s.open ?? "" })}</p>;
}
