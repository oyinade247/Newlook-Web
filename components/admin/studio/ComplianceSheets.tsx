"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";

import { Badge, Btn, ConfirmButton, Field, Sheet, Textarea, useAction, useToast, type Tone } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { fcfa, type Formatters } from "@/lib/format";
import type { AdminMessages } from "@/lib/i18n/admin";
import { useAdminT } from "@/lib/i18n/admin/client";

import { IdDocument } from "./IdDocument";
import type { IdVerification, WaiverSubmission, WaiverTemplateFull } from "./types";
import { classifyAnswers } from "./waiver";

export type Person = { name: string; phone?: string | null };
export type ApptInfo = { treatment: string; start: string };

/** "7 Jun 1995 (age 31)" / "7 juin 1995 (31 ans)". */
export function dobLabel(iso: string, fmt: Formatters, a: AdminMessages): string {
  const d = new Date(`${iso}T12:00:00Z`);
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age--;
  const pretty = fmt.date(iso, { day: "numeric", month: "short", year: "numeric" }, "UTC");
  return a.studio.dob({ date: pretty, age });
}

/** Badge tones; the labels are `a.studio.idOutcome` / `a.studio.waiverOutcome`. */
export const ID_TONE: Record<string, Tone> = {
  PENDING_REVIEW: "attention",
  VERIFIED: "positive",
  REJECTED: "negative",
  EXPIRED_RETENTION: "neutral",
};

export const WAIVER_TONE: Record<string, Tone> = {
  AUTO_APPROVED: "positive",
  FLAGGED_FOR_PRACTITIONER: "attention",
  PRACTITIONER_APPROVED: "positive",
  CONTRAINDICATED_REJECTED: "negative",
};

/* ------------------------------------------------------------------------------- photo ID */

export function IdSheet({
  item,
  person,
  readOnly,
  onClose,
  onDone,
}: {
  item: IdVerification | null;
  person: Person | null;
  readOnly: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const act = useAction();
  const { a, t, fmt } = useAdminT();
  const m = a.studio.id;
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setNotes(""), [item?.id]);

  const decide = async (status: "VERIFIED" | "REJECTED") => {
    if (!item) return;
    setBusy(true);
    const res = await act(
      () => api(`/compliance/id-verifications/${item.id}/verify`, { method: "PATCH", auth: true, body: { status, review_notes: notes.trim() || null } }),
      status === "VERIFIED" ? m.verified : m.rejected,
    );
    setBusy(false);
    if (res !== null) onDone();
  };

  return (
    <Sheet
      open={Boolean(item)}
      onClose={onClose}
      title={person?.name ?? m.title}
      description={item ? m.description({ doc: a.studio.document[item.document_type] ?? item.document_type, when: fmt.longDate(item.created_at_utc) }) : undefined}
      footer={
        item && !readOnly ? (
          <>
            <ConfirmButton confirmLabel={m.confirmReject} disabled={busy} onConfirm={() => decide("REJECTED")}>
              {m.reject}
            </ConfirmButton>
            <Btn variant="primary" disabled={busy} onClick={() => decide("VERIFIED")}>
              {busy ? t.common.saving : m.verify}
            </Btn>
          </>
        ) : undefined
      }
    >
      {item ? (
        <>
          <IdDocument verificationId={item.id} />
          <dl className="grid grid-cols-[minmax(0,9rem)_1fr] gap-x-4 gap-y-3 text-small">
            <dt className="text-ash">{m.status}</dt>
            <dd>
              <Badge tone={ID_TONE[item.status]}>{a.studio.idOutcome[item.status] ?? item.status}</Badge>
            </dd>
            <dt className="text-ash">{m.customer}</dt>
            <dd>
              {person?.name ?? m.customer}
              {person?.phone ? <span className="block text-ash tabular-nums">{person.phone}</span> : null}
            </dd>
            <dt className="text-ash">{m.whose}</dt>
            <dd>{a.studio.subject[item.subject_role] ?? item.subject_role}</dd>
            <dt className="text-ash">{m.document}</dt>
            <dd>{a.studio.document[item.document_type] ?? item.document_type}</dd>
            <dt className="text-ash">{m.dob}</dt>
            <dd className="tabular-nums">{dobLabel(item.extracted_dob, fmt, a)}</dd>
            {item.document_expires_on ? (
              <>
                <dt className="text-ash">{m.expires}</dt>
                <dd className="tabular-nums">{item.document_expires_on}</dd>
              </>
            ) : null}
            {item.verified_at_utc ? (
              <>
                <dt className="text-ash">{m.checked}</dt>
                <dd>{fmt.longDate(item.verified_at_utc)}</dd>
              </>
            ) : null}
          </dl>
          {!readOnly ? (
            <>
              <p className="text-small text-ash">{m.instructions}</p>
              <Field label={m.notes} hint={m.notesHint}>
                <Textarea rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}

/* ------------------------------------------------------------------------------- consent form */

export function AnswerList({ sub, template }: { sub: WaiverSubmission; template: WaiverTemplateFull | null }) {
  const { a, t } = useAdminT();
  const w = a.studio.answers;
  const rows = classifyAnswers(sub, template, { yes: t.common.yes, no: t.common.no, noAnswer: w.noAnswer, none: w.none });
  if (!rows.length) return <p className="text-small text-ash">{w.empty}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.key}
          className={clsx(
            "petal-sm flex items-start justify-between gap-4 border px-3.5 py-2.5 text-small",
            r.level === "disqualifying" && "border-magenta/70 bg-magenta/12",
            r.level === "flagged" && "border-rose/50 bg-rose/8",
            r.level === "clear" && "border-glass",
          )}
        >
          <span>
            {r.label}
            {r.level === "disqualifying" ? <span className="mt-0.5 block text-micro text-magenta">{w.rulesOut}</span> : null}
            {r.level === "flagged" ? <span className="mt-0.5 block text-micro text-rose">{w.needsJudgement}</span> : null}
          </span>
          <span className={clsx("shrink-0 font-medium", r.level === "disqualifying" ? "text-magenta" : r.level === "flagged" ? "text-rose" : "text-ash")}>{r.answer}</span>
        </li>
      ))}
    </ul>
  );
}

export function WaiverSheet({
  sub,
  template,
  person,
  appt,
  readOnly,
  onClose,
  onDone,
}: {
  sub: WaiverSubmission | null;
  template: WaiverTemplateFull | null;
  person: Person | null;
  appt: ApptInfo | null;
  readOnly: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const act = useAction();
  const toast = useToast();
  const { a, t, fmt } = useAdminT();
  const m = a.studio.waiver;
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setNotes(""), [sub?.id]);

  const decide = async (review_status: "PRACTITIONER_APPROVED" | "CONTRAINDICATED_REJECTED") => {
    if (!sub) return;
    setBusy(true);
    const res = await act(
      () =>
        api<{ wallet_credited_minor?: number }>(`/compliance/waivers/submissions/${sub.id}/review`, {
          method: "PATCH",
          auth: true,
          body: { review_status, review_notes: notes.trim() || null },
        }),
    );
    setBusy(false);
    if (res === null) return;
    onDone();
    return res;
  };
  const approve = async () => {
    const res = await decide("PRACTITIONER_APPROVED");
    if (res) toast(m.approved);
  };
  const reject = async () => {
    const res = await decide("CONTRAINDICATED_REJECTED");
    if (res) toast(res.wallet_credited_minor ? m.rejectedCredit({ amount: fcfa(res.wallet_credited_minor) }) : m.rejected);
  };

  return (
    <Sheet
      open={Boolean(sub)}
      onClose={onClose}
      title={person?.name ?? sub?.signer_full_name ?? m.title}
      description={sub ? m.description({ form: template?.title ?? m.title, when: fmt.longDate(sub.signed_at_utc) }) : undefined}
      footer={
        sub && !readOnly ? (
          <>
            <ConfirmButton confirmLabel={m.confirmReject} disabled={busy} onConfirm={reject}>
              {m.reject}
            </ConfirmButton>
            <Btn variant="primary" disabled={busy} onClick={approve}>
              {busy ? t.common.saving : m.approve}
            </Btn>
          </>
        ) : undefined
      }
    >
      {sub ? (
        <>
          <dl className="grid grid-cols-[minmax(0,9rem)_1fr] gap-x-4 gap-y-3 text-small">
            <dt className="text-ash">{m.status}</dt>
            <dd>
              <Badge tone={WAIVER_TONE[sub.review_status]}>{a.studio.waiverOutcome[sub.review_status] ?? sub.review_status}</Badge>
            </dd>
            <dt className="text-ash">{m.signedBy}</dt>
            <dd>
              {sub.signer_full_name}
              {sub.is_minor_guardian_consent ? <span className="block text-ash">{m.guardian}{sub.guardian_relationship ? `, ${m.relationship[sub.guardian_relationship] ?? sub.guardian_relationship.toLowerCase()}` : ""}</span> : null}
              {person?.phone ? <span className="block text-ash tabular-nums">{person.phone}</span> : null}
            </dd>
            {appt ? (
              <>
                <dt className="text-ash">{m.appointment}</dt>
                <dd>
                  {appt.treatment}
                  <span className="block text-ash">{fmt.longDate(appt.start)}</span>
                </dd>
              </>
            ) : null}
          </dl>
          <section>
            <h3 className="mb-3 text-small text-ash">{m.healthAnswers}</h3>
            <AnswerList sub={sub} template={template} />
          </section>
          {!readOnly ? (
            <>
              <p className="text-small text-ash">{m.instructions}</p>
              <Field label={m.notes} hint={m.notesHint}>
                <Textarea rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}

