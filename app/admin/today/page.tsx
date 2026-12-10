"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { Badge, Btn, DataList, EmptyState, Field, InlineError, Input, PageHeader, Panel, Select, Skeleton, useResource, type Column } from "@/components/admin/kit";
import { AppointmentActions, ProblemNote, type ActionProblem } from "@/components/admin/studio/AppointmentActions";
import { AppointmentSheet } from "@/components/admin/studio/AppointmentSheet";
import { STATUS_TONE, type ServiceLite, type StaffAppointment, type StaffMember } from "@/components/admin/studio/types";
import { useAuth } from "@/components/providers";
import { api } from "@/lib/api";
import { can } from "@/lib/permissions";
import { capitalize, fcfa, STUDIO_LOCATION_ID, STUDIO_TZ } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import type { Paginated } from "@/lib/types";

const studioToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(new Date());
const shiftDay = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export default function TodayPage() {
  return (
    <RequireAccess requires="STAFF">
      <DaySheet />
    </RequireAccess>
  );
}

function DaySheet() {
  const { user } = useAuth();
  // `a` is used for appointments below, so the console messages are `msg`.
  const { a: msg, fmt } = useAdminT();
  const m = msg.today;
  const prettyDay = (iso: string) => fmt.date(iso, { weekday: "long", day: "numeric", month: "long" }, "UTC");
  const [date, setDate] = useState(studioToday);
  // Deep link from "Book for a customer" (/admin/today?date=YYYY-MM-DD) opens on that day.
  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("date");
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) setDate(d);
  }, []);
  // Without check-in rights a team member sees only their own day, read-only.
  const mineOnly = !can(user, "CAN_CHECK_IN_CUSTOMERS");
  const [pickedStaffId, setStaffId] = useState("");
  const staffId = mineOnly ? (user?.staff_id ?? "") : pickedStaffId;
  const [openId, setOpenId] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ who: string; p: ActionProblem } | null>(null);

  const lookups = useResource(async () => {
    const [staff, services] = await Promise.all([
      api<Paginated<StaffMember>>("/staff/directory?limit=200", { auth: true, cache: "no-store" }).catch(() => null),
      api<Paginated<ServiceLite>>("/scheduling/services?limit=200&include_inactive=true", { auth: true, cache: "no-store" }).catch(() => null),
    ]);
    return { staff: staff?.items ?? [], services: services?.items ?? [] };
  }, []);

  const list = useResource(async () => {
    // Studio time is UTC+0 (Abidjan), so the studio day is the UTC day.
    const from = `${date}T00:00:00Z`;
    const to = `${shiftDay(date, 1)}T00:00:00Z`;
    const q = new URLSearchParams({ location_id: STUDIO_LOCATION_ID, from_utc: from, to_utc: to, limit: "200" });
    if (staffId) q.set("staff_id", staffId);
    const res = await api<Paginated<StaffAppointment>>(`/scheduling/appointments?${q}`, { auth: true, cache: "no-store" });
    // Filter again in case the API ignores the range, and hide abandoned checkout holds.
    return res.items
      .filter((a) => a.service_start_utc >= from && a.service_start_utc < to && a.status !== "EXPIRED")
      .filter((a) => !staffId || a.staff_id === staffId)
      .sort((a, b) => a.service_start_utc.localeCompare(b.service_start_utc));
  }, [date, staffId]);

  const staffName = useMemo(() => new Map((lookups.data?.staff ?? []).map((s) => [s.id, s.full_name])), [lookups.data]);
  const serviceName = useMemo(() => new Map((lookups.data?.services ?? []).map((s) => [s.id, s.name])), [lookups.data]);

  const nameOf = useCallback((a: StaffAppointment) => a.customer_full_name || m.bookingFallback({ ref: a.booking_reference }), [m]);
  const treatmentOf = useCallback(
    (a: StaffAppointment) => a.service_name || (a.service_id ? serviceName.get(a.service_id) : null) || (a.package_id ? m.package : m.treatment),
    [serviceName, m],
  );
  const specialistOf = useCallback((a: StaffAppointment) => staffName.get(a.staff_id) ?? m.teamMember, [staffName, m]);

  const rows = list.data ?? [];
  const summary = useMemo(() => {
    const live = rows.filter((a) => a.status !== "CANCELLED" && a.status !== "PENDING_PAYMENT");
    return [
      { label: m.summary.booked, value: live.length },
      { label: m.summary.checkedIn, value: rows.filter((a) => ["CHECKED_IN", "IN_PROGRESS", "COMPLETED"].includes(a.status)).length },
      { label: m.summary.completed, value: rows.filter((a) => a.status === "COMPLETED").length },
      { label: m.summary.noShows, value: rows.filter((a) => a.status === "NO_SHOW").length },
    ];
  }, [rows, m]);

  const replaceRow = (updated: StaffAppointment) =>
    list.setData((d) => (d ? d.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)) : d));

  const rowProblem = (a: StaffAppointment) => (p: ActionProblem | null, stale: boolean) => {
    setProblem(p ? { who: nameOf(a), p } : null);
    if (stale) void list.reload();
  };

  const columns: Column<StaffAppointment>[] = [
    {
      key: "time",
      header: m.columns.time,
      className: "whitespace-nowrap tabular-nums",
      cell: (a) => (
        <span>
          {fmt.time(a.service_start_utc)}
          <span className="text-ash">{m.to({ end: fmt.time(a.service_end_utc) })}</span>
        </span>
      ),
    },
    {
      key: "customer",
      header: m.columns.customer,
      cell: (a) => (
        <span className="block">
          <span className="block">{nameOf(a)}</span>
          {a.customer_phone_e164 ? <span className="block text-micro text-ash tabular-nums">{a.customer_phone_e164}</span> : null}
        </span>
      ),
    },
    {
      key: "treatment",
      header: m.columns.treatment,
      cell: (a) => (
        <span className="block">
          <span className="block">{treatmentOf(a)}</span>
          <span className="block text-micro text-ash">{m.with({ name: specialistOf(a) })}</span>
        </span>
      ),
    },
    {
      key: "status",
      header: m.columns.status,
      className: "whitespace-nowrap",
      cell: (a) => (
        <span className="inline-flex flex-col items-end gap-1 md:items-start">
          <Badge tone={STATUS_TONE[a.status]}>{msg.studio.status[a.status] ?? a.status}</Badge>
          {["CANCELLED", "NO_SHOW", "EXPIRED"].includes(a.status) ? null : !a.requires_compliance ? (
            <span className="text-micro text-ash">{msg.studio.noConsentNeeded}</span>
          ) : a.compliance_cleared ? (
            <span className="text-micro text-rose">{msg.studio.consentSigned}</span>
          ) : (
            <span className="text-micro text-magenta">{msg.studio.consentNeeded}</span>
          )}
        </span>
      ),
    },
    { key: "price", header: m.columns.price, className: "whitespace-nowrap tabular-nums", cell: (a) => fcfa(a.total_price_minor) },
    {
      key: "actions",
      header: m.columns.next,
      className: "text-right",
      cell: (a) => mineOnly ? null : (
        <AppointmentActions
          compact
          appt={a}
          onDone={(u) => {
            setProblem(null);
            replaceRow(u);
          }}
          onProblem={rowProblem(a)}
        />
      ),
    },
  ];

  const closeSheet = useCallback(() => setOpenId(null), []);
  const open = rows.find((a) => a.id === openId) ?? null;
  const isToday = date === studioToday();

  return (
    <>
      <PageHeader
        title={m.title}
        description={m.description}
        actions={
          can(user, "CAN_CREATE_CUSTOMER_BOOKING") ? (
            <Link
              href="/admin/book"
              className="petal-sm inline-flex h-10 items-center justify-center bg-gradient-to-br from-magenta to-magenta-deep px-4 text-small font-medium text-pearl shadow-[0_8px_24px_-12px_rgb(255_30_138/0.8)]"
            >
              {m.bookForCustomer}
            </Link>
          ) : undefined
        }
      />

      <Panel className="mb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-2">
            <Btn aria-label={m.previousDayAria} className="px-3 sm:px-4" onClick={() => setDate((d) => shiftDay(d, -1))}>
              {m.previous}
              {m.daySuffix ? <span className="hidden sm:inline">{m.daySuffix}</span> : null}
            </Btn>
            <Field label={m.day} className="min-w-0 flex-1 sm:w-[11.5rem] sm:flex-none">
              <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </Field>
            <Btn aria-label={m.nextDayAria} className="px-3 sm:px-4" onClick={() => setDate((d) => shiftDay(d, 1))}>
              {m.next}
              {m.daySuffix ? <span className="hidden sm:inline">{m.daySuffix}</span> : null}
            </Btn>
            {!isToday ? (
              <Btn variant="quiet" onClick={() => setDate(studioToday())}>
                {m.backToToday}
              </Btn>
            ) : null}
          </div>
          {mineOnly ? null : (
          <Field label={m.specialist} className="w-full sm:w-64">
            <Select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="">{m.wholeTeam}</option>
              {(lookups.data?.staff ?? [])
                .filter((s) => s.is_active)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                  </option>
                ))}
            </Select>
          </Field>
          )}
        </div>
      </Panel>

      <Panel
        title={isToday ? m.todayHeading({ day: prettyDay(date) }) : capitalize(prettyDay(date))}
        actions={
          <Btn variant="quiet" onClick={() => void list.reload()} disabled={list.loading}>
            {m.refresh}
          </Btn>
        }
      >
        <dl className="mb-6 grid grid-cols-2 gap-x-6 gap-y-4 border-b border-glass pb-5 sm:flex sm:flex-wrap sm:gap-x-10">
          {summary.map((s) => (
            <div key={s.label}>
              <dt className="text-micro text-ash">{s.label}</dt>
              <dd className="font-display text-2xl tabular-nums">{list.data ? s.value : "–"}</dd>
            </div>
          ))}
        </dl>

        {problem ? (
          <div className="mb-4">
            <ProblemNote problem={{ ...problem.p, message: m.problem({ who: problem.who, message: problem.p.message }) }} />
          </div>
        ) : null}

        {list.error ? (
          <InlineError error={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <Skeleton rows={5} />
        ) : (
          <DataList
            rows={rows}
            columns={columns}
            rowKey={(a) => a.id}
            onRowClick={(a) => setOpenId(a.id)}
            empty={
              <EmptyState
                title={staffId ? m.empty.staffTitle : m.empty.dayTitle}
                body={staffId ? m.empty.staffBody : m.empty.dayBody}
                action={<Btn onClick={() => setDate((d) => shiftDay(d, 1))}>{m.nextDay}</Btn>}
              />
            }
          />
        )}
      </Panel>

      <AppointmentSheet
        row={open}
        customerName={open ? nameOf(open) : ""}
        customerPhone={open?.customer_phone_e164 ?? null}
        serviceName={open ? treatmentOf(open) : ""}
        specialist={open ? specialistOf(open) : ""}
        onClose={closeSheet}
        onChanged={(u) => (u ? replaceRow(u) : void list.reload())}
      />
    </>
  );
}
