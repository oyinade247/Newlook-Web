"use client";

import { useCallback, useEffect, useState } from "react";

import { Badge, Btn, InlineError, Sheet, Skeleton, errorMessage, useToast } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { isConflict, shortDate, statusTone, type RetailOrder } from "./shared";

/** `copy` names the label/done/hint entry in a.orders.sheet.actions. */
type Action = { path: "ready" | "ship" | "fulfill"; copy: "ready" | "ship" | "handOver" | "delivered" };

/** The one next step this order can take, or null. Mirrors the backend state machine. */
export function nextAction(o: RetailOrder): Action | null {
  if (o.status === "PAID_PROCESSING" && o.fulfillment_mode === "STANDARD_STORE_PICKUP") return { path: "ready", copy: "ready" };
  if (o.status === "PAID_PROCESSING" && o.fulfillment_mode === "DELIVERY") return { path: "ship", copy: "ship" };
  if (o.status === "READY_FOR_PICKUP" || o.status === "AWAITING_APPOINTMENT_PICKUP") return { path: "fulfill", copy: "handOver" };
  if (o.status === "SHIPPED") return { path: "fulfill", copy: "delivered" };
  return null;
}

export function OrderSheet({ order, onClose, onChanged }: { order: RetailOrder | null; onClose: () => void; onChanged: () => void }) {
  const { a, t, fmt, locale } = useAdminT();
  const m = a.orders;
  const s = m.sheet;
  const toast = useToast();
  const [current, setCurrent] = useState<RetailOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!order) return;
    setError(null);
    try {
      const fresh = await api<RetailOrder>(`/commerce/orders/${order.id}`, { auth: true, cache: "no-store" });
      setCurrent({ ...fresh, customer_full_name: order.customer_full_name, customer_phone_e164: order.customer_phone_e164 });
    } catch (e) {
      setError(s.loadError({ error: errorMessage(e) }));
    }
  }, [order, s]);

  useEffect(() => {
    setCurrent(order);
    if (order) void load();
  }, [order, load]);

  const o = current;
  const action = o ? nextAction(o) : null;
  const actionCopy = action ? s.actions[action.copy] : null;

  const run = async () => {
    if (!o || !action) return;
    setBusy(true);
    try {
      const updated = await api<RetailOrder>(`/admin/commerce/orders/${o.id}/${action.path}`, { method: "POST", auth: true, body: { expected_version: o.version } });
      setCurrent({ ...updated, customer_full_name: o.customer_full_name, customer_phone_e164: o.customer_phone_e164 });
      toast(s.actions[action.copy].done);
      onChanged();
    } catch (e) {
      if (isConflict(e)) {
        toast(m.conflict, "error");
        await load();
        onChanged();
      } else toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={Boolean(order)}
      onClose={onClose}
      title={o ? s.title({ number: o.order_number }) : s.titleFallback}
      description={o ? s.placed({ date: shortDate(o.created_at_utc, locale) }) : undefined}
      footer={
        action ? (
          <Btn variant="primary" onClick={run} disabled={busy}>
            {busy ? t.common.working : actionCopy?.label}
          </Btn>
        ) : (
          <Btn onClick={onClose}>{t.common.close}</Btn>
        )
      }
    >
      {error ? <InlineError error={error} onRetry={load} /> : null}
      {!o ? (
        <Skeleton rows={4} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(o.status)}>{m.status[o.status] ?? o.status}</Badge>
            <Badge>{m.mode[o.fulfillment_mode] ?? o.fulfillment_mode}</Badge>
          </div>
          {actionCopy ? <p className="text-small text-ash">{actionCopy.hint}</p> : null}
          {o.status === "PICKUP_UNLINKED_ACTION_REQUIRED" ? (
            <p className="text-small text-ash">{s.pickupUnlinked}</p>
          ) : null}

          <section>
            <h3 className="mb-2 text-small text-ash">{s.items}</h3>
            <ul className="divide-y divide-glass border-y border-glass">
              {o.items.map((it) => (
                <li key={it.variant_id} className="flex items-baseline justify-between gap-4 py-3 text-small">
                  <span>
                    <span className="tabular-nums">{it.quantity} x</span> {it.name}
                    <span className="block text-micro text-ash">
                      {s.each({ sku: it.sku, price: fcfa(it.unit_price_minor) })}
                    </span>
                  </span>
                  <span className="tabular-nums">{fcfa(it.line_total_minor)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 text-small">
              {o.shipping_fee_minor ? (
                <div className="flex justify-between text-ash">
                  <dt>{s.delivery}</dt>
                  <dd className="tabular-nums">{fcfa(o.shipping_fee_minor)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between font-medium">
                <dt>{s.totalPaid}</dt>
                <dd className="tabular-nums">{fcfa(o.total_minor)}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h3 className="mb-2 text-small text-ash">{s.customer}</h3>
            <p className="text-small">{o.customer_full_name ?? s.nameNotOnFile}</p>
            {o.customer_phone_e164 ? (
              <a className="text-small text-magenta hover:text-rose" href={`tel:${o.customer_phone_e164}`}>
                {o.customer_phone_e164}
              </a>
            ) : null}
          </section>

          <section>
            <h3 className="mb-2 text-small text-ash">{o.fulfillment_mode === "DELIVERY" ? s.deliveryAddress : s.pickup}</h3>
            {o.fulfillment_mode === "DELIVERY" ? (
              o.shipping_address && Object.keys(o.shipping_address).length ? (
                <dl className="space-y-1 text-small">
                  {Object.entries(o.shipping_address)
                    .filter(([, v]) => v !== null && v !== "")
                    .map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4">
                        <dt className="text-ash">{s.address[k] ?? k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}</dt>
                        <dd className="text-right">{String(v)}</dd>
                      </div>
                    ))}
                </dl>
              ) : (
                <p className="text-small text-ash">{s.noAddress}</p>
              )
            ) : o.fulfillment_mode === "APPOINTMENT_PICKUP" ? (
              <p className="text-small">{o.scheduled_pickup_utc ? s.collectingAt({ date: fmt.longDate(o.scheduled_pickup_utc) }) : s.collectingNext}</p>
            ) : (
              <p className="text-small">{s.atReception}</p>
            )}
            {o.pickup_deadline_utc ? <p className="mt-1 text-micro text-ash">{s.holdUntil({ date: fmt.longDate(o.pickup_deadline_utc) })}</p> : null}
          </section>
        </>
      )}
    </Sheet>
  );
}
