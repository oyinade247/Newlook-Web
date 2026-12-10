"use client";

import clsx from "clsx";
import { useState } from "react";

import { Btn, Input } from "@/components/admin/kit";
import { STUDIO_TZ } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

/**
 * Period control shared by Overview and Payments: preset pills (today, last 7 / 30 days, this month)
 * plus a custom from–to range of up to 366 days, in studio dates (YYYY-MM-DD, inclusive).
 */
export type Preset = "today" | "last7" | "last30" | "thisMonth" | "custom";
export type Range = { from: string; to: string };
const PRESETS: Exclude<Preset, "custom">[] = ["today", "last7", "last30", "thisMonth"];

const DAY = 86_400_000;
export const studioToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(new Date());
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY) + 1;

export function presetRange(p: Exclude<Preset, "custom">): Range {
  const today = studioToday();
  if (p === "today") return { from: today, to: today };
  if (p === "last7") return { from: addDays(today, -6), to: today };
  if (p === "thisMonth") return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: addDays(today, -29), to: today };
}

/** `const period = usePeriod(); period.range` feeds the query; render `<PeriodPicker period={period} />`. */
export function usePeriod(initial: Exclude<Preset, "custom"> = "last30") {
  const [preset, setPreset] = useState<Preset>(initial);
  const [range, setRange] = useState<Range>(() => presetRange(initial));
  return { preset, setPreset, range, setRange };
}
export type Period = ReturnType<typeof usePeriod>;

export function PeriodPicker({ period, className }: { period: Period; className?: string }) {
  const { a, fmt } = useAdminT();
  const copy = a.overview.period;
  const { preset, setPreset, range, setRange } = period;
  const [draft, setDraft] = useState(range);
  const [draftError, setDraftError] = useState<string | null>(null);

  const choose = (p: Preset) => {
    setPreset(p);
    setDraftError(null);
    if (p === "custom") setDraft(range);
    else setRange(presetRange(p));
  };

  const applyCustom = () => {
    const n = draft.from && draft.to ? daysBetween(draft.from, draft.to) : 0;
    if (n < 1 || n > 366) return setDraftError(copy.badRange);
    setDraftError(null);
    setRange(draft);
  };

  const days = daysBetween(range.from, range.to);
  const periodWords = range.from === range.to ? copy.single({ day: fmt.fullDay(range.from) }) : copy.range({ from: fmt.dateLong(range.from), to: fmt.dateLong(range.to) });

  return (
    <div className={clsx("mb-6 space-y-3", className)}>
      <div role="group" aria-label={copy.label} className="flex flex-wrap gap-2">
        {[...PRESETS, "custom" as const].map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={preset === p}
            onClick={() => choose(p)}
            className={clsx(
              "petal-sm border px-3.5 py-2 text-small transition-colors",
              preset === p ? "border-magenta/50 bg-magenta/15 text-pearl" : "border-glass text-ash hover:border-glass-strong hover:text-pearl",
            )}
          >
            {copy[p]}
          </button>
        ))}
      </div>
      {preset === "custom" ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            applyCustom();
          }}
        >
          <label className="block min-w-0">
            <span className="mb-1 block text-micro text-ash">{copy.from}</span>
            <Input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} className="w-44" />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-micro text-ash">{copy.to}</span>
            <Input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} className="w-44" />
          </label>
          <Btn type="submit" variant="primary">
            {copy.apply}
          </Btn>
          {draftError ? <p className="w-full text-small text-rose">{draftError}</p> : null}
        </form>
      ) : null}
      <p className="text-small text-ash" aria-live="polite">
        <span className="text-pearl">{periodWords}</span> · {copy.days({ n: days })}
      </p>
    </div>
  );
}
