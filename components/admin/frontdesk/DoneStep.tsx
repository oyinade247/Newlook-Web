"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge, Btn, Panel, useToast } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { treatmentName, type FdAppointment, type FdCheckout, type FdCustomer, type FdSlot, type PaymentMode, type Treatment } from "./types";
import { deskVisit, useDeskVisit } from "./visit";

const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? full;

export function DoneStep({
  customer,
  treatment,
  slot,
  specialist,
  session,
  mode,
  onBookAnother,
}: {
  customer: FdCustomer;
  treatment: Treatment;
  slot: FdSlot;
  specialist: (id: string | null) => string;
  session: FdCheckout;
  mode: PaymentMode;
  onBookAnother: () => void;
}) {
  const toast = useToast();
  const { a, t, fmt } = useAdminT();
  const d = a.frontdesk.done;
  const [appt, setAppt] = useState<FdAppointment | null>(null);
  const visit = useDeskVisit();
  const legs = visit.option && visit.extras.length ? visit.option.legs : null;
  const names = legs
    ? visit.order.map((k) => (k === "primary" ? treatment.item.name : (visit.extras.find((e) => e.key === k)?.treatment.item.name ?? "")))
    : [treatmentName(treatment)];
  const what = names.length > 1 ? d.and({ list: names.slice(0, -1).join(", "), last: names[names.length - 1]! }) : names[0]!;

  useEffect(() => {
    if (!session.appointment_id) return;
    api<FdAppointment>(`/scheduling/appointments/${session.appointment_id}`, { auth: true, cache: "no-store" })
      .then(setAppt)
      .catch(() => setAppt(null)); // the summary below still has everything from the booking itself
  }, [session.appointment_id]);

  const start = appt?.service_start_utc ?? slot.service_start_utc;
  const end = legs ? visit.option!.service_end_utc : (appt?.service_end_utc ?? slot.service_end_utc);
  const link = session.paystack?.authorization_url ?? null;
  const settled = session.status === "SETTLED" || session.status === "SETTLED_LATE_RECOVERY";
  const day = start.slice(0, 10);

  const message = link
    ? d.message({
        name: firstName(customer.full_name),
        what,
        plural: names.length > 1,
        when: fmt.longDate(start),
        amount: fcfa(session.payable_now_minor),
        link,
      })
    : "";
  const digits = (customer.phone_e164 ?? "").replace(/\D/g, "");
  const whatsapp = digits && link ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast(d.copied);
    } catch {
      toast(d.copyFailed, "error");
    }
  };

  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-2xl">{settled ? d.paidTitle : d.waitingTitle}</h2>
        <Badge tone={settled ? "positive" : "attention"}>{settled ? d.confirmed : d.awaiting}</Badge>
      </div>
      <p className="mt-2 text-small text-ash">
        {d.bookedFor({ name: customer.full_name, what, when: fmt.longDate(start) })}
      </p>
      {legs ? (
        <ol className="mt-4 space-y-1.5 text-small">
          {legs.map((l, i) => (
            <li key={l.index} className="flex gap-3">
              <span className="w-24 shrink-0 text-rose tabular-nums">
                {d.range({ start: fmt.time(l.service_start_utc), end: fmt.time(l.service_end_utc) })}
              </span>
              <span>{names[i]}</span>
            </li>
          ))}
        </ol>
      ) : null}

      <dl className="mt-6 grid gap-x-8 gap-y-4 border-t border-glass pt-5 text-small sm:grid-cols-2">
        <Row label={d.reference} value={appt?.booking_reference ?? t.common.loading} />
        <Row label={d.time} value={d.range({ start: fmt.time(start), end: fmt.time(end) })} />
        {legs ? null : <Row label={d.specialist} value={specialist(appt?.staff_id ?? null)} />}
        <Row label={d.phone} value={customer.phone_e164 ?? d.notOnFile} />
        <Row label={settled ? d.paidDesk : d.toPay} value={fcfa(session.payable_now_minor)} />
        {session.deferred_balance_minor > 0 ? <Row label={d.balance} value={fcfa(session.deferred_balance_minor)} /> : null}
      </dl>

      {mode === "PAYLINK" && !settled ? (
        <div className="mt-6 border-t border-glass pt-5">
          <p className="text-small">{d.linkTitle}</p>
          {link ? (
            <>
              <p className="mt-1 text-micro text-ash">
                {d.share}
                {session.hold_expires_utc ? d.heldUntil({ time: fmt.time(session.hold_expires_utc) }) : ""}
              </p>
              <div className="petal-sm mt-3 border border-glass bg-charcoal-2 px-3.5 py-3 text-small break-all select-all">{link}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Btn variant="primary" onClick={copy}>
                  {d.copy}
                </Btn>
                {whatsapp ? (
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="petal-sm inline-flex h-10 items-center border border-glass bg-charcoal-2 px-4 text-small font-medium hover:border-glass-strong">
                    {d.whatsapp}
                  </a>
                ) : null}
              </div>
            </>
          ) : (
            <p className="mt-1 text-small text-magenta">
              {d.noLink}
            </p>
          )}
        </div>
      ) : settled ? (
        <p className="mt-6 border-t border-glass pt-5 text-small text-rose">
          {d.paidNote({ amount: fcfa(session.payable_now_minor) })}
        </p>
      ) : null}

      <div className="mt-7 flex flex-wrap justify-end gap-2 border-t border-glass pt-5">
        <Link
          href={`/admin/today?date=${day}`}
          className="petal-sm inline-flex h-10 items-center border border-glass bg-charcoal-2 px-4 text-small font-medium hover:border-glass-strong"
        >
          {d.openToday}
        </Link>
        <Btn
          variant="primary"
          onClick={() => {
            deskVisit.reset();
            onBookAnother();
          }}
        >
          {d.another}
        </Btn>
      </div>
    </Panel>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-micro text-ash">{label}</dt>
      <dd className="mt-0.5 tabular-nums">{value}</dd>
    </div>
  );
}
