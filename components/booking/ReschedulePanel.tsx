"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

import { Button, ErrorNote } from "@/components/ui";
import { ApiError, getAvailability, rescheduleAppointment } from "@/lib/api";
import { upcomingDays } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { riseChild, staggerParent, transition } from "@/lib/motion";
import { dayStatus, refreshOpeningHours, useOpeningHours } from "@/lib/openingHours";
import type { Appointment, Slot } from "@/lib/types";

/** Answers that mean "that time is no longer free": show the message and offer the day's times again. */
const TAKEN = new Set([
  "SLOT_ALREADY_BOOKED",
  "SLOT_UNAVAILABLE",
  "SLOT_TEMPORARILY_LOCKED",
  "SLOT_BLOCKED_BY_OVERRIDE",
  "RESOURCE_UNAVAILABLE",
  "CUSTOMER_SLOT_OVERLAP",
  "SLOT_IN_PAST",
  "STUDIO_CLOSED",
  "STAFF_NOT_QUALIFIED",
]);

/** The hours in a RESCHEDULE_TOO_LATE detail ("…up to 24 hours before the start…"), if present. */
export const cutoffFromDetail = (detail: string): number | null => {
  const m = detail.match(/up to (\d+) hours?/);
  return m ? Number(m[1]) : null;
};

/** Self-service "Change time" for one booking on My bookings: day chips, free times, then move it. */
export function ReschedulePanel({
  appointment,
  serviceName,
  whatsappHref,
  tooLateHours,
  onTooLate,
  onMoved,
  onClose,
  ownBookings = [],
}: {
  appointment: Appointment;
  /** The client's other active bookings: times that would overlap them aren't offered. */
  ownBookings?: { service_start_utc: string; service_end_utc: string }[];
  serviceName: string;
  /** wa.me link with the prefilled "please move my booking" message, or null when the studio has no WhatsApp. */
  whatsappHref: string | null;
  /** Set when this booking is already known to be inside the studio's change cutoff: skip the picker. */
  tooLateHours: number | null | undefined;
  /** The API said it's too late; `hours` is the cutoff it named, when it named one. */
  onTooLate: (hours: number | null) => void;
  onMoved: (updated: Appointment) => void;
  onClose: () => void;
}) {
  const { t, fmt } = useT();
  const m = t.account.bookings.reschedule;
  const { hours } = useOpeningHours();
  const days = useMemo(() => upcomingDays(14, 0), []);
  const addonIds = useMemo(
    () => (appointment.addons ?? []).flatMap((a) => Array.from({ length: Math.max(1, a.quantity || 1) }, () => a.addon_id)),
    [appointment.addons],
  );
  const currentDay = appointment.service_start_utc.slice(0, 10);
  const [date, setDate] = useState<string>(() => (days.includes(currentDay) ? currentDay : days[0]!));
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Land on an open day once the opening hours are known.
  useEffect(() => {
    if (!dayStatus(hours, date).closed) return;
    const firstOpen = days.find((d) => !dayStatus(hours, d).closed);
    if (firstOpen) setDate(firstOpen);
  }, [hours]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tooLateHours !== undefined) return;
    if (dayStatus(hours, date).closed) {
      setSlots([]);
      return;
    }
    let live = true;
    setLoading(true);
    setPicked(null);
    getAvailability({ serviceId: appointment.service_id, date, addonIds })
      .then((a) => {
        if (!live) return;
        const now = Date.now();
        const clashes = (s: Slot) =>
          ownBookings.some((b) => Date.parse(s.service_start_utc) < Date.parse(b.service_end_utc) && Date.parse(b.service_start_utc) < Date.parse(s.service_end_utc));
        setSlots(
          a.slots.filter(
            (s) => s.service_start_utc !== appointment.service_start_utc && Date.parse(s.service_start_utc) > now && s.available_staff_ids.length && !clashes(s),
          ),
        );
      })
      .catch((e) => {
        if (!live) return;
        setSlots([]);
        setError(e instanceof ApiError ? e.message : t.account.bookings.loadError);
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [date, reloadKey, hours, tooLateHours]); // eslint-disable-line react-hooks/exhaustive-deps

  const when = (iso: string) => `${fmt.fullDay(iso)}, ${fmt.time(iso)}`;

  const move = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    // Keep the same artist when they're free then; otherwise anyone qualified who is.
    const staff = appointment.staff_id && picked.available_staff_ids.includes(appointment.staff_id) ? appointment.staff_id : picked.available_staff_ids[0];
    try {
      const updated = await rescheduleAppointment(appointment.id, { new_service_start_utc: picked.service_start_utc, ...(staff ? { staff_id: staff } : {}) });
      onMoved({ ...appointment, ...updated });
    } catch (e) {
      if (e instanceof ApiError && e.code === "RESCHEDULE_TOO_LATE") {
        onTooLate(cutoffFromDetail(e.problem.detail));
      } else if (e instanceof ApiError && TAKEN.has(e.code)) {
        setError(`${e.message} ${m.takenRefreshed}`);
        if (e.code === "STUDIO_CLOSED") void refreshOpeningHours();
        setReloadKey((k) => k + 1);
      } else {
        setError(e instanceof ApiError ? e.message : t.account.bookings.loadError);
      }
    } finally {
      setBusy(false);
    }
  };

  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium text-pearl">{tooLateHours !== undefined ? serviceName : m.title}</p>
        <p className="mt-0.5 text-ash">
          {tooLateHours !== undefined ? null : <span className="text-pearl/90">{serviceName} · </span>}
          {m.now({ when: fmt.longDate(appointment.service_start_utc) })}
        </p>
      </div>
      <button type="button" onClick={onClose} className="-mt-2 -mr-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-ash hover:text-pearl" aria-label={m.close}>
        <span aria-hidden className="text-lg leading-none">×</span>
      </button>
    </div>
  );

  if (tooLateHours !== undefined) {
    return (
      <motion.div
        data-reschedule-too-late
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition.petal}
        className="petal-sm mt-4 border border-glass bg-charcoal-2/60 p-4 text-small"
      >
        {header}
        <p className="mt-3 font-medium text-pearl">{tooLateHours !== null ? m.tooLateTitle({ hours: tooLateHours }) : m.tooLateTitleUnknown}</p>
        <p className="mt-1 text-ash">{whatsappHref ? m.tooLateBody : m.noWhatsapp}</p>
        {whatsappHref ? (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="petal-sm mt-3 inline-flex min-h-11 items-center border border-magenta/60 px-4 text-magenta hover:bg-magenta/10"
          >
            {m.whatsapp}
          </a>
        ) : null}
      </motion.div>
    );
  }

  return (
    <motion.div
      data-reschedule-panel
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={transition.petal}
      className="petal-sm mt-4 min-w-0 border border-glass bg-charcoal-2/60 p-4 text-small"
    >
      {header}

      <p className="mt-4 mb-2 text-ash">{m.chooseDay}</p>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="listbox" aria-label={m.dayAria}>
        {days.map((d) => {
          const l = fmt.dayLabel(d);
          const active = d === date;
          const closed = dayStatus(hours, d).closed;
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={active}
              aria-disabled={closed}
              disabled={closed}
              data-day={d}
              title={closed ? m.closedDayTitle : undefined}
              onClick={() => {
                setError(null);
                setDate(d);
              }}
              className={clsx(
                "relative flex min-h-11 w-15 shrink-0 flex-col items-center rounded-[1.25rem] border py-2.5 transition-colors duration-200",
                closed ? "cursor-not-allowed border-glass/40 text-ash/35" : active ? "border-transparent text-pearl" : "border-glass text-ash hover:text-pearl",
              )}
            >
              {active ? (
                <motion.span
                  layoutId={`resched-day-${appointment.id}`}
                  transition={transition.petal}
                  className="absolute inset-0 rounded-[1.25rem] bg-gradient-to-b from-magenta to-magenta-deep shadow-[0_8px_24px_-8px_rgb(255_30_138/0.8)]"
                />
              ) : null}
              <span className="relative text-micro">{l.weekday}</span>
              <span className="relative font-display text-lg">{l.day}</span>
              <span className="relative text-micro">{closed ? t.common.closed : l.month}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 mb-2 text-ash">{m.chooseTime}</p>
      {loading ? (
        <p className="text-ash" aria-busy>
          {m.loadingTimes}
        </p>
      ) : slots && !slots.length ? (
        <p className="text-ash">{m.noTimes}</p>
      ) : slots ? (
        <AnimatePresence mode="wait">
          <motion.ul key={`${date}-${reloadKey}`} variants={staggerParent} initial="hidden" animate="show" className="grid grid-cols-4 gap-2 sm:grid-cols-6" aria-label={m.timesAria}>
            {slots.map((s) => {
              const selected = picked?.service_start_utc === s.service_start_utc;
              return (
                <motion.li key={s.service_start_utc} variants={riseChild}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    data-slot={s.service_start_utc}
                    onClick={() => {
                      setError(null);
                      setPicked(s);
                    }}
                    className={clsx(
                      "relative h-11 w-full rounded-full text-small tabular-nums transition-colors duration-200",
                      selected ? "text-pearl" : "border border-glass text-pearl hover:border-rose",
                    )}
                  >
                    {selected ? (
                      <motion.span
                        layoutId={`resched-slot-${appointment.id}`}
                        transition={transition.petal}
                        className="absolute inset-0 rounded-full bg-gradient-to-br from-magenta to-magenta-deep shadow-[0_0_0_1px_rgb(255_133_192/0.5),0_8px_22px_-8px_rgb(255_30_138/0.9)]"
                      />
                    ) : null}
                    <span className="relative">{fmt.time(s.service_start_utc)}</span>
                  </button>
                </motion.li>
              );
            })}
          </motion.ul>
        </AnimatePresence>
      ) : null}

      {error ? (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      ) : null}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        <button type="button" onClick={onClose} disabled={busy} className="inline-flex min-h-11 items-center justify-center px-4 text-ash hover:text-pearl">
          {m.keep}
        </button>
        <Button type="button" onClick={move} disabled={!picked || busy} data-move-booking className="h-auto min-h-11 py-2 text-center">
          {busy ? m.moving : picked ? m.move({ when: when(picked.service_start_utc) }) : m.pickFirst}
        </Button>
      </div>
    </motion.div>
  );
}
