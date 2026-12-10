"use client";

import { LAST_CHECKOUT_KEY } from "@/lib/lastCheckout";
import { AnimatePresence, motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { HoldRing } from "@/components/HoldRing";
import { LotusMark } from "@/components/LotusMark";
import { useAuth, useCart } from "@/components/providers";
import { PickupDetails } from "@/components/checkout/PickupDetails";
import { ButtonLink, ErrorNote } from "@/components/ui";
import { ApiError, getAppointment, verifyCheckout } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import {
  PAID_STATUSES as PAID,
  findGuestOrder,
  getGuestCheckout,
  orderNumberFrom,
  orderPath,
  saveGuestDetails,
  type DetailedCheckoutSession,
  type GuestOrderRecord,
} from "@/lib/guestCheckout";
import { transition } from "@/lib/motion";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Paystack sends customers back with `?reference=NL-CHK-…`, not our session id: map it back. */
function resolveSessionId(params: URLSearchParams): string | null {
  const direct = params.get("session");
  if (direct) return direct;
  const ref = params.get("reference") ?? params.get("trxref");
  if (ref && UUID_RE.test(ref)) return ref;
  const fromGuest = findGuestOrder(ref)?.session_id;
  if (fromGuest) return fromGuest;
  return typeof window !== "undefined" ? window.localStorage.getItem(LAST_CHECKOUT_KEY) : null;
}

function Complete() {
  const { t } = useT();
  const c = t.checkout.complete;
  const params = useSearchParams();
  const cart = useCart();
  const { user } = useAuth();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [guestOrder, setGuestOrder] = useState<GuestOrderRecord | null>(null);
  const [resolved, setResolved] = useState(false);
  const [session, setSession] = useState<DetailedCheckoutSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsConsent, setNeedsConsent] = useState(false);

  // Browser storage is read after mount so the server render and the first client render match.
  useEffect(() => {
    const id = resolveSessionId(new URLSearchParams(params.toString()));
    setSessionId(id);
    setGuestOrder(findGuestOrder(id));
    setResolved(true);
  }, [params]);

  useEffect(() => {
    if (!sessionId || !resolved) return;
    let stop = false;
    let attempts = 0;
    // Guests have no sign-in, so they check the order with the link token saved when they paid.
    const fetchSession = (): Promise<DetailedCheckoutSession> =>
      guestOrder ? getGuestCheckout(sessionId, guestOrder.order_link_token) : verifyCheckout(sessionId);
    const poll = async () => {
      try {
        const s = await fetchSession();
        if (stop) return;
        setSession(s);
        setError(null);
        if (PAID.has(s.status)) {
          cart.clear();
          if (guestOrder) saveGuestDetails(null);
          if (s.appointment_id && !guestOrder) {
            getAppointment(s.appointment_id)
              .then((a) => setNeedsConsent(a.requires_compliance && !a.compliance_cleared))
              .catch(() => undefined);
          }
          return;
        }
        if (s.status === "AWAITING_PAYMENT" && attempts++ < 40) window.setTimeout(poll, 3000);
      } catch (e) {
        if (stop) return;
        // A dropped connection shouldn't end the wait: keep checking for a little while.
        if (e instanceof ApiError && e.status === 0 && attempts++ < 40) {
          setError(c.unreachable);
          window.setTimeout(poll, 4000);
          return;
        }
        setError(e instanceof ApiError ? e.message : c.checkFailed);
      }
    };
    void poll();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, resolved, guestOrder]);

  const paid = session && PAID.has(session.status);
  const shopOnly = Boolean(session?.retail_order_id && !session.appointment_id && !session.enrollment_id);
  const orderNumber = orderNumberFrom(session);
  const firstName = guestOrder?.full_name.split(" ")[0];
  const failed = session && ["EXPIRED", "FAILED"].includes(session.status);
  const refund = session?.status === "CONFLICT_REFUND_REQUIRED";

  return (
    <div className="mx-auto max-w-xl px-5 pt-16 text-center md:pt-24">
      <div className="mx-auto grid w-fit place-items-center">
        <LotusMark size={paid ? 140 : 96} bloom={Boolean(paid)} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
      <motion.div key={session?.status ?? "wait"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={transition.petal}>
        {!resolved ? (
          <h1 className="mt-8 text-display-s">{c.confirming}</h1>
        ) : !sessionId ? (
          <>
            <h1 className="mt-8 text-display-s">{c.noPayment}</h1>
            <p className="mt-3 text-ash">{c.noPaymentBody}</p>
          </>
        ) : paid && guestOrder ? (
          <>
            <h1 className="mt-8 text-display-m">{firstName ? c.thanksName({ name: firstName }) : c.thanks}</h1>
            <p className="mt-4 text-ash">
              {c.received({ amount: fcfa(session.payable_now_minor) })} {c.emailedTo}{" "}
              <span className="break-all text-pearl">{guestOrder.email}</span>.
            </p>
            {orderNumber ? (
              <p className="mt-3 text-small text-ash">
                {c.orderNumber} <span className="font-medium tracking-wide text-rose tabular-nums">{orderNumber}</span>
              </p>
            ) : null}
            <PickupDetails orderNumber={orderNumber} className="mt-8 text-left" />
          </>
        ) : paid && shopOnly ? (
          <>
            <h1 className="mt-8 text-display-m">{c.orderPaid}</h1>
            <p className="mt-4 text-ash">
              {c.received({ amount: fcfa(session.payable_now_minor) })}
              {user?.email ? (
                <>
                  {" "}{c.emailedTo} <span className="break-all text-pearl">{user.email}</span>.
                </>
              ) : ` ${c.receiptOnWay}`}
            </p>
            {orderNumber ? (
              <p className="mt-3 text-small text-ash">
                {c.orderNumber} <span className="font-medium tracking-wide text-rose tabular-nums">{orderNumber}</span>
              </p>
            ) : null}
            <PickupDetails orderNumber={orderNumber} className="mt-8 text-left" />
          </>
        ) : paid ? (
          <>
            <h1 className="mt-8 text-display-m">{c.booked}</h1>
            <p className="mt-4 text-ash">
              {c.received({ amount: fcfa(session.payable_now_minor) })}
              {session.deferred_balance_minor ? ` ${c.dueLater({ amount: fcfa(session.deferred_balance_minor) })}` : ""} {c.confirmationOnWay}
            </p>
            {needsConsent && session.appointment_id ? (
              <p className="mt-3 text-small text-ash">
                {c.needsConsent}{" "}
                <a className="text-magenta hover:text-rose" href={`/bookings/${session.appointment_id}/waiver`}>
                  {c.signNow}
                </a>
              </p>
            ) : null}
          </>
        ) : failed ? (
          <>
            <h1 className="mt-8 text-display-s">{c.failed}</h1>
            <p className="mt-3 text-ash">
              {shopOnly
                ? c.failedShop
                : c.failedBooking}
            </p>
          </>
        ) : refund ? (
          <>
            <h1 className="mt-8 text-display-s">{c.taken}</h1>
            <p className="mt-3 text-ash">
              {c.takenBody}
            </p>
          </>
        ) : (
          <>
            <h1 className="mt-8 text-display-s">{c.confirming}</h1>
            <p className="mt-3 text-ash">{c.usually}</p>
            {session?.status === "AWAITING_PAYMENT" && session.hold_expires_utc ? <HoldRing expiresUtc={session.hold_expires_utc} /> : null}
            {session?.status === "AWAITING_PAYMENT" && session.paystack?.authorization_url && !new URL(session.paystack.authorization_url).hostname.endsWith(".local") ? (
              <p className="mt-6">
                <a className="text-magenta hover:text-rose" href={session.paystack.authorization_url}>
                  {c.reopen}
                </a>
              </p>
            ) : null}
          </>
        )}
      </motion.div>
      </AnimatePresence>
      {error ? (
        <div className="mt-6">
          <ErrorNote message={error} />
        </div>
      ) : null}
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        {guestOrder ? (
          <ButtonLink href={orderPath(guestOrder.session_id, guestOrder.order_link_token)}>{c.viewOrder}</ButtonLink>
        ) : shopOnly ? (
          <ButtonLink href="/shop">{c.keepShopping}</ButtonLink>
        ) : (
          <ButtonLink href="/bookings">{c.viewBookings}</ButtonLink>
        )}
        {guestOrder && paid ? (
          <ButtonLink href="/shop" variant="ghost">
            {c.keepShopping}
          </ButtonLink>
        ) : null}
        {failed ? (
          <ButtonLink href="/checkout" variant="ghost">
            {c.tryAgain}
          </ButtonLink>
        ) : null}
      </div>
    </div>
  );
}

export default function CompletePage() {
  return (
    <Suspense>
      <Complete />
    </Suspense>
  );
}
