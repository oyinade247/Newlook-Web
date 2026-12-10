"use client";

import Link from "next/link";
import { useState } from "react";

import { Btn, ConfirmButton, useToast } from "@/components/admin/kit";
import { api, ApiError } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

import type { AppointmentStatus, StaffAppointment } from "./types";

export type Transition = "check-in" | "start" | "complete" | "no-show" | "cancel";

/** The state machine from scheduling/domain/appointment_state.py, from the front desk's side. */
export const NEXT_STEPS: Record<AppointmentStatus, Transition[]> = {
  PENDING_PAYMENT: ["cancel"],
  CONFIRMED: ["check-in", "no-show", "cancel"],
  CHECKED_IN: ["start"],
  IN_PROGRESS: ["complete"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
  EXPIRED: [],
};

/** `early`: the API refused because it's before the booked time; the desk can confirm and retry. */
export type ActionProblem = { message: string; complianceLink?: boolean; early?: boolean };

/** Runs one lifecycle transition with version CAS. Returns the updated appointment or a problem to show. */
export function useTransition() {
  const toast = useToast();
  const { a } = useAdminT();
  const m = a.studio.actions;
  return async (
    appt: StaffAppointment,
    step: Transition,
    extra?: { reason?: string; confirmEarly?: boolean },
  ): Promise<{ ok: StaffAppointment } | { problem: ActionProblem; stale: boolean }> => {
    try {
      const body: Record<string, unknown> = { expected_version: appt.version };
      if (step === "cancel" && extra?.reason) body.reason = extra.reason;
      if (extra?.confirmEarly) body.confirm_early = true;
      const updated = await api<StaffAppointment>(`/scheduling/appointments/${appt.id}/${step}`, { method: "POST", auth: true, body });
      toast(m.done[step]);
      return { ok: updated };
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.code === "COMPLIANCE_GATE_UNSATISFIED") {
          return { problem: { message: m.complianceFirst({ message: e.message }), complianceLink: true }, stale: false };
        }
        if (e.code === "TOO_EARLY_TO_START" || e.code === "TOO_EARLY_TO_COMPLETE") {
          return { problem: { message: e.message, early: true }, stale: false };
        }
        if (e.code === "STALE_APPOINTMENT_VERSION" || e.code === "INVALID_APPOINTMENT_STATE") {
          toast(m.stale, "error");
          return { problem: { message: m.stale }, stale: true };
        }
        return { problem: { message: e.message }, stale: false };
      }
      return { problem: { message: m.offline }, stale: false };
    }
  };
}

/** Row and sheet buttons: only the valid next actions for the appointment's status. Cancelling needs a reason, so it lives in the sheet. */
export function AppointmentActions({
  appt,
  onDone,
  onProblem,
  compact,
}: {
  appt: StaffAppointment;
  onDone: (updated: StaffAppointment) => void;
  onProblem: (p: ActionProblem | null, stale: boolean) => void;
  compact?: boolean;
}) {
  const run = useTransition();
  const { a, fmt } = useAdminT();
  const m = a.studio.actions;
  const [busy, setBusy] = useState<Transition | null>(null);
  /** Start/complete refused as too early: ask before overriding. */
  const [early, setEarly] = useState<"start" | "complete" | null>(null);
  const steps = (NEXT_STEPS[appt.status] ?? []).filter((s) => s !== "cancel");

  const go = async (step: Transition, confirmEarly = false) => {
    setBusy(step);
    setEarly(null);
    onProblem(null, false);
    const res = await run(appt, step, confirmEarly ? { confirmEarly: true } : undefined);
    setBusy(null);
    if ("ok" in res) onDone(res.ok);
    else if (res.problem.early && (step === "start" || step === "complete")) setEarly(step);
    else onProblem(res.problem, res.stale);
  };

  if (early) {
    const time = fmt.time(appt.service_start_utc);
    return (
      <div
        role="alertdialog"
        aria-label={early === "start" ? m.earlyStart({ time }) : m.earlyComplete({ time })}
        className={compact ? "petal-sm max-w-72 border border-magenta/40 bg-magenta/10 p-3 text-left text-small" : "petal-sm border border-magenta/40 bg-magenta/10 p-3.5 text-small"}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <p>{early === "start" ? m.earlyStart({ time }) : m.earlyComplete({ time })}</p>
        <div className="mt-2.5 flex flex-wrap justify-end gap-2">
          <Btn variant="quiet" className="min-h-11" onClick={() => setEarly(null)}>
            {m.notYet}
          </Btn>
          <Btn variant="primary" className="min-h-11" disabled={busy !== null} onClick={() => go(early, true)}>
            {early === "start" ? m.yesStart : m.yesComplete}
          </Btn>
        </div>
      </div>
    );
  }

  if (!steps.length) return compact ? <span className="text-micro text-ash">{appt.status === "COMPLETED" ? m.allDone : m.nothingToDo}</span> : null;

  const size = compact ? "h-9 px-3" : "";
  return (
    // Stop clicks reaching the row, which opens the details sheet.
    <div className={compact ? "flex flex-nowrap items-center justify-end gap-1" : "flex flex-wrap items-center justify-end gap-2"} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      {steps.includes("check-in") ? (
        <Btn variant="primary" className={size} disabled={busy !== null} onClick={() => go("check-in")}>
          {busy === "check-in" ? m.checkingIn : m.checkIn}
        </Btn>
      ) : null}
      {steps.includes("start") ? (
        <Btn variant="primary" className={size} disabled={busy !== null} onClick={() => go("start")}>
          {busy === "start" ? m.starting : m.start}
        </Btn>
      ) : null}
      {steps.includes("complete") ? (
        <Btn variant="primary" className={size} disabled={busy !== null} onClick={() => go("complete")}>
          {busy === "complete" ? m.completing : m.complete}
        </Btn>
      ) : null}
      {steps.includes("no-show") ? (
        <ConfirmButton variant="quiet" confirmLabel={m.confirmNoShow} disabled={busy !== null} onConfirm={() => go("no-show")}>
          {m.noShow}
        </ConfirmButton>
      ) : null}
    </div>
  );
}

export function ProblemNote({ problem }: { problem: ActionProblem }) {
  const { a } = useAdminT();
  return (
    <div role="alert" className="petal-sm border border-magenta/40 bg-magenta/10 px-3.5 py-2.5 text-small">
      <span>{problem.message}</span>
      {problem.complianceLink ? (
        <>
          {" "}
          <Link href="/admin/compliance" className="text-magenta underline-offset-4 hover:underline">
            {a.studio.actions.openCompliance}
          </Link>
        </>
      ) : null}
    </div>
  );
}
