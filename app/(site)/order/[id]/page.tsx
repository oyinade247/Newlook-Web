"use client";

import clsx from "clsx";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

import { PickupDetails } from "@/components/checkout/PickupDetails";
import { LotusMark } from "@/components/LotusMark";
import { Button, ButtonLink } from "@/components/ui";
import { buildWhatsAppMessage, waHref } from "@/components/WhatsAppAssistant";
import { ApiError, getBranding } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import {
  PAID_STATUSES,
  findGuestOrder,
  getGuestCheckout,
  orderNumberFrom,
  type DetailedCheckoutSession,
  type GuestOrderRecord,
} from "@/lib/guestCheckout";

type Load =
  | { state: "loading" }
  | { state: "invalid" }
  | { state: "error"; message: string }
  | { state: "ready"; session: DetailedCheckoutSession };

/** `key` picks the translated label in `t.order.status`. */
type Badge = { key: "paid" | "waiting" | "refund" | "failed" | "expired"; tone: "paid" | "waiting" | "ended" };

function badgeFor(status: string): Badge {
  if (PAID_STATUSES.has(status)) return { key: "paid", tone: "paid" };
  if (status === "AWAITING_PAYMENT") return { key: "waiting", tone: "waiting" };
  if (status === "CONFLICT_REFUND_REQUIRED") return { key: "refund", tone: "ended" };
  if (status === "FAILED") return { key: "failed", tone: "ended" };
  return { key: "expired", tone: "ended" };
}

function useStudioWhatsApp(): string | null {
  const [n, setN] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    getBranding()
      .then((b) => live && setN(b.whatsapp_e164 && /\d{8,}/.test(b.whatsapp_e164.replace(/\D/g, "")) ? b.whatsapp_e164 : null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return n;
}

const PRINT_CSS = `
@media print {
  @page { margin: 14mm; }
  html, body { background: #fff !important; }
  body * { visibility: hidden !important; }
  #order-receipt, #order-receipt * { visibility: visible !important; color: #18161A !important; box-shadow: none !important; text-shadow: none !important; }
  #order-receipt { position: absolute; inset: 0 0 auto 0; width: 100%; max-width: none; margin: 0; padding: 0; background: #fff !important; border: 0 !important; }
  #order-receipt .receipt-card, #order-receipt section { background: #fff !important; border-color: #ddd !important; }
  #order-receipt .no-print { display: none !important; }
  #order-receipt .print-accent { color: #E0007A !important; }
}`;

function OrderPage() {
  const { t, fmt } = useT();
  const o = t.order;
  const { id } = useParams<{ id: string }>();
  const token = useSearchParams().get("token") ?? "";
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [local, setLocal] = useState<GuestOrderRecord | null>(null);
  const whatsapp = useStudioWhatsApp();

  const fetchOrder = useCallback(async (): Promise<Load> => {
    if (!token || token.length < 10) return { state: "invalid" };
    try {
      return { state: "ready", session: await getGuestCheckout(id, token) };
    } catch (e) {
      if (e instanceof ApiError && [403, 404, 422].includes(e.status)) return { state: "invalid" };
      return { state: "error", message: e instanceof ApiError ? e.message : o.loadFailed };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, token]);

  useEffect(() => {
    setLocal(findGuestOrder(id));
    let stop = false;
    let tries = 0;
    const run = async () => {
      const next = await fetchOrder();
      if (stop) return;
      setLoad(next);
      // A payment still being confirmed settles within seconds: keep the page fresh for a couple of minutes.
      if (next.state === "ready" && next.session.status === "AWAITING_PAYMENT" && tries++ < 24) window.setTimeout(run, 5000);
    };
    void run();
    return () => {
      stop = true;
    };
  }, [id, fetchOrder]);

  if (load.state === "loading") {
    return (
      <div className="mx-auto max-w-xl px-5 pt-16 md:pt-24" aria-busy="true">
        <div className="petal h-[28rem] animate-pulse border border-glass bg-charcoal" />
        <p className="sr-only">{o.loading}</p>
      </div>
    );
  }

  if (load.state === "invalid") {
    return (
      <div className="mx-auto max-w-xl px-5 pt-16 text-center md:pt-24">
        <div className="mx-auto grid w-fit place-items-center">
          <LotusMark size={88} />
        </div>
        <h1 className="mt-8 text-display-s">{o.invalid.title}</h1>
        <p className="mt-3 text-ash">
          {o.invalid.body}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/shop">{o.invalid.shop}</ButtonLink>
          {whatsapp ? (
            <a
              href={waHref(whatsapp, buildWhatsAppMessage("order", { kind: "other" }, null))}
              target="_blank"
              rel="noopener noreferrer"
              className="petal-sm glass inline-flex h-11 items-center justify-center px-5 text-small font-medium text-pearl hover:bg-charcoal-2"
            >
              {o.whatsapp}
            </a>
          ) : null}
        </div>
      </div>
    );
  }

  if (load.state === "error") {
    return (
      <div className="mx-auto max-w-xl px-5 pt-16 text-center md:pt-24">
        <h1 className="text-display-s">{o.error.title}</h1>
        <p className="mt-3 text-ash">{load.message}</p>
        <Button className="mt-8" onClick={() => fetchOrder().then(setLoad)}>
          {o.error.retry}
        </Button>
      </div>
    );
  }

  const s = load.session;
  const badge = badgeFor(s.status);
  const paid = badge.tone === "paid";
  const orderNumber = orderNumberFrom(s);
  const invoice = s.invoices?.[0];
  const paidAt = s.settled_at_utc ?? invoice?.paid_at_utc ?? null;
  // The order link returns the order's products; fall back to this device's snapshot for older orders.
  const items =
    s.retail_order?.items.map((i) => ({ name: i.name, variant: "", quantity: i.quantity, unit_minor: i.unit_price_minor })) ??
    local?.items ??
    [];
  const itemsTotal = items.reduce((n, i) => n + i.unit_minor * i.quantity, 0);
  const itemsMatch = items.length > 0 && itemsTotal === s.grand_contract_minor;
  const firstName = local?.full_name.split(" ")[0] ?? null;
  const payUrl = s.paystack?.authorization_url;
  const canResume = s.status === "AWAITING_PAYMENT" && payUrl && !new URL(payUrl).hostname.endsWith(".local");
  const helpText = orderNumber ? o.helpNumber({ number: orderNumber }) : o.help;

  return (
    <div id="order-receipt" className="mx-auto max-w-xl px-4 pt-10 sm:px-5 md:pt-16">
      <style>{PRINT_CSS}</style>

      <article className="receipt-card petal relative overflow-hidden border border-glass bg-charcoal">
        <div aria-hidden className="no-print pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-magenta/20 blur-3xl" />

        <header className="relative px-6 pt-8 pb-6 text-center sm:px-8">
          <div className="mx-auto grid w-fit place-items-center">
            <LotusMark size={56} bloom={paid} />
          </div>
          <p className="mt-3 font-display text-lg tracking-wide">New Look Spa</p>
          <h1 className="mt-6 text-display-s">{paid ? (firstName ? o.thanksName({ name: firstName }) : o.thanks) : o.yourOrder}</h1>
          {orderNumber ? (
            <p className="mt-2 text-small text-ash">
              {o.order} <span className="print-accent font-medium tracking-wide text-rose tabular-nums">{orderNumber}</span>
            </p>
          ) : null}
          <p className="mt-4 flex justify-center">
            <span
              className={clsx(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-micro",
                badge.tone === "paid" && "border-rose/50 bg-rose/10 text-rose",
                badge.tone === "waiting" && "border-magenta/50 bg-magenta/10 text-pearl",
                badge.tone === "ended" && "border-glass-strong text-ash",
              )}
            >
              <span
                aria-hidden
                className={clsx(
                  "size-1.5 rounded-full",
                  badge.tone === "paid" && "bg-rose",
                  badge.tone === "waiting" && "animate-pulse bg-magenta",
                  badge.tone === "ended" && "bg-ash/50",
                )}
              />
              {o.status[badge.key]}
            </span>
          </p>
          {paidAt && paid ? <p className="mt-3 text-micro text-ash">{o.paidOn({ date: fmt.longDate(paidAt) })}</p> : null}
        </header>

        {/* perforation */}
        <div aria-hidden className="relative flex items-center">
          <span className="no-print -ml-3 size-6 shrink-0 rounded-full bg-obsidian" />
          <span className="h-px flex-1 border-t border-dashed border-glass-strong" />
          <span className="no-print -mr-3 size-6 shrink-0 rounded-full bg-obsidian" />
        </div>

        <div className="relative px-6 py-6 sm:px-8">
          <h2 className="sr-only">{o.items}</h2>
          <ul className="divide-y divide-glass text-small">
            {itemsMatch ? (
              items.map((i) => (
                <li key={`${i.name}-${i.variant}`} className="flex justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="text-pearl">{i.name}</span>
                    <span className="block text-micro text-ash">
                      {i.variant ? `${i.variant}, ` : ""}
                      {i.quantity} x {fcfa(i.unit_minor)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{fcfa(i.unit_minor * i.quantity)}</span>
                </li>
              ))
            ) : (
              <li className="flex justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="text-pearl">{o.shopOrder}</span>
                  <span className="block text-micro text-ash">{o.fullList}</span>
                </span>
                <span className="shrink-0 tabular-nums">{fcfa(s.grand_contract_minor)}</span>
              </li>
            )}
          </ul>

          <dl className="mt-2 space-y-2 border-t border-glass pt-4 text-small">
            {s.wallet_credit_applied_minor > 0 ? (
              <div className="flex justify-between gap-4 text-ash">
                <dt>{o.storeCredit}</dt>
                <dd className="tabular-nums">−{fcfa(s.wallet_credit_applied_minor)}</dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-4 pt-1">
              <dt className="text-ash">{paid ? o.totalPaid : o.totalDue}</dt>
              <dd className="font-display text-3xl tabular-nums">{fcfa(s.payable_now_minor)}</dd>
            </div>
            {invoice ? (
              <div className="flex justify-between gap-4 text-micro text-ash">
                <dt>{o.receipt}</dt>
                <dd className="tabular-nums">{invoice.invoice_number}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div className="relative px-6 pb-8 sm:px-8">
          {paid ? (
            <PickupDetails orderNumber={orderNumber} />
          ) : s.status === "AWAITING_PAYMENT" ? (
            <div className="petal-sm border border-glass bg-charcoal-2 p-5 text-small text-ash">
              <p className="text-pearl">{o.waitingTitle}</p>
              <p className="mt-1">
                {o.waitingBody}
              </p>
              {canResume ? (
                <a href={payUrl} className="no-print mt-3 inline-flex min-h-11 items-center text-magenta hover:text-rose">
                  {o.finish}
                </a>
              ) : null}
            </div>
          ) : (
            <div className="petal-sm border border-glass bg-charcoal-2 p-5 text-small text-ash">
              <p className="text-pearl">{o.notPaid}</p>
              <p className="mt-1">
                {s.status === "CONFLICT_REFUND_REQUIRED"
                  ? o.refundBody
                  : o.releasedBody}
              </p>
            </div>
          )}
        </div>
      </article>

      <div className="no-print mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        {whatsapp ? (
          <a
            href={waHref(whatsapp, buildWhatsAppMessage("other", { kind: "other" }, firstName, helpText))}
            target="_blank"
            rel="noopener noreferrer"
            className="petal-sm inline-flex h-11 items-center justify-center gap-2 bg-gradient-to-br from-magenta to-magenta-deep px-5 text-small font-medium text-pearl shadow-[0_10px_30px_-12px_rgb(255_30_138/0.7)]"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-current">
              <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.4.4 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.4.8 3.2.6a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
            </svg>
            {o.whatsapp}
          </a>
        ) : null}
        <Button variant="ghost" onClick={() => window.print()}>
          {o.print}
        </Button>
        <ButtonLink href="/shop" variant="quiet">
          {o.back}
        </ButtonLink>
      </div>
    </div>
  );
}

export default function OrderRoute() {
  return (
    <Suspense>
      <OrderPage />
    </Suspense>
  );
}
