"use client";

import clsx from "clsx";
import { useId, useMemo, useState } from "react";

import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import { intlLocale } from "@/lib/i18n/config";

export type DailyPoint = { date: string; received_minor: number; bookings: number };

/** Series colours, validated against the charcoal surface (dataviz validator, dark mode). */
const MONEY = "#FF1E8A";
const BOOKINGS = "#FF85C0";

/** Each day keeps at least this many px so long ranges scroll sideways instead of squashing. */
const MIN_COL = 9;

/** A clean axis maximum (1, 2, 2.5, 5 x 10^n) at or above `v`. */
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= v) return m * pow;
  return 10 * pow;
}

/**
 * Two small charts on one shared day axis: money received (columns) above bookings (columns).
 * Two measures of different scale -> two plots, never a dual axis. Hover, focus or tap a day for its values.
 */
export function DailyChart({ daily }: { daily: DailyPoint[] }) {
  const { a, fmt, locale } = useAdminT();
  const copy = a.overview.chart;
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const summaryId = useId();
  const n = daily.length;

  const { moneyMax, bookingsMax, total, totalBookings, best } = useMemo(() => {
    let maxM = 0;
    let maxB = 0;
    let sum = 0;
    let sumB = 0;
    let bestI = -1;
    daily.forEach((d, i) => {
      sum += d.received_minor;
      sumB += d.bookings;
      if (d.received_minor > maxM) {
        maxM = d.received_minor;
        bestI = i;
      }
      maxB = Math.max(maxB, d.bookings);
    });
    // Axis in whole francs, like every amount the studio sees.
    return { moneyMax: niceMax(maxM / 100) * 100, bookingsMax: Math.max(niceMax(maxB), 2), total: sum, totalBookings: sumB, best: bestI };
  }, [daily]);

  const compact = useMemo(() => new Intl.NumberFormat(intlLocale(locale), { notation: "compact", maximumFractionDigits: 1 }), [locale]);
  const shortDay = (iso: string) => fmt.date(iso, { day: "numeric", month: "short" });

  // About 4 date labels (they must fit a phone) along the axis, always including the first and last day.
  const step = Math.max(1, Math.ceil(n / 4));
  const showLabel = (i: number) => i === 0 || i === n - 1 || (i % step === 0 && n - 1 - i >= step * 0.8);

  const bestPt = best >= 0 ? daily[best] : undefined;
  const summary =
    total === 0 && totalBookings === 0
      ? copy.summaryEmpty({ days: n })
      : copy.summary({ days: n, total: fcfa(total), best: fcfa(bestPt?.received_minor ?? 0), bestDay: bestPt ? fmt.dayMonth(bestPt.date) : "-", bookings: totalBookings });

  const ticks = [0, 0.5, 1];

  const plot = (kind: "money" | "bookings") => {
    const max = kind === "money" ? moneyMax : bookingsMax;
    const height = kind === "money" ? 168 : 72;
    const color = kind === "money" ? MONEY : BOOKINGS;
    return (
      <div className="flex">
        {/* y axis, outside the scroller so it stays put */}
        <div className="sticky left-0 z-[1] w-11 shrink-0 bg-charcoal text-right text-[11px] tabular-nums text-ash" style={{ height }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-2 whitespace-nowrap" style={{ bottom: `${t * 100}%`, transform: "translateY(50%)" }}>
              {kind === "money" ? compact.format((max / 100) * t) : Math.round(max * t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1" style={{ height }}>
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-glass" style={{ bottom: `${t * 100}%` }} aria-hidden />
          ))}
          <div className="absolute inset-0 flex items-end">
            {daily.map((d, i) => {
              const v = kind === "money" ? d.received_minor : d.bookings;
              const h = v > 0 ? Math.max(2, (v / max) * height) : 0;
              return (
                <div key={d.date} className={clsx("flex h-full flex-1 items-end justify-center px-px", active === i && "bg-white/[0.04]")}>
                  {h ? (
                    <span
                      className="block w-full max-w-6 rounded-t-[4px] transition-opacity"
                      style={{ height: h, background: color, opacity: active === null || active === i ? 1 : 0.45 }}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const tip = active !== null ? daily[active] : null;
  const tipAlign = active === null ? "" : active < n * 0.2 ? "translate-x-0" : active > n * 0.8 ? "-translate-x-full" : "-translate-x-1/2";

  return (
    <figure aria-describedby={summaryId} className="min-w-0">
      <p id={summaryId} className="mb-4 text-small text-ash">
        {summary}
      </p>

      <div className="-mx-1 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        <div className="relative" style={{ minWidth: n * MIN_COL + 44 }} onMouseLeave={() => setActive(null)}>
          <p className="sticky left-0 mb-2 w-max pl-11 text-micro text-ash">{copy.moneyTitle}</p>
          {plot("money")}
          <p className="sticky left-0 mb-2 mt-5 w-max pl-11 text-micro text-ash">{copy.bookingsTitle}</p>
          {plot("bookings")}

          {/* x axis labels */}
          <div className="relative ml-11 mt-2 h-4 text-[11px] tabular-nums text-ash" aria-hidden>
            {daily.map((d, i) =>
              showLabel(i) ? (
                <span
                  key={d.date}
                  className={clsx("absolute whitespace-nowrap", i === 0 ? "" : i === n - 1 ? "-translate-x-full" : "-translate-x-1/2")}
                  style={{ left: i === n - 1 ? "100%" : `${((i + 0.5) / n) * 100}%` }}
                >
                  {shortDay(d.date)}
                </span>
              ) : null,
            )}
          </div>

          {/* hit targets: one per day, spanning both plots (bigger than the marks) */}
          <div className="absolute bottom-6 left-11 right-0 top-0 flex">
            {daily.map((d, i) => (
              <button
                key={d.date}
                type="button"
                className="h-full flex-1 focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                aria-label={`${fmt.fullDay(d.date)}: ${fcfa(d.received_minor)}, ${copy.tooltipBookings({ n: d.bookings })}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive((cur) => (cur === i ? null : cur))}
                onClick={() => setActive((cur) => (cur === i ? null : i))}
              />
            ))}
          </div>

          {tip && active !== null ? (
            <div
              role="status"
              className={clsx("pointer-events-none absolute top-6 z-10 min-w-36 rounded-xl border border-glass-strong bg-obsidian/95 px-3 py-2 text-small shadow-lg", tipAlign)}
              style={{ left: `calc(44px + (100% - 44px) * ${(active + 0.5) / n})` }}
            >
              <p className="text-micro text-ash">{fmt.fullDay(tip.date)}</p>
              <p className="mt-1 flex items-center gap-2">
                <span className="size-2 rounded-full" style={{ background: MONEY }} aria-hidden />
                <span className="font-medium">{fcfa(tip.received_minor)}</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="size-2 rounded-full" style={{ background: BOOKINGS }} aria-hidden />
                {copy.tooltipBookings({ n: tip.bookings })}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <button type="button" onClick={() => setTable((v) => !v)} className="mt-3 text-small text-magenta hover:text-rose" aria-expanded={table}>
        {table ? copy.hideTable : copy.showTable}
      </button>
      {table ? (
        <div className="mt-3 max-h-80 overflow-auto rounded-xl border border-glass">
          <table className="w-full text-small">
            <thead className="sticky top-0 bg-charcoal-2 text-left text-ash">
              <tr>
                <th className="px-3 py-2 font-normal">{copy.date}</th>
                <th className="px-3 py-2 text-right font-normal">{copy.money}</th>
                <th className="px-3 py-2 text-right font-normal">{copy.bookings}</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {daily.map((d) => (
                <tr key={d.date} className="border-t border-glass">
                  <td className="px-3 py-1.5">{fmt.dateShort(d.date)}</td>
                  <td className="px-3 py-1.5 text-right">{fcfa(d.received_minor)}</td>
                  <td className="px-3 py-1.5 text-right">{fmt.num(d.bookings)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </figure>
  );
}
