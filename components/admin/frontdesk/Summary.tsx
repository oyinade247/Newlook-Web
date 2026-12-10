"use client";

import clsx from "clsx";

import { optionsSummary } from "@/components/booking/options";
import { fcfa, minutes } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { treatmentDuration, treatmentName, treatmentPrice, type FdAddon, type FdCustomer, type FdSlot, type Treatment } from "./types";
import { useDeskVisit, visitItems } from "./visit";

/** Numbered step list. Earlier steps can be revisited until the booking is made. */
export function Stepper({ step, maxReached, locked, onGo }: { step: number; maxReached: number; locked: boolean; onGo: (i: number) => void }) {
  const { a } = useAdminT();
  return (
    <ol className="scrollbar-none mb-6 flex gap-1 overflow-x-auto" aria-label={a.frontdesk.steps.label}>
      {a.frontdesk.steps.names.map((name, i) => {
        const current = i === step;
        const reachable = !locked && i <= maxReached && i < 4 && !current;
        return (
          <li key={i} className="shrink-0">
            <button
              type="button"
              disabled={!reachable}
              aria-current={current ? "step" : undefined}
              onClick={() => onGo(i)}
              className={clsx(
                "flex items-center gap-2 rounded-full px-3 py-1.5 text-small transition-colors",
                current ? "border border-magenta/60 bg-magenta/12 text-pearl" : reachable ? "text-ash hover:text-pearl" : "text-ash/50",
              )}
            >
              <span
                aria-hidden
                className={clsx(
                  "grid size-5 place-items-center rounded-full text-micro tabular-nums",
                  current ? "bg-magenta text-pearl" : i < step || (locked && i <= step) ? "bg-rose/25 text-rose" : "border border-glass",
                )}
              >
                {i + 1}
              </span>
              <span className={clsx(!current && "sr-only sm:not-sr-only")}>{name}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function BookingSummary({
  customer,
  treatment,
  addons,
  slot,
  specialist,
  totalMinor,
  durationMins,
}: {
  customer: FdCustomer | null;
  treatment: Treatment | null;
  addons: FdAddon[];
  slot: FdSlot | null;
  specialist: string | null;
  totalMinor: number | null;
  durationMins: number | null;
}) {
  const { a, t, fmt } = useAdminT();
  const s = a.frontdesk.summary;
  const visit = useDeskVisit();
  const items = visitItems(treatment, addons, visit);
  const multi = items.length > 1;
  const discount = visit.quote && multi ? visit.quote.discount_minor : 0;
  // Until the combined quote arrives, add the treatments up locally so the total never shows one of them only.
  if (multi && !visit.quote) {
    totalMinor = items.reduce((n, it) => n + treatmentPrice(it.treatment) + it.addons.reduce((m, a) => m + a.price_minor * (a.quantity ?? 1), 0), 0);
    durationMins = items.reduce((n, it) => n + treatmentDuration(it.treatment) + it.addons.reduce((m, a) => m + a.additional_duration_mins * (a.quantity ?? 1), 0), 0);
  }
  return (
    <aside className="petal border border-glass bg-charcoal p-5" aria-label={s.label}>
      <h2 className="font-display text-xl">{s.title}</h2>
      <dl className="mt-4 space-y-4 text-small">
        <Item label={s.customer}>
          {customer ? (
            <>
              <span className="block">{customer.full_name}</span>
              <span className="block text-micro text-ash tabular-nums">{customer.phone_e164 ?? customer.email}</span>
            </>
          ) : (
            <Empty>{s.notChosen}</Empty>
          )}
        </Item>
        <Item label={multi ? s.treatmentsInVisit({ n: items.length }) : s.treatment}>
          {multi ? (
            <ol className="space-y-2">
              {items.map((it, i) => (
                <li key={it.key}>
                  <span className="block">
                    {visit.option?.legs[i] ? <span className="mr-1.5 text-rose tabular-nums">{fmt.time(visit.option.legs[i]!.service_start_utc)}</span> : `${i + 1}. `}
                    {treatmentName(it.treatment)}
                  </span>
                  {it.addons.length ? <span className="block text-micro text-ash">{optionsSummary(it.addons)}</span> : null}
                </li>
              ))}
              {durationMins ? <li className="text-micro text-ash">{s.inAll({ duration: minutes(durationMins) })}</li> : null}
            </ol>
          ) : treatment ? (
            <>
              <span className="block">
                {treatmentName(treatment)}
                {treatment.kind === "package" ? <span className="text-ash">{s.package}</span> : null}
              </span>
              {addons.length ? <span className="block text-micro text-ash">{optionsSummary(addons)}</span> : null}
              <span className="block text-micro text-ash">{minutes(durationMins ?? treatmentDuration(treatment))}</span>
            </>
          ) : (
            <Empty>{s.notChosen}</Empty>
          )}
        </Item>
        <Item label={s.time}>
          {slot ? (
            <>
              <span className="block">{fmt.longDate(slot.service_start_utc)}</span>
              {multi && visit.option ? <span className="block text-micro text-ash">{s.doneBy({ time: fmt.time(visit.option.service_end_utc) })}</span> : null}
              <span className="block text-micro text-ash">{s.withSpecialist({ name: specialist ?? s.anyoneAvailable })}</span>
            </>
          ) : (
            <Empty>{s.notChosen}</Empty>
          )}
        </Item>
      </dl>
      {discount > 0 ? (
        <p className="mt-5 flex items-baseline justify-between border-t border-glass pt-4 text-micro text-rose">
          <span>{s.festivalDiscount}</span>
          <span className="tabular-nums">−{fcfa(discount)}</span>
        </p>
      ) : null}
      <div className={clsx("flex items-baseline justify-between border-t border-glass pt-4", discount > 0 ? "mt-3" : "mt-5")}>
        <span className="text-small text-ash">{t.common.total}</span>
        <span className="font-display text-2xl tabular-nums">{totalMinor !== null ? fcfa(totalMinor) : "–"}</span>
      </div>
    </aside>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-micro text-ash">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <span className="text-ash/70">{children}</span>;
