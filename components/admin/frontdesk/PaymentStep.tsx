"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";

import { Btn, Field, InlineError, Panel, Textarea, Toggle, errorMessage } from "@/components/admin/kit";
import { ApiError, api, newIdempotencyKey } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import type { AdminMessages } from "@/lib/i18n/admin";
import { refreshOpeningHours } from "@/lib/openingHours";

import { StepFooter } from "./TreatmentStep";

/** Treatments from this price ask for a deposit online by default (the rest is paid at the visit). */
const DEPOSIT_DEFAULT_FROM_MINOR = 15_000 * 100;
import { treatmentHasSafetyGate, type FdAddon, type FdCheckout, type FdCustomer, type FdSlot, type PaymentMode, type Treatment } from "./types";
import { useDeskVisit, visitItems } from "./visit";

type AppointmentSpec = {
  service_id?: string;
  package_id?: string;
  staff_id: string | null;
  service_start_utc: string;
  addons: { addon_id: string; quantity: number }[];
  pay_deposit_only: boolean;
  precheckout_safety_confirmed: boolean;
  infill_override_reason?: string;
};

/** One `appointment`, or a visit of up to four `appointments` paid together (never both). */
type CheckoutBody = {
  location_id: string;
  currency: "XOF";
  target_customer_id: string;
  booking_source: "STAFF_ASSISTED_PAYLINK" | "STAFF_WALK_IN_POS";
  appointment?: AppointmentSpec;
  appointments?: AppointmentSpec[];
};

type Problem = { message: string; action?: "time" | "override" };

export function PaymentStep({
  customer,
  treatment,
  addons,
  staffId,
  slot,
  totalMinor,
  canOverrideInfill,
  overrideReason,
  onOverrideReason,
  onBack,
  onPickTime,
  onBooked,
}: {
  customer: FdCustomer;
  treatment: Treatment;
  addons: FdAddon[];
  staffId: string;
  slot: FdSlot;
  totalMinor: number;
  canOverrideInfill: boolean;
  overrideReason: string;
  onOverrideReason: (r: string) => void;
  onBack: () => void;
  onPickTime: () => void;
  onBooked: (session: FdCheckout, mode: PaymentMode) => void;
}) {
  const { a } = useAdminT();
  const m = a.frontdesk.payment;
  const [mode, setMode] = useState<PaymentMode>("PAYLINK");
  // Studio policy: higher-value treatments are secured with an online deposit; the rest is paid at the visit.
  const [depositOnly, setDepositOnly] = useState(totalMinor >= DEPOSIT_DEFAULT_FROM_MINOR);
  // "Paid at the desk" books as paid, so staff confirm the money is actually in hand first.
  const [moneyReceived, setMoneyReceived] = useState(false);
  const visitState = useDeskVisit();
  const items = visitItems(treatment, addons, visitState);
  const multi = items.length > 1 && Boolean(visitState.option);
  const gated = items.some((it) => treatmentHasSafetyGate(it.treatment));
  const [checks, setChecks] = useState<boolean[]>(() => m.safetyChecks.map(() => false));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [showOverride, setShowOverride] = useState(false);

  const body = useMemo<CheckoutBody>(() => {
    const reason = overrideReason.trim();
    const spec = (t: Treatment, a: FdAddon[], start: string, staff: string | null): AppointmentSpec => ({
      ...(t.kind === "service" ? { service_id: t.item.id } : { package_id: t.item.id }),
      staff_id: staff,
      service_start_utc: start,
      addons: a.map((x) => ({ addon_id: x.id, quantity: x.quantity ?? 1 })),
      pay_deposit_only: depositOnly,
      precheckout_safety_confirmed: treatmentHasSafetyGate(t) ? checks.every(Boolean) : false,
      ...(canOverrideInfill && reason ? { infill_override_reason: reason } : {}),
    });
    const base = {
      location_id: STUDIO_LOCATION_ID,
      currency: "XOF" as const,
      target_customer_id: customer.id,
      booking_source: mode === "PAYLINK" ? ("STAFF_ASSISTED_PAYLINK" as const) : ("STAFF_WALK_IN_POS" as const),
    };
    if (multi && visitState.option) {
      // The favourite specialist only takes the treatments they're qualified for (worked out with the times).
      return {
        ...base,
        appointments: items.map((it, i) => spec(it.treatment, it.addons, visitState.option!.legs[i]!.service_start_utc, visitState.staffIds[i] ?? null)),
      };
    }
    return { ...base, appointment: spec(treatment, addons, slot.service_start_utc, staffId || null) };
  }, [customer.id, mode, treatment, staffId, slot, addons, depositOnly, checks, canOverrideInfill, overrideReason, multi, visitState.option, visitState.staffIds, items]);

  // One idempotency key per distinct request, so a double tap or a retry after a dropped
  // connection never books twice, while a changed request is a new booking.
  const bodyKey = JSON.stringify(body);
  const idemKey = useMemo(() => newIdempotencyKey("desk"), [bodyKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = (!gated || checks.every(Boolean)) && (mode !== "DESK" || moneyReceived);

  const submit = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const session = await api<FdCheckout>("/checkout/sessions", { method: "POST", auth: true, body, idempotencyKey: idemKey });
      onBooked(session, mode);
    } catch (e) {
      setProblem(describe(e, canOverrideInfill, m.problems));
      if (e instanceof ApiError && e.code === "INFILL_WINDOW_EXCEEDED" && canOverrideInfill) setShowOverride(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title={m.title} description={m.description}>
      <div role="radiogroup" aria-label={m.group} className="grid gap-3 sm:grid-cols-2">
        <PayOption
          active={mode === "PAYLINK"}
          onClick={() => setMode("PAYLINK")}
          title={m.linkTitle}
          badge={m.recommended}
          body={m.linkBody}
        />
        <PayOption
          active={mode === "DESK"}
          onClick={() => {
            setMode("DESK");
            setMoneyReceived(false);
          }}
          title={m.deskTitle}
          body={m.deskBody}
        />
      </div>

      {mode === "DESK" ? (
        <label className="petal-sm mt-4 flex cursor-pointer items-start gap-3 border border-glass bg-charcoal-2 px-3.5 py-3 text-small">
          <input
            type="checkbox"
            className="mt-0.5 size-4 shrink-0 accent-[#ff1e8a]"
            checked={moneyReceived}
            onChange={(e) => setMoneyReceived(e.target.checked)}
          />
          <span>
            {depositOnly ? m.receivedDeposit : m.receivedFull}
            <span className="mt-0.5 block text-micro text-ash">{m.momoCheck}</span>
          </span>
        </label>
      ) : null}

      <div className="mt-5 border-t border-glass pt-4">
        <Toggle
          checked={depositOnly}
          onChange={setDepositOnly}
          label={mode === "PAYLINK" ? m.askDeposit : m.depositPaid}
          hint={m.depositHint}
        />
      </div>

      {gated ? (
        <fieldset className="mt-5 border-t border-glass pt-5">
          <legend className="sr-only">{m.healthCheck}</legend>
          <p className="text-small">{m.healthCheck}</p>
          <p className="mt-1 mb-3 text-micro text-ash">{m.healthHint}</p>
          <ul className="space-y-2">
            {m.safetyChecks.map((c, i) => (
              <li key={i}>
                <label className="petal-sm flex cursor-pointer items-start gap-3 border border-glass bg-charcoal-2 px-3.5 py-3 text-small">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-[#ff1e8a]"
                    checked={checks[i]}
                    onChange={(e) => setChecks((cur) => cur.map((v, j) => (j === i ? e.target.checked : v)))}
                  />
                  <span>{c}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-micro text-ash">{m.healthNo}</p>
        </fieldset>
      ) : null}

      {showOverride && canOverrideInfill ? (
        <Field label={m.overrideLabel} hint={m.overrideHint} className="mt-5">
          <Textarea rows={2} maxLength={500} value={overrideReason} onChange={(e) => onOverrideReason(e.target.value)} />
        </Field>
      ) : null}

      <div className="mt-5 flex items-baseline justify-between border-t border-glass pt-4">
        <span className="text-small text-ash">{multi ? m.visitTotal({ n: items.length }) : m.treatmentTotal}</span>
        <span className="font-display text-2xl tabular-nums">{fcfa(totalMinor)}</span>
      </div>

      {problem ? (
        <div className="mt-4 space-y-3">
          <InlineError error={problem.message} />
          {problem.action === "time" ? <Btn onClick={onPickTime}>{m.chooseAnother}</Btn> : null}
        </div>
      ) : null}

      <StepFooter
        onBack={onBack}
        onNext={submit}
        busy={busy}
        disabled={!ready || (showOverride && !overrideReason.trim())}
        nextLabel={
          busy
            ? m.booking
            : multi
              ? mode === "PAYLINK"
                ? m.bookAllLink({ n: items.length })
                : m.bookAllDesk({ n: items.length })
              : mode === "PAYLINK"
                ? m.bookLink
                : m.bookDesk
        }
      />
    </Panel>
  );
}

function PayOption({ active, onClick, title, body, badge }: { active: boolean; onClick: () => void; title: string; body: string; badge?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={clsx(
        "petal-sm flex items-start gap-3 border px-4 py-3.5 text-left transition-colors",
        active ? "border-magenta bg-magenta/10" : "border-glass bg-charcoal-2 hover:border-glass-strong",
      )}
    >
      <span aria-hidden className={clsx("mt-1 grid size-4 shrink-0 place-items-center rounded-full border", active ? "border-magenta" : "border-glass-strong")}>
        {active ? <span className="size-2 rounded-full bg-magenta" /> : null}
      </span>
      <span>
        <span className="flex flex-wrap items-center gap-2 text-small">
          {title}
          {badge ? <span className="rounded-full border border-rose/50 px-2 py-0.5 text-micro text-rose">{badge}</span> : null}
        </span>
        <span className="mt-1 block text-micro text-ash">{body}</span>
      </span>
    </button>
  );
}

function describe(e: unknown, canOverride: boolean, p: AdminMessages["frontdesk"]["payment"]["problems"]): Problem {
  if (!(e instanceof ApiError)) return { message: errorMessage(e) };
  switch (e.code) {
    case "PRECHECKOUT_SAFETY_UNCONFIRMED":
      return { message: p.safety };
    case "INFILL_WINDOW_EXCEEDED":
      return canOverride
        ? { message: p.infillCanOverride({ message: e.message }), action: "override" }
        : { message: p.infillAsk({ message: e.message }) };
    case "INFILL_NO_PRIOR_FULL_SET":
    case "INFILL_TOO_SOON":
    case "MAX_CONSECUTIVE_INFILLS_REACHED":
      return { message: e.message, action: "time" };
    case "UNPAID_NOSHOW_PENALTY_BLOCK":
      return { message: p.noshow };
    case "INSUFFICIENT_PERMISSIONS":
      return { message: p.permission };
    case "STUDIO_CLOSED":
      void refreshOpeningHours();
      return { message: p.closed, action: "time" };
    case "SLOT_UNAVAILABLE":
    case "SLOT_ALREADY_BOOKED":
    case "SLOT_BLOCKED_BY_OVERRIDE":
    case "RESOURCE_UNAVAILABLE":
    case "STAFF_NOT_QUALIFIED":
      return { message: p.slot, action: "time" };
    case "PAYMENT_GATEWAY_UNAVAILABLE":
      return { message: p.gateway };
  }
  if (e.status === 409) return { message: p.taken, action: "time" };
  return { message: e.message };
}
