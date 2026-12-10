"use client";

import { useEffect, useState } from "react";

import { Btn, InlineError, Input, Sheet, Skeleton, Toggle, errorMessage, useAction } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { capitalize, STUDIO_LOCATION_ID } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { hhmm } from "./shared";
import type { Page, StaffMember, WorkingHours } from "./types";

/** The API uses Python's weekday(): 0 = Monday … 6 = Sunday (same order as t.common.weekdays). */
const DAY_INDEXES = [0, 1, 2, 3, 4, 5, 6] as const;

type Day = { works: boolean; start: string; end: string };
const defaultDay = (): Day => ({ works: false, start: "09:00", end: "18:00" });

export function WorkingHoursSheet({ member, onClose }: { member: StaffMember | null; onClose: () => void }) {
  const run = useAction();
  const { a, t } = useAdminT();
  const m = a.staff.hours;
  const dayName = (i: number) => t.common.weekdays[i] ?? "";
  const [days, setDays] = useState<Day[]>(() => DAY_INDEXES.map(defaultDay));
  const [splitDayIndexes, setSplitDayIndexes] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const locationId = member?.primary_location_id ?? STUDIO_LOCATION_ID;

  const load = async (m: StaffMember) => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api<Page<WorkingHours>>(`/admin/staff/${m.staff_id}/working-hours?location_id=${locationId}&limit=100`, { auth: true, cache: "no-store" });
      const next = DAY_INDEXES.map(defaultDay);
      const counts = new Array(7).fill(0);
      for (const s of [...res.items].sort((a, b) => a.start_local.localeCompare(b.start_local))) {
        counts[s.day_of_week] += 1;
        // One shift per day in this editor: keep the earliest start and the latest end.
        const d = next[s.day_of_week];
        if (!d) continue;
        if (counts[s.day_of_week] === 1) next[s.day_of_week] = { works: true, start: hhmm(s.start_local), end: hhmm(s.end_local) };
        else if (hhmm(s.end_local) > d.end) d.end = hhmm(s.end_local);
      }
      setSplitDayIndexes(DAY_INDEXES.filter((i) => counts[i] > 1));
      setDays(next);
    } catch (e) {
      setLoadError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (member) void load(member);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member]);

  const update = (i: number, patch: Partial<Day>) => setDays((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const copyMonday = () => setDays((ds) => ds.map((d) => ({ ...(ds[0] ?? d) })));
  const invalid = days.map((d) => d.works && (!d.start || !d.end || d.end <= d.start));
  const anyInvalid = invalid.some(Boolean);

  const save = async () => {
    if (!member || anyInvalid) return;
    setSaving(true);
    const shifts = days.flatMap((d, i) => (d.works ? [{ day_of_week: i, start_local: `${d.start}:00`, end_local: `${d.end}:00` }] : []));
    const ok = await run(
      () => api(`/admin/staff/${member.staff_id}/working-hours`, { method: "PUT", auth: true, body: { location_id: locationId, shifts } }),
      m.saved,
    );
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Sheet
      open={Boolean(member)}
      onClose={onClose}
      title={m.title}
      description={member ? m.description({ name: member.full_name }) : undefined}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={saving || loading || anyInvalid || Boolean(loadError)}>
            {saving ? t.common.saving : m.save}
          </Btn>
        </>
      }
    >
      {loading ? (
        <Skeleton rows={7} />
      ) : loadError ? (
        <InlineError error={loadError} onRetry={() => member && load(member)} />
      ) : (
        <>
          {splitDayIndexes.length ? (
            <p className="petal-sm border border-glass bg-charcoal-2 px-4 py-3 text-micro text-ash">
              {m.splitShifts({ days: capitalize(splitDayIndexes.map(dayName).join(", ")) })}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Btn variant="quiet" onClick={copyMonday}>
              {m.copyMonday}
            </Btn>
          </div>
          <ul className="divide-y divide-glass">
            {days.map((d, i) => (
              <li key={i} className="py-3">
                <Toggle checked={d.works} onChange={(v) => update(i, { works: v })} label={dayName(i)} hint={d.works ? undefined : m.dayOff} />
                {d.works ? (
                  <div className="mt-2">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="mb-1 block text-micro text-ash">{m.starts}</span>
                        <Input type="time" step={900} value={d.start} onChange={(e) => update(i, { start: e.target.value })} aria-label={m.startAria({ day: dayName(i) })} />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-micro text-ash">{m.finishes}</span>
                        <Input type="time" step={900} value={d.end} onChange={(e) => update(i, { end: e.target.value })} aria-label={m.finishAria({ day: dayName(i) })} />
                      </label>
                    </div>
                    {invalid[i] ? <p className="mt-1.5 text-micro text-magenta">{m.invalid}</p> : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
