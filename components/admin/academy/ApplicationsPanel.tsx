"use client";

import { useEffect, useRef, useState } from "react";

import { Badge, Btn, EmptyState, Field, Input, InlineError, Sheet, Skeleton, Textarea, useAction, useResource } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import type { AdminProgram, Paged } from "./shared";
import { PillGroup } from "./ui";

export type AdminApplication = {
  id: string;
  status: "PENDING" | "APPROVED" | "DECLINED" | "WITHDRAWN" | string;
  cohort_id: string;
  cohort_code: string | null;
  starts_at_utc: string | null;
  program_id: string | null;
  program_title: string | null;
  student_user_id: string;
  student_full_name: string | null;
  student_email: string | null;
  student_phone_e164: string | null;
  kit_tier_id: string | null;
  payment_plan_mode: "FULL_UPFRONT" | "SPLIT_DEPOSIT" | null;
  message: string | null;
  deposit_override_minor: number | null;
  decision_note: string | null;
  decided_at_utc: string | null;
  created_at_utc: string | null;
};

type Status = "PENDING" | "APPROVED" | "DECLINED" | "WITHDRAWN";
const STATUSES: Status[] = ["PENDING", "APPROVED", "DECLINED", "WITHDRAWN"];
const TONE: Record<string, "attention" | "positive" | "neutral" | "negative"> = { PENDING: "attention", APPROVED: "positive", DECLINED: "negative", WITHDRAWN: "neutral" };

/** The programme's usual deposit for this application's kit, as the API computes it. */
function normalDeposit(app: AdminApplication, programs: AdminProgram[]): number | null {
  const p = programs.find((x) => x.id === app.program_id);
  if (!p) return null;
  const kit = p.kit_tiers?.find((k) => k.id === app.kit_tier_id || k.kit_tier_id === app.kit_tier_id) ?? p.kit_tiers?.[0];
  const total = p.base_tuition_minor + (kit?.kit_price_minor ?? 0);
  return Math.min(total, Math.max(p.min_deposit_minor, Math.ceil((total * p.min_deposit_bps) / 10_000)));
}

/** Applications to programmes that need approval: review, then approve (optionally with a deposit for this student) or decline. */
export function ApplicationsPanel({ programs, onDecided }: { programs: AdminProgram[]; onDecided: () => void }) {
  const { a } = useAdminT();
  const m = a.academy.applications;
  const [status, setStatus] = useState<Status>("PENDING");
  const list = useResource(
    () => api<Paged<AdminApplication>>(`/admin/academy/applications?status=${status}&limit=200`, { auth: true, cache: "no-store" }),
    [status],
  );
  const [deciding, setDeciding] = useState<{ app: AdminApplication; approve: boolean } | null>(null);

  return (
    <div data-applications-panel>
      <div className="mb-5">
        <PillGroup label={m.tab} value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: m.filter[s] ?? s }))} />
      </div>
      {list.error && !list.data ? (
        <InlineError error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Skeleton rows={3} />
      ) : !list.data.items.length ? (
        <EmptyState title={m.emptyTitle} body={status === "PENDING" ? m.emptyPending : m.emptyOther} />
      ) : (
        <ul className="space-y-3">
          {list.data.items.map((app) => (
            <ApplicationRow key={app.id} app={app} onDecide={(approve) => setDeciding({ app, approve })} />
          ))}
        </ul>
      )}
      <DecisionSheet
        decision={deciding}
        programs={programs}
        onClose={() => setDeciding(null)}
        onDone={() => {
          setDeciding(null);
          list.reload();
          onDecided();
        }}
      />
    </div>
  );
}

function ApplicationRow({ app, onDecide }: { app: AdminApplication; onDecide: (approve: boolean) => void }) {
  const { a, fmt } = useAdminT();
  const m = a.academy.applications;
  const wa = app.student_phone_e164?.replace(/\D/g, "");
  return (
    <li data-application={app.id} className="petal-sm border border-glass bg-charcoal-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="font-medium">{app.student_full_name ?? m.studentFallback}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-micro">
            {wa ? (
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-magenta hover:text-rose">
                {m.whatsapp} {app.student_phone_e164}
              </a>
            ) : null}
            {app.student_email ? (
              <a href={`mailto:${app.student_email}`} className="inline-flex min-h-11 items-center break-all text-ash hover:text-pearl">
                {app.student_email}
              </a>
            ) : null}
          </p>
        </div>
        <Badge tone={TONE[app.status] ?? "neutral"}>{m.filter[app.status] ?? app.status}</Badge>
      </div>
      <p className="mt-2 text-small">
        {app.program_title ?? app.cohort_code}
        {app.starts_at_utc ? <span className="text-ash"> · {m.starts({ date: fmt.dateLong(app.starts_at_utc) })}</span> : null}
      </p>
      <p className="mt-0.5 text-micro text-ash">
        {app.created_at_utc ? m.sent({ date: fmt.dateLong(app.created_at_utc) }) : null}
        {app.payment_plan_mode ? ` · ${m.plan[app.payment_plan_mode] ?? app.payment_plan_mode}` : ""}
        {app.deposit_override_minor ? ` · ${m.customDeposit({ amount: fcfa(app.deposit_override_minor) })}` : ""}
        {app.decided_at_utc ? ` · ${m.decided({ date: fmt.dateLong(app.decided_at_utc) })}` : ""}
      </p>
      <p className="mt-3 border-l-2 border-glass-strong pl-3 text-small whitespace-pre-line text-pearl/85">{app.message || <span className="text-ash">{m.noMessage}</span>}</p>
      {app.decision_note ? <p className="mt-2 text-micro text-ash">“{app.decision_note}”</p> : null}
      {app.status === "PENDING" ? (
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Btn variant="danger" className="min-h-11" onClick={() => onDecide(false)}>
            {m.decline}
          </Btn>
          <Btn variant="primary" className="min-h-11" onClick={() => onDecide(true)}>
            {m.approve}
          </Btn>
        </div>
      ) : null}
    </li>
  );
}

function DecisionSheet({
  decision,
  programs,
  onClose,
  onDone,
}: {
  decision: { app: AdminApplication; approve: boolean } | null;
  programs: AdminProgram[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { a, t } = useAdminT();
  const m = a.academy.applications;
  // Keep the last decision so the sheet can animate closed.
  const last = useRef(decision);
  if (decision) last.current = decision;
  const d = last.current;
  const [francs, setFrancs] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = useAction();
  useEffect(() => {
    if (!decision) return;
    setFrancs("");
    setNote("");
    setError(null);
  }, [decision]);
  if (!d) return null;
  const normal = normalDeposit(d.app, programs);
  const overrideMinor = Number(francs.replace(/\D/g, "") || 0) * 100;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const body: Record<string, unknown> = {};
    if (note.trim()) body.note = note.trim();
    if (d.approve && overrideMinor > 0) body.deposit_override_minor = overrideMinor;
    const ok = await act(
      () =>
        api(`/admin/academy/applications/${d.app.id}/${d.approve ? "approve" : "decline"}`, { method: "POST", auth: true, body }).catch((e) => {
          setError((e as Error).message);
          throw e;
        }),
      d.approve ? m.approved : m.declined,
    );
    setBusy(false);
    if (ok !== null) onDone();
  };

  return (
    <Sheet
      open={Boolean(decision)}
      onClose={onClose}
      title={d.approve ? m.approveTitle : m.declineTitle}
      description={m.approveDescription({ name: d.app.student_full_name ?? m.studentFallback, title: d.app.program_title ?? d.app.cohort_code ?? "" })}
      footer={
        <>
          <Btn variant="quiet" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant={d.approve ? "primary" : "danger"} disabled={busy} onClick={submit}>
            {busy ? m.working : d.approve ? m.approveSubmit : m.declineSubmit}
          </Btn>
        </>
      }
    >
      {error ? <InlineError error={error} /> : null}
      {d.approve ? (
        <Field label={m.depositField} hint={normal !== null ? m.depositHint({ normal: fcfa(normal) }) : m.depositHintPlain}>
          <div className="relative">
            <Input
              name="deposit-override"
              inputMode="numeric"
              value={francs}
              onChange={(e) => setFrancs(e.target.value.replace(/[^\d\s]/g, ""))}
              placeholder={normal !== null ? String(Math.round(normal / 100)) : ""}
              className="pr-16 tabular-nums"
            />
            <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-micro text-ash">FCFA</span>
          </div>
        </Field>
      ) : null}
      <Field label={m.note}>
        <Textarea name="decision-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={m.notePlaceholder} />
      </Field>
    </Sheet>
  );
}
