"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Badge, Btn, ConfirmButton, DataList, EmptyState, Field, Input, InlineError, Select, Sheet, Toggle, useAction, type Column } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID, type Formatters } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { StudentsSection } from "./StudentsSection";
import { COHORT_TONE, COHORT_TRANSITIONS, dateRange, fromStudioInput, slugCode, type AdminCohort, type AdminProgram, type CohortStatus, type StaffMember } from "./shared";
import { FormGroup, Note, SeatMeter } from "./ui";

export function ClassesPanel({
  cohorts,
  programs,
  staff,
  past,
  onChanged,
  onCreateClass,
  onAddProgramme,
}: {
  cohorts: AdminCohort[];
  programs: AdminProgram[];
  staff: StaffMember[];
  past: boolean;
  onChanged: () => void;
  onCreateClass: () => void;
  onAddProgramme: () => void;
}) {
  const { a, locale } = useAdminT();
  const m = a.academy.classes;
  const [openId, setOpenId] = useState<string | null>(null);
  const staffName = useMemo(() => new Map(staff.map((s) => [s.id, s.full_name])), [staff]);
  const programTitle = (c: AdminCohort) => c.program_title ?? programs.find((p) => p.id === c.program_id)?.title ?? m.fallbackProgramme;

  const columns: Column<AdminCohort>[] = [
    {
      key: "programme",
      header: m.colClass,
      cell: (c) => (
        <span className="block">
          <span className="block font-medium">{programTitle(c)}</span>
          <span className="block text-micro text-ash">{c.cohort_code}</span>
        </span>
      ),
    },
    { key: "dates", header: m.colDates, cell: (c) => <span className="tabular-nums">{dateRange(c.starts_at_utc, c.ends_at_utc, locale)}</span> },
    { key: "educator", header: m.colEducator, cell: (c) => staffName.get(c.lead_educator_staff_id) ?? <span className="text-ash">{m.notOnTeam}</span>, mobileHidden: true },
    { key: "seats", header: m.colSeats, cell: (c) => <SeatMeter filled={c.seats_enrolled} held={c.seats_reserved} capacity={c.seat_capacity} />, className: "w-44" },
    { key: "status", header: m.colStatus, cell: (c) => <Badge tone={COHORT_TONE[c.status]}>{a.academy.cohortStatus[c.status] ?? c.status}</Badge> },
  ];

  const open = cohorts.find((c) => c.id === openId) ?? null;
  return (
    <>
      <DataList
        rows={cohorts}
        columns={columns}
        rowKey={(c) => c.id}
        onRowClick={(c) => setOpenId(c.id)}
        empty={
          past ? (
            <EmptyState title={m.emptyPastTitle} body={m.emptyPastBody} />
          ) : programs.length ? (
            <EmptyState
              title={m.emptyUpcomingTitle}
              body={m.emptyUpcomingBody}
              action={
                <Btn variant="primary" onClick={onCreateClass}>
                  {a.academy.page.scheduleClass}
                </Btn>
              }
            />
          ) : (
            <EmptyState
              title={m.emptyNoProgrammeTitle}
              body={m.emptyNoProgrammeBody}
              action={
                <Btn variant="primary" onClick={onAddProgramme}>
                  {a.academy.page.addProgramme}
                </Btn>
              }
            />
          )
        }
      />
      <ClassSheet cohort={open} programs={programs} staff={staff} onClose={() => setOpenId(null)} onChanged={onChanged} />
    </>
  );
}

/* ------------------------------------------------------------------------------- create */

const educatorsOf = (staff: StaffMember[]) => staff.filter((s) => s.is_active !== false && (s.role === "EDUCATOR" || s.can_train_students));

export function CreateClassSheet({ open, onClose, programs, staff, onCreated }: { open: boolean; onClose: () => void; programs: AdminProgram[]; staff: StaffMember[]; onCreated: () => void }) {
  const { a, t } = useAdminT();
  const m = a.academy.createClass;
  const educators = educatorsOf(staff);
  const blank = () => ({ programId: programs[0]?.id ?? "", code: "", codeTouched: false, start: "", end: "", capacity: 6, educatorId: educators[0]?.id ?? "", publish: true });
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = useAction();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open) {
      setF(blank());
      setError(null);
    }
  }, [open]);

  const program = programs.find((p) => p.id === f.programId);
  const oneToOne = program?.format === "ONE_ON_ONE";
  const capacity = oneToOne ? 1 : f.capacity;
  const code = f.codeTouched ? f.code : program && f.start ? `${slugCode(program.code, 40)}-${f.start.slice(2, 10).replace(/-/g, "")}` : "";
  const timesValid = f.start && f.end && f.end > f.start;
  const valid = program && code && timesValid && capacity >= 1 && capacity <= 500 && f.educatorId;

  const submit = async () => {
    if (!program) return;
    setBusy(true);
    setError(null);
    const created = await act(
      () =>
        api<AdminCohort>("/admin/academy/cohorts", {
          method: "POST",
          auth: true,
          body: {
            cohort_code: code,
            program_id: program.id,
            location_id: STUDIO_LOCATION_ID,
            lead_educator_staff_id: f.educatorId,
            cohort_format: program.format,
            starts_at_utc: fromStudioInput(f.start),
            ends_at_utc: fromStudioInput(f.end),
            seat_capacity: capacity,
            status: f.publish ? "OPEN" : "DRAFT",
          },
        }).catch((e) => {
          setError((e as Error).message);
          throw e;
        }),
      m.toast,
    );
    setBusy(false);
    if (created) {
      onCreated();
      onClose();
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={m.title}
      description={m.description}
      footer={
        <>
          <Btn variant="quiet" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" disabled={!valid || busy} onClick={submit}>
            {busy ? m.submitting : m.submit}
          </Btn>
        </>
      }
    >
      {error ? <InlineError error={error} /> : null}
      <Field label={m.programme}>
        <Select value={f.programId} onChange={(e) => setF({ ...f, programId: e.target.value })}>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} ({(a.academy.format[p.format] ?? "").toLowerCase()})
            </option>
          ))}
        </Select>
      </Field>
      {program && !program.kit_tiers?.length ? <Note tone="attention">{m.noKit}</Note> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={m.starts}>
          <Input type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value, end: f.end || e.target.value.replace(/T.*/, "T17:00") })} />
        </Field>
        <Field label={m.ends} error={f.start && f.end && !timesValid ? m.endAfterStart : null}>
          <Input type="datetime-local" value={f.end} min={f.start || undefined} onChange={(e) => setF({ ...f, end: e.target.value })} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={m.seats} hint={oneToOne ? m.oneSeat : m.upTo500}>
          <Input type="number" min={1} max={500} value={capacity} disabled={oneToOne} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} className="tabular-nums" />
        </Field>
        <Field label={m.code} hint={m.codeHint}>
          <Input value={code} maxLength={48} placeholder={m.codePlaceholder} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase(), codeTouched: true })} />
        </Field>
      </div>
      <Field label={m.educator} hint={educators.length ? m.educatorHint : undefined}>
        <Select value={f.educatorId} onChange={(e) => setF({ ...f, educatorId: e.target.value })}>
          {educators.length ? null : <option value="">{m.noEducators}</option>}
          {educators.map((s) => (
            <option key={s.id} value={s.id}>
              {s.full_name}
              {s.title ? `, ${s.title}` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <Toggle checked={f.publish} onChange={(v) => setF({ ...f, publish: v })} label={m.publish} hint={m.publishHint} />
    </Sheet>
  );
}

/* ------------------------------------------------------------------------------- edit + students */

function ClassSheet({ cohort: current, programs, staff, onClose, onChanged }: { cohort: AdminCohort | null; programs: AdminProgram[]; staff: StaffMember[]; onClose: () => void; onChanged: () => void }) {
  const { a, t, fmt, locale } = useAdminT();
  const m = a.academy.classSheet;
  const last = useRef(current);
  if (current) last.current = current;
  const cohort = last.current;
  const [status, setStatus] = useState<CohortStatus>("OPEN");
  const [capacity, setCapacity] = useState(1);
  const [busy, setBusy] = useState(false);
  const act = useAction();

  useEffect(() => {
    if (!cohort) return;
    setStatus(cohort.status);
    setCapacity(cohort.seat_capacity);
  }, [cohort?.id, cohort?.status, cohort?.seat_capacity]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cohort) return null;
  const program = programs.find((p) => p.id === cohort.program_id);
  const educator = staff.find((s) => s.id === cohort.lead_educator_staff_id);
  const nextStatuses = COHORT_TRANSITIONS[cohort.status] ?? [];
  const finished = cohort.status === "COMPLETED" || cohort.status === "CANCELLED";
  const taken = cohort.seats_enrolled + cohort.seats_reserved;
  const capacityChanged = capacity !== cohort.seat_capacity;
  const capacityInvalid = capacityChanged && (!Number.isInteger(capacity) || capacity < Math.max(1, taken) || capacity > 500);
  const dirty = status !== cohort.status || capacityChanged;

  const save = async () => {
    setBusy(true);
    // Capacity is applied before status on the server, so growing a FULL class and reopening it works in one save.
    const body: Record<string, unknown> = {};
    if (status !== cohort.status) body.status = status;
    if (capacityChanged) body.seat_capacity = capacity;
    const ok = await act(() => api(`/admin/academy/cohorts/${cohort.id}`, { method: "PATCH", auth: true, body }), m.saved);
    setBusy(false);
    if (ok !== null) onChanged();
  };

  return (
    <Sheet
      open={Boolean(current)}
      onClose={onClose}
      title={program?.title ?? cohort.program_title ?? m.fallbackTitle}
      description={`${cohort.cohort_code}, ${dateRange(cohort.starts_at_utc, cohort.ends_at_utc, locale)}`}
      footer={
        finished ? undefined : (
          <>
            <ConfirmButton confirmLabel={m.cancelConfirm} onConfirm={async () => {
              const ok = await act(() => api(`/admin/academy/cohorts/${cohort.id}/cancel`, { method: "POST", auth: true }), m.cancelled);
              if (ok !== null) onChanged();
            }}>
              {m.cancel}
            </ConfirmButton>
            <Btn variant="primary" disabled={!dirty || capacityInvalid || busy} onClick={save}>
              {busy ? t.common.saving : t.common.saveChanges}
            </Btn>
          </>
        )
      }
    >
      <dl className="grid grid-cols-2 gap-4 text-small">
        <div>
          <dt className="text-micro text-ash">{m.starts}</dt>
          <dd className="mt-0.5">{fmtStudio(fmt, cohort.starts_at_utc)}</dd>
        </div>
        <div>
          <dt className="text-micro text-ash">{m.ends}</dt>
          <dd className="mt-0.5">{fmtStudio(fmt, cohort.ends_at_utc)}</dd>
        </div>
        <div>
          <dt className="text-micro text-ash">{m.educator}</dt>
          <dd className="mt-0.5">{educator?.full_name ?? a.academy.classes.notOnTeam}</dd>
        </div>
        <div>
          <dt className="text-micro text-ash">{m.format}</dt>
          <dd className="mt-0.5">{a.academy.format[cohort.cohort_format] ?? cohort.cohort_format}</dd>
        </div>
      </dl>
      <SeatMeter filled={cohort.seats_enrolled} held={cohort.seats_reserved} capacity={cohort.seat_capacity} />

      {finished ? (
        <Note>{cohort.status === "CANCELLED" ? m.finishedCancelled : m.finishedCompleted}</Note>
      ) : (
        <FormGroup title={m.details}>
          <Field label={m.status} hint={status === "IN_SESSION" ? m.statusHint : undefined}>
            <Select value={status} onChange={(e) => setStatus(e.target.value as CohortStatus)}>
              <option value={cohort.status}>{m.now({ label: a.academy.cohortStatus[cohort.status] })}</option>
              {nextStatuses.map((s) => (
                <option key={s} value={s}>
                  {a.academy.cohortStatus[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={m.seats}
            hint={
              cohort.cohort_format === "ONE_ON_ONE"
                  ? a.academy.createClass.oneSeat
                  : m.atLeast({ n: Math.max(1, taken) })
            }
            error={capacityChanged && capacity < Math.max(1, taken) ? m.alreadyTaken({ n: taken }) : null}
          >
            <Input
              type="number"
              min={Math.max(1, taken)}
              max={500}
              value={capacity}
              disabled={cohort.cohort_format === "ONE_ON_ONE"}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="tabular-nums"
            />
          </Field>
          <p className="text-micro text-ash">{m.cancelNote}</p>
        </FormGroup>
      )}

      <StudentsSection cohort={cohort} />
    </Sheet>
  );
}

function fmtStudio(fmt: Formatters, iso: string) {
  return fmt.date(iso, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
