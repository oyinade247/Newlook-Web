"use client";

import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";

import { Btn, EmptyState, Field, InlineError, Panel, Select, Textarea, errorMessage } from "@/components/admin/kit";
import { fetchVisitAvailability } from "@/components/booking/visit";
import { VisitTimeline } from "@/components/booking/VisitTimeline";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa, minutes, upcomingDays } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import { dayStatus, useOpeningHours, type StudioClosure } from "@/lib/openingHours";
import type { VisitAvailability } from "@/lib/types";

import { StepFooter } from "./TreatmentStep";
import { treatmentSkill, type FdAddon, type FdAvailability, type FdCustomer, type FdSlot, type FdStaff, type Treatment } from "./types";
import { deskVisit, useDeskVisit, visitItems, type DeskVisitItem } from "./visit";

const addonIds = (addons: FdAddon[]) => addons.flatMap((a) => Array.from({ length: Math.max(1, a.quantity ?? 1) }, () => a.id));

export function TimeStep({
  customer,
  treatment,
  addons,
  staff,
  staffId,
  date,
  slot,
  canOverrideInfill,
  overrideReason,
  onStaff,
  onDate,
  onSlot,
  onOverrideReason,
  onQuote,
  onBack,
  onNext,
}: {
  customer: FdCustomer;
  treatment: Treatment;
  addons: FdAddon[];
  staff: FdStaff[];
  staffId: string;
  date: string;
  slot: FdSlot | null;
  canOverrideInfill: boolean;
  overrideReason: string;
  onStaff: (id: string) => void;
  onDate: (d: string) => void;
  onSlot: (s: FdSlot | null) => void;
  onOverrideReason: (r: string) => void;
  onQuote: (a: FdAvailability | null) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  // Front desk can book today as well (walk-ins), so the strip starts today.
  const days = useMemo(() => upcomingDays(21, 0), []);
  const { a, t, fmt } = useAdminT();
  const m = a.frontdesk.time;
  const { hours } = useOpeningHours();
  // Staff who can manage settings also see closures the public list may not carry yet.
  const [deskClosures, setDeskClosures] = useState<StudioClosure[]>([]);
  useEffect(() => {
    let live = true;
    api<{ items: { staff_id: string | null; override_type: string; window_start_utc: string; window_end_utc: string }[] }>(
      `/admin/schedule-overrides?location_id=${STUDIO_LOCATION_ID}&limit=200`,
      { auth: true, cache: "no-store" },
    )
      .then((r) => {
        if (!live) return;
        setDeskClosures(
          r.items
            .filter((o) => !o.staff_id && o.override_type === "TRAINING_DAY_GLOBAL_BLOCK")
            .map((o) => ({ start_utc: o.window_start_utc, end_utc: o.window_end_utc })),
        );
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  const status = dayStatus(hours, date, deskClosures);
  // Start on the first open day if the chosen one is closed.
  useEffect(() => {
    if (!dayStatus(hours, date, deskClosures).closed) return;
    const firstOpen = days.find((d) => !dayStatus(hours, d, deskClosures).closed);
    if (firstOpen) onDate(firstOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hours, deskClosures, date, days]);
  const [availability, setAvailability] = useState<FdAvailability | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const addonKey = addons.map((a) => `${a.id}x${a.quantity ?? 1}`).join(",");
  const visitState = useDeskVisit();
  const items = visitItems(treatment, addons, visitState);
  const multi = items.length > 1;
  const [visit, setVisit] = useState<VisitAvailability | null>(null);
  const [swapCount, setSwapCount] = useState(0);
  const chosenStaff = staff.find((s) => s.id === staffId);
  /** A favourite specialist applies to the treatments they're qualified for. */
  const prefersFor = (it: DeskVisitItem) =>
    staffId && (!chosenStaff?.skill_codes || !treatmentSkill(it.treatment) || chosenStaff.skill_codes.includes(treatmentSkill(it.treatment)!)) ? staffId : undefined;
  const visitBody = items.map((it) => ({
    [it.treatment.kind === "service" ? "service_id" : "package_id"]: it.treatment.item.id,
    addon_ids: addonIds(it.addons),
    ...(prefersFor(it) ? { preferred_staff_id: prefersFor(it) } : {}),
  }));
  const visitKey = multi ? JSON.stringify(visitBody) : "";

  const skill = treatmentSkill(treatment);
  const team = useMemo(
    () => staff.filter((s) => s.is_active && s.is_bookable && (!skill || !s.skill_codes || s.skill_codes.includes(skill))),
    [staff, skill],
  );
  const isInfill = treatment.kind === "service" && treatment.item.service_category === "INFILL";

  useEffect(() => {
    if (!multi) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSwapCount(0);
    const body = JSON.parse(visitKey) as Parameters<typeof fetchVisitAvailability>[0]["items"];
    fetchVisitAvailability({ location_id: STUDIO_LOCATION_ID, target_date: date, customer_id: customer.id, items: body })
      .then(async (v) => {
        if (cancelled) return;
        setVisit(v);
        deskVisit.set({ quote: v });
        const last = v.items[v.items.length - 1]?.quote_summary;
        onQuote({
          target_date: v.target_date,
          is_bookable_date: true,
          global_override_notice: null,
          infill_diagnostic: null,
          slots: [],
          quote_summary: {
            total_price_minor: v.total_price_minor,
            client_duration_mins: v.client_duration_mins,
            sterilization_buffer_mins: last?.sterilization_buffer_mins ?? 0,
            has_precheckout_safety_gate: v.items.some((i) => i.quote_summary.has_precheckout_safety_gate),
          },
        });
        if (!v.options.length) {
          const rev = await fetchVisitAvailability({ location_id: STUDIO_LOCATION_ID, target_date: date, customer_id: customer.id, items: [...body].reverse() }).catch(() => null);
          if (!cancelled) setSwapCount(rev?.options.length ?? 0);
        }
      })
      .catch((e) => {
        if (cancelled) return;
        setVisit(null);
        setError(errorMessage(e));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multi, visitKey, customer.id, date, attempt]);

  useEffect(() => {
    if (multi) return;
    deskVisit.set({ option: null, quote: null });
    let cancelled = false;
    setLoading(true);
    setError(null);
    const q = new URLSearchParams({ location_id: STUDIO_LOCATION_ID, target_date: date, customer_id: customer.id });
    q.set(treatment.kind === "service" ? "service_id" : "package_id", treatment.item.id);
    if (staffId) q.set("preferred_staff_id", staffId);
    for (const a of addons) for (let i = 0; i < Math.max(1, a.quantity ?? 1); i++) q.append("addon_ids", a.id);
    api<FdAvailability>(`/scheduling/availability?${q}`, { auth: true, cache: "no-store" })
      .then((a) => {
        if (cancelled) return;
        setAvailability(a);
        onQuote(a);
      })
      .catch((e) => !cancelled && setError(errorMessage(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multi, customer.id, treatment.item.id, treatment.kind, date, staffId, addonKey, attempt]);

  const slots = useMemo<FdSlot[]>(
    () =>
      multi
        ? (visit?.options ?? []).map((o) => ({ service_start_utc: o.service_start_utc, service_end_utc: o.service_end_utc, available_staff_ids: [] }))
        : (availability?.slots ?? []).filter((s) => !staffId || s.available_staff_ids.includes(staffId)),
    [multi, visit, availability, staffId],
  );
  const pick = (s: FdSlot) => {
    onSlot(s);
    if (multi) {
      const o = visit?.options.find((x) => x.service_start_utc === s.service_start_utc) ?? null;
      deskVisit.set({
        option: o,
        // The planned specialist per leg (it already honours a favourite); fall back to the favourite.
        staffIds: items.map((it, i) => o?.legs[i]?.staff_id ?? prefersFor(it) ?? null),
      });
    }
  };
  const option = multi && slot ? (visitState.option ?? visit?.options.find((o) => o.service_start_utc === slot.service_start_utc) ?? null) : null;

  // Drop a chosen time that is no longer offered (other day, other specialist).
  useEffect(() => {
    if (slot && !loading && !slots.some((s) => s.service_start_utc === slot.service_start_utc)) onSlot(null);
  }, [slots, slot, loading, onSlot]);

  const infill = availability?.infill_diagnostic;

  return (
    <Panel
      title={m.title}
      description={multi ? m.multiDescription({ n: items.length }) : m.description}
    >
      {multi ? (
        <div className="mb-6">
          <p className="mb-2 text-small text-ash">{m.order}</p>
          <ol className="space-y-2">
            {items.map((it, i) => {
              const q = visit?.items[i]?.quote_summary;
              return (
                <li key={it.key} className="petal-sm flex items-center gap-3 border border-glass bg-charcoal-2 px-3.5 py-2.5">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full border border-glass-strong text-micro text-rose tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-small">{it.treatment.item.name}</span>
                    {q ? (
                      <span className="block text-micro text-ash tabular-nums">
                        {minutes(q.client_duration_mins)}, {(q.discount_minor ?? 0) > 0 ? <s className="mr-1">{fcfa(q.price_before_discount_minor ?? q.total_price_minor)}</s> : null}
                        {fcfa(q.total_price_minor)}
                        {(q.discount_minor ?? 0) > 0 && q.promotion_name ? <span className="text-rose">{m.withPromo({ name: q.promotion_name })}</span> : null}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    <MoveButton dir="up" label={m.moveEarlier({ name: it.treatment.item.name })} disabled={i === 0} onClick={() => { onSlot(null); deskVisit.move(it.key, -1); }} />
                    <MoveButton dir="down" label={m.moveLater({ name: it.treatment.item.name })} disabled={i === items.length - 1} onClick={() => { onSlot(null); deskVisit.move(it.key, 1); }} />
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      <Field label={m.specialist} hint={multi ? m.specialistHint : undefined} className="mb-5 sm:max-w-xs">
        <Select value={staffId} onChange={(e) => onStaff(e.target.value)}>
          <option value="">{m.anyoneAvailable}</option>
          {team.map((s) => (
            <option key={s.id} value={s.id}>
              {s.full_name}
            </option>
          ))}
        </Select>
      </Field>

      <p className="mb-2 text-small text-ash">{m.day}</p>
      <div className="scrollbar-none -mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 md:-mx-6 md:px-6" role="listbox" aria-label={m.day}>
        {days.map((d, i) => {
          const l = fmt.dayLabel(d);
          const active = d === date;
          const closed = dayStatus(hours, d, deskClosures).closed;
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={active}
              aria-disabled={closed}
              disabled={closed}
              title={closed ? m.closedDay : undefined}
              onClick={() => onDate(d)}
              className={clsx(
                "petal-sm flex w-16 shrink-0 flex-col items-center border py-2.5 transition-colors",
                closed
                  ? "cursor-not-allowed border-glass/40 text-ash/35"
                  : active
                    ? "border-magenta bg-magenta/15 text-pearl"
                    : "border-glass text-ash hover:text-pearl",
              )}
            >
              <span className="text-micro">{i === 0 ? t.common.today : l.weekday}</span>
              <span className="font-display text-xl">{l.day}</span>
              <span className="text-micro">{closed ? t.common.closed : l.month}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-small text-ash">{m.time}</p>
        <p className="text-micro text-ash tabular-nums">
          {!status.closed && status.open && status.close ? <span className="text-rose">{m.openHours({ open: status.open, close: status.close })}</span> : null}
          {!status.closed && status.open && !loading && (availability || visit) ? <span aria-hidden> · </span> : null}
          {!loading && (availability || visit) ? (slots.length ? m.openCount({ n: slots.length }) : m.fullyBooked) : null}
        </p>
      </div>

      {!multi && availability?.global_override_notice ? <p className="mb-3 text-small text-rose">{availability.global_override_notice}</p> : null}
      {!multi && infill && !infill.eligible && infill.reason ? (
        <p className="mb-3 text-small text-rose">{infill.reason}</p>
      ) : null}

      {error ? (
        <InlineError error={m.loadError({ error })} onRetry={() => setAttempt((n) => n + 1)} />
      ) : loading ? (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8" aria-busy="true" aria-label={m.loadingTimes}>
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} className="h-11 animate-pulse rounded-full bg-charcoal-2" />
          ))}
        </div>
      ) : slots.length === 0 ? (
        <EmptyState
          title={multi ? m.noFitMulti : availability?.is_bookable_date === false ? m.notBookable : m.noTimes}
          body={
            multi && swapCount
              ? m.reverseHas({ n: swapCount })
              : staffId
                ? m.tryAnyone
                : multi
                  ? m.tryOrder
                  : m.tryDay
          }
          action={
            multi && swapCount ? (
              <Btn
                onClick={() => {
                  const order = [...deskVisit.get().order].reverse();
                  deskVisit.set({ order, option: null });
                }}
              >
                {m.reverse}
              </Btn>
            ) : staffId ? (
              <Btn onClick={() => onStaff("")}>{m.showAnyone}</Btn>
            ) : (
              <Btn onClick={() => onDate(days[Math.min(days.indexOf(date) + 1, days.length - 1)]!)}>{m.nextDay}</Btn>
            )
          }
        />
      ) : (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8" aria-label={m.openTimes}>
          {slots.map((s) => {
            const active = slot?.service_start_utc === s.service_start_utc;
            return (
              <li key={s.service_start_utc}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => pick(s)}
                  className={clsx(
                    "h-11 w-full rounded-full border text-small tabular-nums transition-colors",
                    active ? "border-magenta bg-gradient-to-br from-magenta to-magenta-deep text-pearl" : "border-glass text-pearl hover:border-rose",
                  )}
                >
                  {fmt.time(s.service_start_utc)}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {option ? (
        <div className="mt-6 border-t border-glass pt-5">
          <VisitTimeline
            variant="desk"
            bufferMins={visit?.items[visit.items.length - 1]?.quote_summary.sterilization_buffer_mins ?? 0}
            legs={option.legs.map((l) => ({ name: items[l.index]?.treatment.item.name ?? "", startUtc: l.service_start_utc, endUtc: l.service_end_utc }))}
          />
        </div>
      ) : null}

      {isInfill && canOverrideInfill ? (
        <Field
          label={m.overrideLabel}
          hint={m.overrideHint}
          className="mt-6"
        >
          <Textarea rows={2} maxLength={500} value={overrideReason} onChange={(e) => onOverrideReason(e.target.value)} />
        </Field>
      ) : null}

      <StepFooter onBack={onBack} onNext={onNext} nextLabel={slot ? m.continueWith({ time: fmt.time(slot.service_start_utc) }) : m.chooseTime} disabled={!slot} />
    </Panel>
  );
}

function MoveButton({ dir, label, disabled, onClick }: { dir: "up" | "down"; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full border border-glass text-pearl transition-colors hover:border-magenta disabled:opacity-25"
    >
      <svg viewBox="0 0 16 16" className={clsx("size-3.5", dir === "down" && "rotate-180")} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3.5 10l4.5-4.5 4.5 4.5" />
      </svg>
    </button>
  );
}
