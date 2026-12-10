"use client";

import { useState } from "react";

import { Badge, Btn, Field, InlineError, Input, MoneyInput, Select, Skeleton, errorMessage, useAction, useResource } from "@/components/admin/kit";
import { useAuth } from "@/components/providers";
import { api, newIdempotencyKey } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import { can } from "@/lib/permissions";

type Invoice = {
  id: string;
  invoice_number: string;
  invoice_kind: string;
  status: string;
  appointment_id: string | null;
  enrollment_id: string | null;
  amount_due_minor: number;
  amount_paid_minor: number;
  due_at_utc: string | null;
  paid_at_utc: string | null;
};

const METHODS = ["CASH", "MOBILE_MONEY", "CARD_TERMINAL", "BANK_TRANSFER"] as const;

/**
 * Bills for one appointment or one class enrolment, with "Record payment" for money the team receives in
 * person (cash, Mobile Money to the studio, card machine, transfer). Online checkouts still waiting for the
 * client are shown but can't be marked paid here: they settle when the client pays the link.
 */
export function PaymentsPanel({ customerId, appointmentId, enrollmentId }: { customerId: string; appointmentId?: string; enrollmentId?: string }) {
  const { user } = useAuth();
  const { a } = useAdminT();
  const allowed = can(user, "CAN_CREATE_CUSTOMER_BOOKING") || can(user, "CAN_CHECK_IN_CUSTOMERS");
  const bills = useResource(async () => {
    const q = new URLSearchParams({ customer_id: customerId, limit: "50" });
    if (appointmentId) q.set("appointment_id", appointmentId);
    const res = await api<{ items: Invoice[] }>(`/billing/invoices?${q}`, { auth: true, cache: "no-store" });
    return res.items.filter((i) => (enrollmentId ? i.enrollment_id === enrollmentId : true) && i.status !== "VOIDED");
  }, [customerId, appointmentId, enrollmentId]);

  if (bills.loading && !bills.data) return <Skeleton rows={2} />;
  if (bills.error) return <InlineError error={bills.error} onRetry={bills.reload} />;
  const items = bills.data ?? [];
  if (!items.length) return <p className="text-small text-ash">{a.frontdesk.recordPayment.noBills}</p>;

  return (
    <ul className="space-y-3">
      {items.map((inv) => (
        <li key={inv.id}>
          <BillRow inv={inv} canRecord={allowed} onRecorded={bills.reload} />
        </li>
      ))}
    </ul>
  );
}

function BillRow({ inv, canRecord, onRecorded }: { inv: Invoice; canRecord: boolean; onRecorded: () => void }) {
  const owed = inv.amount_due_minor - inv.amount_paid_minor;
  const open = inv.status === "ISSUED" || inv.status === "OVERDUE";
  const online = inv.invoice_kind === "UNIFIED_IMMEDIATE";
  const [recording, setRecording] = useState(false);
  const { a, t, fmt } = useAdminT();
  const m = a.frontdesk.recordPayment;
  const [method, setMethod] = useState<(typeof METHODS)[number]>("CASH");
  const [amount, setAmount] = useState(owed);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One key per payment being recorded: a double-click or retry of the same payment counts once.
  const [payKey, setPayKey] = useState(() => newIdempotencyKey("desk"));
  const act = useAction();

  const record = async () => {
    setBusy(true);
    setError(null);
    const ok = await act(
      () =>
        api(`/admin/billing/invoices/${inv.id}/record-payment`, {
          method: "POST",
          auth: true,
          body: { method, amount_minor: amount, note: note.trim() || undefined },
          idempotencyKey: payKey,
        }).catch((e) => {
          setError(errorMessage(e));
          throw e;
        }),
      amount >= owed ? m.recordedFull : m.recordedPart({ amount: fcfa(amount) }),
    );
    setBusy(false);
    if (ok !== null) {
      setRecording(false);
      setPayKey(newIdempotencyKey("desk"));
      onRecorded();
    }
  };

  return (
    <div className="petal-sm border border-glass bg-charcoal-2/60 p-4 text-small">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">{m.kind[inv.invoice_kind] ?? m.bill}</p>
        <Badge tone={inv.status === "PAID" ? "positive" : inv.status === "OVERDUE" ? "negative" : "attention"}>
          {inv.status === "PAID" ? m.paid : inv.status === "OVERDUE" ? m.overdue : online ? m.waitingOnline : m.toPay}
        </Badge>
      </div>
      <p className="mt-1 text-micro text-ash tabular-nums">
        {m.progress({ number: inv.invoice_number, paid: fcfa(inv.amount_paid_minor), due: fcfa(inv.amount_due_minor) })}
        {inv.paid_at_utc
          ? m.paidOn({ date: fmt.longDate(inv.paid_at_utc) })
          : inv.due_at_utc && open
            ? m.dueOn({ date: fmt.longDate(inv.due_at_utc) })
            : ""}
      </p>
      {open && online ? (
        <p className="mt-2 text-micro text-ash">{m.onlineNote}</p>
      ) : null}
      {open && !online && canRecord ? (
        recording ? (
          <div className="mt-4 space-y-3">
            <Field label={m.how}>
              <Select value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
                {METHODS.map((v) => (
                  <option key={v} value={v}>
                    {m.methods[v]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={m.amount}
              hint={m.amountHint({ owed: fcfa(owed) })}
              error={amount > owed ? m.tooMuch({ owed: fcfa(owed) }) : null}
            >
              <MoneyInput valueMinor={amount} onChange={setAmount} />
            </Field>
            <Field label={m.note} hint={m.noteHint}>
              <Input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
            </Field>
            {error ? <InlineError error={error} /> : null}
            <div className="flex gap-2">
              <Btn variant="quiet" onClick={() => setRecording(false)} disabled={busy}>
                {t.common.cancel}
              </Btn>
              <Btn variant="primary" onClick={record} disabled={busy || amount <= 0 || amount > owed}>
                {busy ? m.recording : m.record({ amount: fcfa(amount) })}
              </Btn>
            </div>
          </div>
        ) : (
          <Btn className="mt-3" onClick={() => { setAmount(owed); setRecording(true); }}>
            {m.recordPayment}
          </Btn>
        )
      ) : null}
    </div>
  );
}
