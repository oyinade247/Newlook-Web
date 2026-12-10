"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

import { BookingSheet } from "@/components/BookingSheet";
import { useCart, useStudentStatus } from "@/components/providers";
import { StudentBookingNote } from "@/components/student/Audience";
import { ApiError, getAvailability } from "@/lib/api";
import { orderCodes, type BusinessLine } from "@/lib/businessLines";
import { fcfa, minutes } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";
import type { Addon, Service } from "@/lib/types";
import { useBusinessLines } from "@/lib/useBusinessLines";

/** The treatment menu: reads like a spa price list, one row per service, tap to book. */
export function ServiceMenu({
  services: allServices,
  addons,
  limit,
  lines: initialLines,
}: {
  services: Service[];
  addons: Addon[];
  limit?: number;
  /** Switched-on business lines from the server; refreshed on the client after a few seconds. */
  lines?: BusinessLine[];
}) {
  const { t, err } = useT();
  const m = t.services.menu;
  const { lines, label } = useBusinessLines({ initial: initialLines });
  // Tabs follow the admin's business lines: a switched-off line, or one with no treatments, has no tab.
  const services = useMemo(
    () => (lines ? allServices.filter((s) => lines.some((l) => l.code === s.discipline)) : allServices),
    [allServices, lines],
  );
  const disciplines = useMemo(() => orderCodes(services.map((s) => s.discipline), lines), [services, lines]);
  const [picked, setPicked] = useState<string | null>(null);
  const active = picked && disciplines.includes(picked) ? picked : (disciplines[0] ?? "");
  const setActive = setPicked;
  /** A shared or saved link (?book=<treatment id>) whose treatment can't be booked right now. */
  const [linkNote, setLinkNote] = useState<string | null>(null);
  const [booking, setBooking] = useState<Service | null>(null);
  const cart = useCart();
  // "Change time" in the bag lands here with ?change=1: reopen the sheet for the visit in the bag.
  const firstInBag = cart.visit?.treatments[0]?.service.id;
  useEffect(() => {
    if (!firstInBag || new URLSearchParams(window.location.search).get("change") !== "1") return;
    const svc = services.find((s) => s.id === firstInBag);
    if (!svc) return;
    setActive(svc.discipline);
    setBooking(svc);
    window.history.replaceState(null, "", window.location.pathname);
  }, [firstInBag, services]);

  // "/services?book=<treatment id>": open that treatment's booking sheet straight away.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("book");
    if (!id) return;
    const svc = services.find((s) => s.id === id);
    if (svc) {
      setActive(svc.discipline);
      setBooking(svc);
      return;
    }
    // Not on the menu: ask the studio's calendar why (e.g. its business line is switched off for now).
    let live = true;
    getAvailability({ serviceId: id, date: new Date().toISOString().slice(0, 10) })
      .then(() => live && setLinkNote(m.linkUnavailable))
      .catch((e) => live && setLinkNote(e instanceof ApiError && e.code ? err(e) : m.linkUnavailable));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services]);

  const { isStudent } = useStudentStatus();
  const rows = services.filter((s) => s.discipline === active).slice(0, limit ?? Infinity);
  const addonsFor = (s: Service) => addons.filter((a) => s.allowed_addon_ids.includes(a.id));

  // Never a booking flow for a student account, wherever the menu appears.
  if (isStudent) return <StudentBookingNote />;

  const note = linkNote ? (
    <div role="status" className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-magenta/40 bg-magenta/10 p-4 text-small text-pearl">
      <p>{linkNote}</p>
      <button type="button" onClick={() => setLinkNote(null)} className="-m-2 min-h-11 min-w-11 shrink-0 text-ash hover:text-pearl">
        {m.dismiss}
      </button>
    </div>
  ) : null;

  if (!services.length) {
    return (
      <>
        {note}
        <p className="text-ash">{m.empty}</p>
      </>
    );
  }

  return (
    <div>
      {note}
      <div role="tablist" aria-label={m.tabsAria} className="scrollbar-none -mx-5 mb-6 flex gap-1 overflow-x-auto px-5">
        {disciplines.map((d) => (
          <button
            key={d}
            role="tab"
            type="button"
            aria-selected={d === active}
            onClick={() => setActive(d)}
            className={clsx(
              "relative shrink-0 rounded-full px-5 py-2.5 text-small transition-colors duration-200",
              d === active ? "text-pearl" : "text-ash hover:text-pearl",
            )}
          >
            {d === active ? (
              <motion.span
                layoutId="discipline-active"
                transition={transition.petal}
                className="absolute inset-0 rounded-full border border-magenta/60 bg-magenta/12"
              />
            ) : null}
            <span className="relative">{label(d)}</span>
          </button>
        ))}
      </div>

      {/* initial={false}: server-rendered menu is visible immediately; only tab switches animate. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.ul
          key={active}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: transition.exit }}
          transition={transition.petal}
          className="divide-y divide-glass border-y border-glass"
        >
          {rows.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setBooking(s)}
                className="group grid w-full grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-5 text-left"
              >
                <span className="font-display text-xl transition-colors duration-200 group-hover:text-rose md:text-2xl">
                  {s.name}
                </span>
                <span className="font-display text-lg tabular-nums md:text-xl">{fcfa(s.base_price_minor)}</span>
                <span className="text-small text-ash">
                  {minutes(s.base_duration_mins)}
                  {s.sterilization_buffer_mins ? m.sterileIncluded : ""}
                  {s.deposit_percentage < 100 ? m.deposit({ pct: s.deposit_percentage }) : ""}
                </span>
                <span className="text-small text-magenta opacity-80 transition-opacity group-hover:opacity-100">{m.book}</span>
              </button>
            </li>
          ))}
        </motion.ul>
      </AnimatePresence>

      <AnimatePresence>
        {booking ? <BookingSheet service={booking} addons={addonsFor(booking)} onClose={() => setBooking(null)} /> : null}
      </AnimatePresence>
    </div>
  );
}
