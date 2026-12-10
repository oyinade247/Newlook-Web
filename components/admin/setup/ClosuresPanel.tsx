"use client";

import { useEffect, useMemo, useState } from "react";

import { Badge, Btn, ConfirmButton, DataList, EmptyState, Field, InlineError, Input, Panel, Select, Sheet, Skeleton, Textarea, Toggle, errorMessage, useAction, useResource, useToast, type Column } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID, STUDIO_TZ, type Formatters } from "@/lib/format";
import type { AdminMessages } from "@/lib/i18n/admin";
import { useAdminT } from "@/lib/i18n/admin/client";
import { refreshOpeningHours } from "@/lib/openingHours";

import { localToUtc } from "./shared";
import type { OverrideType, Page, ScheduleOverride, StaffMember } from "./types";

/** What staff call each kind of override. "Studio closed" and "Training day" are the same API type. */
type Kind = "CLOSED" | "TRAINING" | "TIME_OFF" | "TEACHING" | "EXTRA";
/** Labels and hints live in a.settings.closures.kinds[kind]. */
const KINDS: { kind: Kind; type: OverrideType; studioWide: boolean; models: boolean }[] = [
  { kind: "CLOSED", type: "TRAINING_DAY_GLOBAL_BLOCK", studioWide: true, models: false },
  { kind: "TRAINING", type: "TRAINING_DAY_GLOBAL_BLOCK", studioWide: true, models: true },
  { kind: "TIME_OFF", type: "STAFF_TIME_OFF", studioWide: false, models: false },
  { kind: "TEACHING", type: "STAFF_COHORT_TEACHING", studioWide: false, models: false },
  { kind: "EXTRA", type: "EXTRA_WORKING_HOURS", studioWide: false, models: false },
];

function kindOf(o: ScheduleOverride) {
  if (o.override_type === "TRAINING_DAY_GLOBAL_BLOCK") return o.allow_student_models ? KINDS[1]! : KINDS[0]!;
  return KINDS.find((k) => k.type === o.override_type) ?? KINDS[2]!;
}

function windowLabel(o: ScheduleOverride, f: Formatters, m: AdminMessages["settings"]["closures"]) {
  const fmt = (iso: string, withTime: boolean) =>
    f.date(iso, { weekday: "short", day: "numeric", month: "short", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }, STUDIO_TZ);
  const s = new Date(o.window_start_utc);
  const e = new Date(o.window_end_utc);
  const midnight = (d: Date) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
  if (midnight(s) && midnight(e)) {
    const lastDay = new Date(e.getTime() - 86_400_000);
    return lastDay.getTime() <= s.getTime()
      ? m.allDayOne({ day: fmt(o.window_start_utc, false) })
      : m.allDayRange({ from: fmt(o.window_start_utc, false), to: fmt(lastDay.toISOString(), false) });
  }
  return m.range({ from: fmt(o.window_start_utc, true), to: fmt(o.window_end_utc, true) });
}

export function ClosuresPanel() {
  const overrides = useResource(() => api<Page<ScheduleOverride>>(`/admin/schedule-overrides?location_id=${STUDIO_LOCATION_ID}&limit=200`, { auth: true, cache: "no-store" }));
  // The team list is admin-only; settings managers without it can still add studio-wide closures.
  const staff = useResource(() => api<Page<StaffMember>>("/admin/staff?limit=200", { auth: true, cache: "no-store" }));
  const run = useAction();
  const { a, fmt } = useAdminT();
  const m = a.settings.closures;
  const [creating, setCreating] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const staffName = useMemo(() => new Map((staff.data?.items ?? []).map((m) => [m.staff_id, m.full_name])), [staff.data]);
  const now = Date.now();
  const all = [...(overrides.data?.items ?? [])].sort((a, b) => a.window_start_utc.localeCompare(b.window_start_utc));
  const past = all.filter((o) => new Date(o.window_end_utc).getTime() < now);
  const rows = showPast ? all : all.filter((o) => new Date(o.window_end_utc).getTime() >= now);

  const remove = async (o: ScheduleOverride) => {
    const ok = await run(() => api(`/admin/schedule-overrides/${o.id}`, { method: "DELETE", auth: true }), m.removed);
    if (ok !== null) {
      overrides.setData((d) => (d ? { ...d, items: d.items.filter((x) => x.id !== o.id), total: d.total - 1 } : d));
      void refreshOpeningHours();
    }
  };

  const columns: Column<ScheduleOverride>[] = [
    {
      key: "what",
      header: m.colWhat,
      cell: (o) => {
        const k = kindOf(o);
        return (
          <span>
            <span className="block">{m.kinds[k.kind].label}</span>
            {o.reason ? <span className="block text-micro text-ash">{o.reason}</span> : null}
          </span>
        );
      },
    },
    { key: "who", header: m.colWho, cell: (o) => (o.staff_id ? (staffName.get(o.staff_id) ?? m.aTeamMember) : m.wholeStudio) },
    { key: "when", header: m.colWhen, cell: (o) => windowLabel(o, fmt, m) },
    { key: "status", header: m.colStatus, mobileHidden: true, cell: (o) => (new Date(o.window_end_utc).getTime() < now ? <Badge>{m.past}</Badge> : new Date(o.window_start_utc).getTime() <= now ? <Badge tone="attention">{m.now}</Badge> : <Badge tone="positive">{m.upcoming}</Badge>) },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (o) => (
        <ConfirmButton onConfirm={() => remove(o)} confirmLabel={m.removeConfirm}>
          {m.remove}
        </ConfirmButton>
      ),
    },
  ];

  const add = (
    <Btn variant="primary" className="shrink-0 whitespace-nowrap" onClick={() => setCreating(true)}>
      {m.add}
    </Btn>
  );

  return (
    <Panel title={m.title} description={m.description} actions={all.length ? add : undefined}>
      {overrides.loading && !overrides.data ? (
        <Skeleton rows={3} />
      ) : overrides.error ? (
        <InlineError error={overrides.error} onRetry={overrides.reload} />
      ) : (
        <>
          <DataList
            rows={rows}
            columns={columns}
            rowKey={(o) => o.id}
            empty={<EmptyState title={past.length ? m.emptyUpcoming : m.emptyNone} body={m.emptyBody} action={add} />}
          />
          {past.length ? (
            <div className="mt-4 flex justify-center">
              <Btn variant="quiet" onClick={() => setShowPast((v) => !v)}>
                {showPast ? m.hidePast : m.showPast({ n: past.length })}
              </Btn>
            </div>
          ) : null}
        </>
      )}
      <ClosureSheet
        open={creating}
        staff={staff.error ? null : (staff.data?.items.filter((m) => m.is_active) ?? [])}
        onClose={() => setCreating(false)}
        onSaved={(o) => {
          setCreating(false);
          overrides.setData((d) => (d ? { ...d, items: [...d.items, o], total: d.total + 1 } : d));
          void refreshOpeningHours();
        }}
      />
    </Panel>
  );
}

const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(new Date(Date.now() + 86_400_000));
const addDays = (isoDate: string, n: number) => new Date(Date.parse(`${isoDate}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function ClosureSheet({ open, staff, onClose, onSaved }: { open: boolean; staff: StaffMember[] | null; onClose: () => void; onSaved: (o: ScheduleOverride) => void }) {
  const toast = useToast();
  const { a, t } = useAdminT();
  const m = a.settings.closures;
  const [apiError, setApiError] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>("CLOSED");
  const [staffId, setStaffId] = useState("");
  const [allDay, setAllDay] = useState(true);
  const [fromDate, setFromDate] = useState(todayIso());
  const [toDate, setToDate] = useState(todayIso());
  const [fromTime, setFromTime] = useState("09:00");
  const [toTime, setToTime] = useState("13:00");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setKind("CLOSED");
    setStaffId("");
    setAllDay(true);
    setFromDate(todayIso());
    setToDate(todayIso());
    setFromTime("09:00");
    setToTime("13:00");
    setReason("");
    setApiError(null);
  }, [open]);

  const k = KINDS.find((x) => x.kind === kind)!;
  const available = staff ? KINDS : KINDS.filter((x) => x.studioWide);
  const start = allDay ? `${fromDate}T00:00` : `${fromDate}T${fromTime}`;
  const end = allDay ? `${addDays(toDate, 1)}T00:00` : `${fromDate}T${toTime}`;
  const errors = {
    staff: !k.studioWide && !staffId ? m.chooseWho : null,
    when: !fromDate || (allDay && !toDate) ? m.chooseDates : end <= start ? (allDay ? m.lastBeforeFirst : m.endAfterStart) : null,
  };
  const valid = !errors.staff && !errors.when;

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    const body = {
      location_id: STUDIO_LOCATION_ID,
      override_type: k.type,
      staff_id: k.studioWide ? null : staffId,
      allow_student_models: k.models,
      window_start_utc: localToUtc(start),
      window_end_utc: localToUtc(end),
      reason: reason.trim() || null,
    };
    setApiError(null);
    try {
      const saved = await api<ScheduleOverride>("/admin/schedule-overrides", { method: "POST", auth: true, body });
      toast(m.kinds[k.kind].added);
      onSaved(saved);
    } catch (e) {
      setApiError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={m.sheetTitle}
      description={m.sheetDescription}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={saving || !valid}>
            {saving ? t.common.saving : m.kinds[k.kind].add}
          </Btn>
        </>
      }
    >
      <fieldset>
        <legend className="mb-2 text-small text-ash">{m.whatsHappening}</legend>
        <div className="space-y-2">
          {available.map((x) => (
            <label key={x.kind} className={`petal-sm flex cursor-pointer gap-3 border px-4 py-3 transition-colors ${kind === x.kind ? "border-magenta bg-magenta/10" : "border-glass hover:border-glass-strong"}`}>
              <input type="radio" name="closure-kind" value={x.kind} checked={kind === x.kind} onChange={() => setKind(x.kind)} className="mt-1 accent-[var(--color-magenta)]" />
              <span>
                <span className="block text-small">{m.kinds[x.kind].label}</span>
                <span className="block text-micro text-ash">{m.kinds[x.kind].hint}</span>
              </span>
            </label>
          ))}
        </div>
        {!staff ? <p className="mt-2 text-micro text-ash">{m.askAdmin}</p> : null}
      </fieldset>

      {!k.studioWide && staff ? (
        <Field label={m.teamMember} error={errors.staff}>
          <Select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">{m.chooseTeamMember}</option>
            {staff.map((m) => (
              <option key={m.staff_id} value={m.staff_id}>
                {m.full_name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      <Toggle checked={allDay} onChange={setAllDay} label={m.allDay} hint={allDay ? m.allDayHint : m.partDayHint} />

      {allDay ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label={m.firstDay}>
            <Input type="date" value={fromDate} onChange={(e) => {
              setFromDate(e.target.value);
              if (e.target.value > toDate) setToDate(e.target.value);
            }} />
          </Field>
          <Field label={m.lastDay} error={errors.when}>
            <Input type="date" value={toDate} min={fromDate} onChange={(e) => setToDate(e.target.value)} />
          </Field>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label={m.day} className="col-span-2">
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </Field>
          <Field label={m.from}>
            <Input type="time" step={900} value={fromTime} onChange={(e) => setFromTime(e.target.value)} />
          </Field>
          <Field label={m.until} error={errors.when}>
            <Input type="time" step={900} value={toTime} onChange={(e) => setToTime(e.target.value)} />
          </Field>
        </div>
      )}

      <Field label={m.note} hint={m.noteHint}>
        <Textarea rows={2} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={m.notePlaceholder} />
      </Field>
      {apiError ? (
        <p className="text-small text-magenta" role="alert">
          {apiError}
        </p>
      ) : null}
    </Sheet>
  );
}
