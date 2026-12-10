"use client";

import { useEffect, useState } from "react";

import { Badge, Btn, InlineError, Skeleton, errorMessage, useAction } from "@/components/admin/kit";
import { ApiError, api } from "@/lib/api";
import { PaymentsPanel } from "@/components/admin/RecordPayment";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { ENROLLMENT_TONE, openProtectedFile, type AdminCohort, type Certificate, type Enrollment, type Paged } from "./shared";
import { FormGroup } from "./ui";

/** Students of one class (GET /admin/academy/cohorts/{id}/enrollments), with certifying. */
export function StudentsSection({ cohort }: { cohort: AdminCohort }) {
  const { a } = useAdminT();
  const m = a.academy.students;
  const [rows, setRows] = useState<Enrollment[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      const data = await api<Paged<Enrollment>>(`/admin/academy/cohorts/${cohort.id}/enrollments`, { auth: true, cache: "no-store" });
      setRows(data.items);
    } catch (e) {
      setLoadError(errorMessage(e));
    }
  };

  useEffect(() => {
    setRows(null);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cohort.id]);

  return (
    <FormGroup title={m.title} description={m.description}>
      {loadError ? (
        <InlineError error={loadError} onRetry={() => void load()} />
      ) : !rows ? (
        <Skeleton rows={2} />
      ) : rows.length ? (
        <ul className="divide-y divide-glass">
          {rows.map((e) => (
            <li key={e.id} className="py-3">
              <StudentRow enrollment={e} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-ash">{m.empty}</p>
      )}
    </FormGroup>
  );
}

function StudentRow({ enrollment: e }: { enrollment: Enrollment }) {
  const { a } = useAdminT();
  const m = a.academy.students;
  const status = { label: a.academy.enrollmentStatus[e.status] ?? e.status, tone: ENROLLMENT_TONE[e.status] ?? ("neutral" as const) };
  const name = e.student_full_name ?? e.student_name ?? e.student_email ?? m.enrolment({ number: e.enrollment_number });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-medium">{name}</p>
          <p className="text-micro text-ash tabular-nums">
            {m.paid({ number: e.enrollment_number, paid: fcfa(e.amount_paid_minor), total: fcfa(e.total_fee_minor) })}
          </p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      {e.balance_remaining_minor > 0 ? (
        <details className="group">
          <summary className="cursor-pointer text-micro text-ash hover:text-pearl">
            {m.balance({ amount: fcfa(e.balance_remaining_minor) })}
          </summary>
          <div className="mt-3">
            <PaymentsPanel customerId={e.student_user_id} enrollmentId={e.id} />
          </div>
        </details>
      ) : null}
      <CertifyActions enrollmentId={e.id} initialCertificateId={e.certificate_id ?? null} certified={e.status === "COMPLETED_CERTIFIED"} />
    </div>
  );
}

/** Certify, then download and resend. Shows the API's refusal (e.g. balance outstanding) next to the button. */
function CertifyActions({ enrollmentId, initialCertificateId, certified }: { enrollmentId: string; initialCertificateId: string | null; certified: boolean }) {
  const [cert, setCert] = useState<Pick<Certificate, "id" | "certificate_number" | "student_full_name" | "email_delivery_status"> | null>(null);
  const [certId, setCertId] = useState(initialCertificateId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"certify" | "download" | "email" | null>(null);
  const act = useAction();
  const { a } = useAdminT();
  const m = a.academy.students;
  const done = certified || Boolean(certId);

  const certify = async () => {
    setBusy("certify");
    setError(null);
    try {
      const c = await api<Certificate>(`/academy/enrollments/${enrollmentId}/certify`, { method: "POST", auth: true });
      setCert(c);
      setCertId(c.id);
    } catch (e) {
      const msg = errorMessage(e).replace(/\s*\([A-Z_]+\)\.?$/, ".");
      setError(e instanceof ApiError && e.code === "ENROLLMENT_BALANCE_UNPAID" ? `${msg} ${m.certifyWhenPaid}` : msg);
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    setBusy("download");
    setError(null);
    try {
      await openProtectedFile(`/academy/enrollments/${enrollmentId}/certificate/download`, "certificate.pdf");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    if (!certId) return;
    setBusy("email");
    await act(() => api(`/academy/certificates/${certId}/resend-email`, { method: "POST", auth: true }), m.emailedAgain);
    setBusy(null);
  };

  return (
    <div className="space-y-2">
      {cert ? (
        <p className="text-small text-rose">
          {m.certified({ name: cert.student_full_name, number: cert.certificate_number, emailed: cert.email_delivery_status === "SENT" })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {done ? null : (
          <Btn variant="primary" onClick={certify} disabled={busy !== null}>
            {busy === "certify" ? m.certifying : m.certify}
          </Btn>
        )}
        {done ? (
          <>
            <Btn onClick={download} disabled={busy !== null}>
              {busy === "download" ? m.preparing : m.download}
            </Btn>
            <Btn onClick={resend} disabled={busy !== null || !certId}>
              {busy === "email" ? m.sending : m.emailAgain}
            </Btn>
          </>
        ) : null}
      </div>
      {error ? <InlineError error={error} /> : null}
    </div>
  );
}
