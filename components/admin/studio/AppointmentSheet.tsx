"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge, ConfirmButton, Field, InlineError, Select, Sheet, Skeleton, Textarea, useResource } from "@/components/admin/kit";
import { PaymentsPanel } from "@/components/admin/RecordPayment";
import { api, ApiError } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { AppointmentActions, NEXT_STEPS, ProblemNote, useTransition, type ActionProblem } from "./AppointmentActions";
import { STATUS_TONE, type ComplianceGate, type StaffAppointment } from "./types";

const CANCEL_REASONS = ["CLIENT_CANCELLED", "STUDIO_CANCELLED"] as const;
const DEFAULT_REASON = "CLIENT_CANCELLED";

export function AppointmentSheet({
  row,
  customerName,
  customerPhone,
  serviceName,
  specialist,
  onClose,
  onChanged,
}: {
  row: StaffAppointment | null;
  customerName: string;
  customerPhone: string | null;
  serviceName: string;
  specialist: string;
  onClose: () => void;
  onChanged: (updated: StaffAppointment | null) => void;
}) {
  const { a, t, fmt } = useAdminT();
  const m = a.studio.sheet;
  const id = row?.id ?? null;
  const detail = useResource(
    async () => {
      if (!id) return null;
      const [appt, gate] = await Promise.all([
        api<StaffAppointment>(`/scheduling/appointments/${id}`, { auth: true, cache: "no-store" }),
        api<ComplianceGate>(`/compliance/gates/${id}`, { auth: true, cache: "no-store" }).catch((e) => {
          // Treatments without consent rules have no gate row.
          if (e instanceof ApiError && e.status === 404) return null;
          throw e;
        }),
      ]);
      return { appt, gate };
    },
    [id],
  );
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const [reason, setReason] = useState(DEFAULT_REASON);
  const [note, setNote] = useState("");
  const transition = useTransition();

  useEffect(() => {
    setProblem(null);
    setNote("");
    setReason(DEFAULT_REASON);
  }, [id]);

  const appt = detail.data?.appt ?? null;
  const gate = detail.data?.gate ?? null;
  const merged = appt && row ? { ...row, ...appt } : null;

  const handleDone = (updated: StaffAppointment) => {
    detail.setData((d) => (d ? { ...d, appt: { ...d.appt, ...updated } } : d));
    onChanged(updated);
  };
  const handleProblem = (p: ActionProblem | null, stale: boolean) => {
    setProblem(p);
    if (stale) {
      void detail.reload();
      onChanged(null);
    }
  };

  const canCancel = merged ? NEXT_STEPS[merged.status].includes("cancel") : false;

  return (
    <Sheet
      open={Boolean(row)}
      onClose={onClose}
      title={customerName}
      description={row ? m.description({ service: serviceName, when: fmt.longDate(row.service_start_utc) }) : undefined}
      footer={merged && NEXT_STEPS[merged.status].some((s) => s !== "cancel") ? <AppointmentActions appt={merged} onDone={handleDone} onProblem={handleProblem} /> : undefined}
    >
      {detail.loading && !detail.data ? <Skeleton rows={5} /> : null}
      {detail.error ? <InlineError error={detail.error} onRetry={detail.reload} /> : null}
      {merged ? (
        <>
          {problem ? <ProblemNote problem={problem} /> : null}
          <dl className="grid grid-cols-[minmax(0,9rem)_1fr] gap-x-4 gap-y-3 text-small">
            <dt className="text-ash">{m.status}</dt>
            <dd>
              <Badge tone={STATUS_TONE[merged.status]}>{a.studio.status[merged.status] ?? merged.status}</Badge>
            </dd>
            <dt className="text-ash">{m.time}</dt>
            <dd className="tabular-nums">
              {m.timeRange({ start: fmt.time(merged.service_start_utc), end: fmt.time(merged.service_end_utc) })}
            </dd>
            <dt className="text-ash">{m.customer}</dt>
            <dd>
              {customerName}
              {customerPhone ? (
                <a href={`tel:${customerPhone}`} className="block text-ash tabular-nums hover:text-pearl">
                  {customerPhone}
                </a>
              ) : null}
            </dd>
            <dt className="text-ash">{m.treatment}</dt>
            <dd>{serviceName}</dd>
            <dt className="text-ash">{m.specialist}</dt>
            <dd>{specialist}</dd>
            <dt className="text-ash">{m.reference}</dt>
            <dd className="break-all tabular-nums">{merged.booking_reference}</dd>
            <dt className="text-ash">{m.howBooked}</dt>
            <dd>{m.source[merged.booking_source] ?? m.sourceFallback}</dd>
          </dl>

          <section className="petal-sm border border-glass bg-charcoal-2/60 p-4">
            <h3 className="mb-3 text-small text-ash">{m.price}</h3>
            <dl className="space-y-1.5 text-small tabular-nums">
              <div className="flex justify-between gap-4">
                <dt>{m.treatment}</dt>
                <dd>{fcfa(merged.subtotal_minor)}</dd>
              </div>
              {merged.addons_total_minor ? (
                <div className="flex justify-between gap-4">
                  <dt>{m.addons({ n: merged.addons.length })}</dt>
                  <dd>{fcfa(merged.addons_total_minor)}</dd>
                </div>
              ) : null}
              {merged.subtotal_minor + (merged.addons_total_minor ?? 0) - merged.total_price_minor > 0 ? (
                <div className="flex justify-between gap-4 text-rose">
                  <dt>{m.discount}</dt>
                  <dd>−{fcfa(merged.subtotal_minor + (merged.addons_total_minor ?? 0) - merged.total_price_minor)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-t border-glass pt-1.5 font-medium">
                <dt>{t.common.total}</dt>
                <dd>{fcfa(merged.total_price_minor)}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h3 className="mb-2 text-small text-ash">{m.payments}</h3>
            <PaymentsPanel customerId={merged.customer_id} appointmentId={merged.id} />
          </section>

          <section className="petal-sm border border-glass bg-charcoal-2/60 p-4">
            <h3 className="mb-2 text-small text-ash">{m.consentTitle}</h3>
            {!merged.requires_compliance ? (
              <p className="text-small">{m.noConsentRequired}</p>
            ) : (
              <>
                <p className={merged.compliance_cleared ? "text-small text-rose" : "text-small text-pearl"}>
                  {gate ? a.studio.gate[gate.gate_status] : merged.compliance_cleared ? a.studio.consentSigned : a.studio.consentNeeded}
                </p>
                {gate ? (
                  <ul className="mt-2 space-y-1 text-micro text-ash">
                    <li>{gate.waiver_submission_id ? m.formReceived : m.noFormYet}</li>
                    {gate.requires_id_verification || gate.id_verification_id ? (
                      <li>{gate.id_verification_id ? m.idOnFile : m.idNeeded}</li>
                    ) : null}
                    {gate.minimum_age_required ? <li>{m.minimumAge({ age: gate.minimum_age_required })}</li> : null}
                  </ul>
                ) : null}
                {!merged.compliance_cleared ? (
                  <Link href="/admin/compliance" className="mt-3 inline-block text-small text-magenta underline-offset-4 hover:underline">
                    {m.reviewLink}
                  </Link>
                ) : null}
              </>
            )}
          </section>

          {canCancel ? (
            <div className="petal-sm space-y-4 border border-glass p-4">
              <h3 className="text-small text-ash">{m.cancelTitle}</h3>
              <Field label={m.reason}>
                <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                  {CANCEL_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {m.reasons[r]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={m.note} hint={m.noteHint}>
                <Textarea rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <ConfirmButton
                confirmLabel={m.confirmCancel}
                onConfirm={async () => {
                  const res = await transition(merged, "cancel", { reason: note.trim() ? `${reason}: ${note.trim()}` : reason });
                  if ("ok" in res) handleDone(res.ok);
                  else handleProblem(res.problem, res.stale);
                }}
              >
                {m.cancel}
              </ConfirmButton>
            </div>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}
