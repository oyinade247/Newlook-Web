"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Badge, Btn, EmptyState, InlineError, Panel, Skeleton, Textarea, useAction, useResource, type Tone } from "@/components/admin/kit";
import { ApiError, api } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { NOTES_MAX, paymentMethod, paymentStatus, paymentTone, studioDate, type ClientProfile as Profile } from "./shared";

const bookingTone = (s: string): Tone => (s === "CONFIRMED" || s === "CHECKED_IN" || s === "IN_PROGRESS" ? "attention" : s === "COMPLETED" ? "positive" : s === "CANCELLED" || s === "NO_SHOW" ? "negative" : "neutral");

/** One client: contact, totals, private team notes, then their bookings, orders, classes, payments and ID. */
export function ClientProfile({ id }: { id: string }) {
  const { a } = useAdminT();
  const m = a.clients.profile;
  const client = useResource(async () => {
    try {
      return await api<Profile>(`/admin/clients/${id}`, { auth: true, cache: "no-store" });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  }, [id]);

  const back = (
    <Link href="/admin/clients" className="mb-4 inline-flex min-h-11 items-center text-small text-ash hover:text-pearl">
      ← {m.back}
    </Link>
  );

  if (client.loading && !client.data) {
    return (
      <>
        {back}
        <Skeleton rows={6} />
      </>
    );
  }
  if (!client.data) {
    return (
      <>
        {back}
        {client.error ? <InlineError error={m.loadError({ error: client.error })} onRetry={client.reload} /> : <EmptyState title={m.notFound} />}
      </>
    );
  }
  return (
    <>
      {back}
      <Details c={client.data} onNotesSaved={(notes, at) => client.setData((d) => (d ? { ...d, notes, notes_updated_at_utc: at } : d))} />
    </>
  );
}

type OrderDetail = {
  fulfillment_mode: string;
  shipping_fee_minor: number;
  items: { variant_id: string; name: string; quantity: number; unit_price_minor: number }[];
};

/** What was in one shop order (front desk can see it here without the stock-room Orders page). */
function OrderLines({ id }: { id: string }) {
  const { a } = useAdminT();
  const order = useResource(() => api<OrderDetail>(`/commerce/orders/${id}`, { auth: true, cache: "no-store" }), [id]);
  if (order.loading && !order.data) return <Skeleton rows={2} />;
  if (!order.data) return order.error ? <InlineError error={String(order.error)} onRetry={order.reload} /> : null;
  const o = order.data;
  return (
    <div className="petal-sm mt-3 border border-glass bg-charcoal-2 px-4 py-3 text-small">
      <p className="text-micro text-ash">{a.orders.mode[o.fulfillment_mode as keyof typeof a.orders.mode] ?? o.fulfillment_mode}</p>
      <ul className="mt-2 space-y-1">
        {o.items.map((it) => (
          <li key={it.variant_id} className="flex justify-between gap-3">
            <span className="min-w-0 break-words text-pearl">{it.quantity} × {it.name}</span>
            <span className="shrink-0 tabular-nums text-ash">{fcfa(it.unit_price_minor * it.quantity)}</span>
          </li>
        ))}
        {o.shipping_fee_minor ? (
          <li className="flex justify-between gap-3 text-ash">
            <span>{a.orders.mode.DELIVERY ?? "Delivery"}</span>
            <span className="tabular-nums">{fcfa(o.shipping_fee_minor)}</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function Details({ c, onNotesSaved }: { c: Profile; onNotesSaved: (notes: string, at: string | null) => void }) {
  const { a, fmt } = useAdminT();
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const m = a.clients.profile;
  const pay = a.payments;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-display-s break-words">{c.full_name}</h1>
          <Link
            href={`/admin/book?client=${c.id}`}
            className="petal-sm inline-flex min-h-11 items-center justify-center bg-gradient-to-br from-magenta to-magenta-deep px-4 text-small font-medium text-pearl shadow-[0_8px_24px_-12px_rgb(255_30_138/0.8)] hover:shadow-[0_10px_30px_-10px_rgb(255_30_138/0.95)]"
          >
            {m.bookForClient}
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.enrolments.length ? <Badge tone="positive">{a.clients.student}</Badge> : null}
          {c.id_documents[0] ? (
            <Badge tone={c.id_documents[0].status === "PENDING_REVIEW" ? "attention" : "neutral"}>{a.clients.idStatus[c.id_documents[0].status] ?? c.id_documents[0].status}</Badge>
          ) : null}
        </div>
      </header>

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={m.spent} value={fcfa(c.spent_minor)} />
        <Stat label={m.credit} value={fcfa(c.store_credit_minor)} />
        <Stat label={m.bookingsCount} value={fmt.num(c.bookings.length)} />
        <Stat label={m.joined} value={fmt.dateLong(c.joined_at_utc)} />
      </dl>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Panel>
          <dl className="space-y-4 text-small">
            <Row label={m.phone}>{c.phone_e164 ? <a href={`tel:${c.phone_e164}`} className="text-pearl hover:text-rose">{c.phone_e164}</a> : "–"}</Row>
            <Row label={m.email}>{c.email ? <a href={`mailto:${c.email}`} className="break-all text-pearl hover:text-rose">{c.email}</a> : "–"}</Row>
            <Row label={m.birthday}>{c.date_of_birth ? fmt.dateLong(c.date_of_birth) : "–"}</Row>
          </dl>
        </Panel>
        <Notes client={c} onSaved={onNotesSaved} />
      </div>

      <Panel title={m.bookings.title}>
        {c.bookings.length ? (
          <ul className="divide-y divide-glass">
            {c.bookings.map((b) => (
              <li key={b.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-pearl">{b.name}</p>
                  <p className="text-micro text-ash">
                    {fmt.weekdayDateTime(b.start_utc)} · <span className="tabular-nums">{b.reference}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  <span className="tabular-nums">{fcfa(b.total_minor)}</span>
                  <Badge tone={bookingTone(b.status)}>{(a.studio.status as Record<string, string>)[b.status] ?? b.status}</Badge>
                  <Link href={`/admin/today?date=${studioDate(b.start_utc)}`} className="inline-flex min-h-11 items-center text-small text-magenta hover:text-rose sm:min-h-0">
                    {m.bookings.openDay}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{m.bookings.empty}</Empty>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={m.orders.title}>
          {c.orders.length ? (
            <ul className="divide-y divide-glass">
              {c.orders.map((o) => (
                <li key={o.id} className="py-3">
                  <button
                    type="button"
                    aria-expanded={openOrder === o.id}
                    onClick={() => setOpenOrder((cur) => (cur === o.id ? null : o.id))}
                    className="flex w-full items-center justify-between gap-4 text-left hover:text-rose"
                  >
                    <div className="min-w-0">
                      <p className="break-all text-pearl tabular-nums">{m.orders.number({ number: o.number })}</p>
                      <p className="text-micro text-ash">{fmt.dateShort(o.created_at_utc)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tabular-nums">{fcfa(o.total_minor)}</span>
                      <Badge>{a.orders.status[o.status] ?? o.status}</Badge>
                    </div>
                  </button>
                  {openOrder === o.id ? <OrderLines id={o.id} /> : null}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{m.orders.empty}</Empty>
          )}
        </Panel>

        <Panel title={m.enrolments.title}>
          {c.enrolments.length ? (
            <ul className="divide-y divide-glass">
              {c.enrolments.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-pearl">{e.program}</p>
                    <p className="text-micro text-ash">{e.balance_minor > 0 ? m.enrolments.balance({ amount: fcfa(e.balance_minor) }) : m.enrolments.paid}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="tabular-nums">{fcfa(e.total_minor)}</span>
                    <Badge tone={e.balance_minor > 0 ? "attention" : "positive"}>{a.academy.enrollmentStatus[e.status] ?? e.status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{m.enrolments.empty}</Empty>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel title={m.payments.title}>
          {c.payments.length ? (
            <ul className="divide-y divide-glass">
              {c.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-pearl">{paymentMethod(p, pay)}</p>
                    <p className="text-micro text-ash">{fmt.dateTimeShort(p.at_utc)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="tabular-nums">{fcfa(p.amount_minor)}</span>
                    <Badge tone={paymentTone(p.status)}>{paymentStatus(p.status, pay)}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{m.payments.empty}</Empty>
          )}
        </Panel>

        <Panel title={m.ids.title}>
          {c.id_documents.length ? (
            <ul className="divide-y divide-glass">
              {c.id_documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-pearl">{a.studio.document[d.document_type] ?? d.document_type}</p>
                    <p className="text-micro text-ash">{m.ids.uploaded({ when: fmt.dateShort(d.uploaded_at_utc) })}</p>
                  </div>
                  <Badge tone={d.status === "VERIFIED" ? "positive" : d.status === "PENDING_REVIEW" ? "attention" : "neutral"}>{a.studio.idOutcome[d.status] ?? d.status}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{m.ids.empty}</Empty>
          )}
        </Panel>
      </div>
    </div>
  );
}

/** Private team notes. Saved on demand; the client never sees them. */
function Notes({ client, onSaved }: { client: Profile; onSaved: (notes: string, at: string | null) => void }) {
  const { a, t, fmt } = useAdminT();
  const m = a.clients.profile.notes;
  const act = useAction();
  const saved = client.notes ?? "";
  const [text, setText] = useState(saved);
  const [busy, setBusy] = useState(false);
  useEffect(() => setText(client.notes ?? ""), [client.id, client.notes]);

  const tooLong = text.length > NOTES_MAX;
  const dirty = text.trim() !== saved.trim();

  const save = async () => {
    if (tooLong) return;
    setBusy(true);
    const res = await act(
      () => api<{ notes?: string | null; notes_updated_at_utc?: string | null }>(`/admin/clients/${client.id}/notes`, { method: "PUT", auth: true, body: { notes: text } }),
      m.saved,
    );
    setBusy(false);
    if (res !== null) onSaved(res?.notes ?? text.trim(), res?.notes_updated_at_utc ?? new Date().toISOString());
  };

  return (
    <Panel title={m.title} description={m.private}>
      <label className="block">
        <span className="sr-only">{m.label}</span>
        <Textarea rows={6} value={text} maxLength={NOTES_MAX} onChange={(e) => setText(e.target.value)} placeholder={m.placeholder} aria-describedby="client-notes-meta" />
      </label>
      <div id="client-notes-meta" className="mt-2 flex flex-wrap items-center justify-between gap-2 text-micro text-ash">
        <span>
          {dirty ? <span className="text-rose">{m.unsaved}</span> : client.notes_updated_at_utc ? m.updated({ when: fmt.dateTimeShort(client.notes_updated_at_utc) }) : null}
        </span>
        <span className={tooLong ? "text-magenta" : undefined}>{m.counter({ n: text.length, max: NOTES_MAX })}</span>
      </div>
      {tooLong ? <p className="mt-1 text-micro text-magenta">{m.tooLong({ max: NOTES_MAX })}</p> : null}
      <div className="mt-4 flex justify-end">
        <Btn variant="primary" onClick={save} disabled={busy || !dirty || tooLong}>
          {busy ? t.common.saving : m.save}
        </Btn>
      </div>
    </Panel>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="petal-sm min-w-0 border border-glass bg-charcoal p-4">
      <dt className="text-small text-ash">{label}</dt>
      <dd className="mt-1 break-words text-xl font-semibold text-pearl tabular-nums">{value}</dd>
      {hint ? <dd className="mt-1 text-micro text-ash">{hint}</dd> : null}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ash">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="py-4 text-small text-ash">{children}</p>;

