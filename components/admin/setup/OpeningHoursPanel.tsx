"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";

import { Btn, ConfirmButton, InlineError, Input, Panel, Skeleton, errorMessage, useResource, useToast } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID, capitalize } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import { refreshOpeningHours, type OpeningDay, type OpeningHours } from "@/lib/openingHours";

const DOWS = [0, 1, 2, 3, 4, 5, 6];

type Row = { open: boolean; from: string; to: string };
type Week = Row[];

const DEFAULT_ROW: Row = { open: true, from: "09:00", to: "18:00" };

function toWeek(h: OpeningHours): Week {
  return DOWS.map((dow) => {
    const d = h.days.find((x) => x.day_of_week === dow);
    // Not configured yet: start from a sensible draft so the admin only adjusts it.
    if (!h.configured) return { ...DEFAULT_ROW, open: dow < 6 };
    return d ? { open: true, from: d.open_local, to: d.close_local } : { open: false, from: "09:00", to: "18:00" };
  });
}

const toDays = (w: Week): OpeningDay[] => w.flatMap((r, dow) => (r.open ? [{ day_of_week: dow, open_local: r.from, close_local: r.to }] : []));
const sameWeek = (a: Week, b: Week) => JSON.stringify(toDays(a)) === JSON.stringify(toDays(b));

/** The studio's weekly opening hours. The booking calendar only offers times inside them. */
export function OpeningHoursPanel() {
  const hours = useResource(() => api<OpeningHours>(`/scheduling/opening-hours/${STUDIO_LOCATION_ID}`, { cache: "no-store" }));
  const toast = useToast();
  const { a, t } = useAdminT();
  const m = a.settings.hours;
  const dayName = (dow: number) => capitalize(t.common.weekdays[dow] ?? "");
  const [week, setWeek] = useState<Week | null>(null);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (hours.data) setWeek(toWeek(hours.data));
  }, [hours.data]);

  if (hours.loading && !hours.data) {
    return (
      <Panel title={m.title}>
        <Skeleton rows={7} />
      </Panel>
    );
  }
  if (hours.error || !hours.data || !week) {
    return (
      <Panel title={m.title}>
        <InlineError error={hours.error ?? m.loadError} onRetry={hours.reload} />
      </Panel>
    );
  }

  const saved = toWeek(hours.data);
  const configured = hours.data.configured;
  const dirty = !configured || !sameWeek(week, saved);
  const rowError = (r: Row) => (!r.open ? null : !r.from || !r.to ? m.setBoth : r.to <= r.from ? m.closeAfterOpen : null);
  const errors = week.map(rowError);
  const noneOpen = week.every((r) => !r.open);
  const valid = errors.every((e) => !e) && !noneOpen;

  const setRow = (dow: number, patch: Partial<Row>) => setWeek((w) => (w ? w.map((r, i) => (i === dow ? { ...r, ...patch } : r)) : w));
  const copyMonday = () => setWeek((w) => (w ? w.map((r, i) => (i >= 1 && i <= 4 ? { ...w[0]! } : r)) : w));

  const put = async (days: OpeningDay[], success: string) => {
    setSaving(true);
    setApiError(null);
    try {
      const next = await api<OpeningHours>(`/admin/opening-hours/${STUDIO_LOCATION_ID}`, { method: "PUT", auth: true, body: { days } });
      hours.setData(next);
      void refreshOpeningHours();
      toast(success);
    } catch (e) {
      setApiError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel
      title={m.title}
      description={m.description}
    >
      {!configured ? (
        <p className="petal-sm mb-5 border border-rose/30 bg-magenta/8 px-4 py-3 text-small text-pearl/90">
          {m.notConfigured}
        </p>
      ) : null}

      <ul className="divide-y divide-glass">
        {week.map((r, dow) => (
          <li key={dow} className="grid gap-3 py-3 sm:grid-cols-[9rem_7.5rem_1fr] sm:items-center">
            <div className="flex items-center justify-between gap-3 sm:contents">
              <span className={clsx("text-small", r.open ? "text-pearl" : "text-ash")}>{dayName(dow)}</span>
              <button
                type="button"
                role="switch"
                aria-checked={r.open}
                aria-label={m.dayOpen({ day: dayName(dow) })}
                onClick={() => setRow(dow, { open: !r.open })}
                className="flex min-h-11 items-center gap-2.5 text-small"
              >
                <span className={clsx("relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200", r.open ? "border-magenta bg-magenta" : "border-glass-strong bg-charcoal-2")}>
                  <span className={clsx("absolute top-0.5 size-[18px] rounded-full bg-pearl transition-[left,right]", r.open ? "right-0.5" : "left-0.5")} />
                </span>
                <span className={r.open ? "text-pearl" : "text-ash"}>{r.open ? t.common.open : t.common.closed}</span>
              </button>
            </div>
            {r.open ? (
              <div>
                <div className="flex items-center gap-2">
                  <label className="min-w-0 flex-1 sm:max-w-36">
                    <span className="sr-only">{m.opensAt({ day: dayName(dow) })}</span>
                    <Input type="time" step={900} value={r.from} onChange={(e) => setRow(dow, { from: e.target.value })} className="min-h-11 tabular-nums" />
                  </label>
                  <span className="text-small text-ash">{m.to}</span>
                  <label className="min-w-0 flex-1 sm:max-w-36">
                    <span className="sr-only">{m.closesAt({ day: dayName(dow) })}</span>
                    <Input type="time" step={900} value={r.to} onChange={(e) => setRow(dow, { to: e.target.value })} className="min-h-11 tabular-nums" />
                  </label>
                </div>
                {errors[dow] ? <p className="mt-1.5 text-micro text-magenta">{errors[dow]}</p> : null}
              </div>
            ) : (
              <p className="text-small text-ash">{m.closedDay}</p>
            )}
          </li>
        ))}
      </ul>

      {noneOpen ? <p className="mt-3 text-micro text-magenta">{m.noneOpen}</p> : null}
      {apiError ? <p className="mt-3 text-small text-magenta" role="alert">{apiError}</p> : null}

      <div className="mt-5 flex flex-col-reverse gap-2 border-t border-glass pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" className="min-h-11" onClick={copyMonday} disabled={saving}>
            {m.copyMonday}
          </Btn>
          {configured ? (
            <ConfirmButton variant="quiet" confirmLabel={m.stopConfirm} onConfirm={() => put([], m.removed)} disabled={saving}>
              {m.stop}
            </ConfirmButton>
          ) : null}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {configured && dirty ? (
            <Btn variant="quiet" className="min-h-11" onClick={() => setWeek(saved)} disabled={saving}>
              {m.discard}
            </Btn>
          ) : null}
          <Btn variant="primary" className="min-h-11" onClick={() => put(toDays(week), m.saved)} disabled={saving || !valid || !dirty}>
            {saving ? t.common.saving : m.save}
          </Btn>
        </div>
      </div>
    </Panel>
  );
}
