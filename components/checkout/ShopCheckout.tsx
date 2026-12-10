"use client";

import { LAST_CHECKOUT_KEY } from "@/lib/lastCheckout";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AuthForm } from "@/components/AuthForm";
import { useAuth, useCart } from "@/components/providers";
import { StoreCreditOption } from "@/components/checkout/StoreCreditOption";
import { Button, ErrorNote } from "@/components/ui";
import { ApiError, createCheckout, newIdempotencyKey, type CheckoutRequest } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa } from "@/lib/format";
import type { Messages } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import {
  civPhoneToE164,
  createGuestCheckout,
  formatCivPhone,
  loadGuestDetails,
  looksLikeEmail,
  rememberGuestOrder,
  saveGuestDetails,
  type GuestCheckoutRequest,
  type GuestDetails,
} from "@/lib/guestCheckout";
import { transition } from "@/lib/motion";
import type { CheckoutSession } from "@/lib/types";

const input =
  "petal-sm min-h-12 w-full border border-glass bg-charcoal-2 px-4 py-3 text-pearl placeholder:text-ash/60 transition-colors focus:border-magenta focus:outline-none aria-[invalid=true]:border-magenta/70";

type Field = keyof GuestDetails;
type Errors = Partial<Record<Field, string>>;

function validate(d: GuestDetails, m: Messages["checkout"]["shop"]["invalid"]): Errors {
  const e: Errors = {};
  if (d.full_name.trim().split(/\s+/).join(" ").length < 2) e.full_name = m.name;
  if (!civPhoneToE164(d.phone)) e.phone = m.phone;
  if (!looksLikeEmail(d.email)) e.email = m.email;
  return e;
}

const isPayable = (s: CheckoutSession) => {
  const url = s.paystack?.authorization_url;
  return s.status === "AWAITING_PAYMENT" && url && !new URL(url).hostname.endsWith(".local") ? url : null;
};

/**
 * Shop-only bags: one page, your details then "Pay". Products are paid in full, so no account is needed:
 * signed-out customers are checked out by name, phone and email; signing in is offered, never required.
 */
export function ShopCheckout() {
  const { t } = useT();
  const m = t.checkout.shop;
  const cart = useCart();
  const { user, loading, signOut } = useAuth();
  const router = useRouter();

  const [details, setDetails] = useState<GuestDetails>({ full_name: "", email: "", phone: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [tried, setTried] = useState(false);
  /** Inline notes from the API: the email or phone already belongs to an account. */
  const [accountNote, setAccountNote] = useState<"email" | "phone" | null>(null);
  const [signIn, setSignIn] = useState<{ email?: string } | null>(null);
  const [useWallet, setUseWallet] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stockProblem, setStockProblem] = useState(false);
  /** One key per payment attempt: the same request (a double click, a retry) reuses it, so it can't charge twice. */
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);

  useEffect(() => {
    const saved = loadGuestDetails();
    if (saved) setDetails({ full_name: saved.full_name ?? "", email: saved.email ?? "", phone: saved.phone ?? "" });
  }, []);

  useEffect(() => {
    if (user) setSignIn(null);
  }, [user]);

  const set = (patch: Partial<GuestDetails>) => {
    const next = { ...details, ...patch };
    setDetails(next);
    saveGuestDetails(next);
    if (tried) setErrors(validate(next, m.invalid));
    if (accountNote === "email" && "email" in patch) setAccountNote(null);
    if (accountNote === "phone" && "phone" in patch) setAccountNote(null);
  };

  const retailOrder: NonNullable<CheckoutRequest["retail_order"]> = {
    fulfillment_mode: "STANDARD_STORE_PICKUP",
    items: cart.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
  };

  const keyFor = (body: unknown) => {
    const fingerprint = JSON.stringify(body);
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: newIdempotencyKey("shop-checkout") };
    return attempt.current.key;
  };

  const handleError = (e: unknown) => {
    attempt.current = null;
    if (e instanceof ApiError && e.code === "ACCOUNT_EXISTS_SIGN_IN") {
      setAccountNote("email");
      document.getElementById("details-email")?.focus();
    } else if (e instanceof ApiError && e.code === "PHONE_BELONGS_TO_ACCOUNT") {
      setAccountNote("phone");
      document.getElementById("details-phone")?.focus();
    } else if (e instanceof ApiError && e.code === "GUEST_CHECKOUT_RATE_LIMITED") {
      setError(m.rateLimited);
    } else if (e instanceof ApiError && e.status === 409) {
      setStockProblem(true);
      setError(m.stock({ message: e.message }));
    } else if (e instanceof ApiError && e.status === 422) {
      setError(m.checkDetails);
    } else setError(e instanceof ApiError ? e.message : t.checkout.startFailed);
    setSubmitting(false);
  };

  const pay = async () => {
    if (submitting) return;
    setError(null);
    setStockProblem(false);

    if (user) {
      setSubmitting(true);
      const body: CheckoutRequest = { location_id: STUDIO_LOCATION_ID, currency: "XOF", apply_store_credit_wallet: useWallet, retail_order: retailOrder };
      try {
        const session = await createCheckout(body, keyFor(body));
        if (session.status !== "AWAITING_PAYMENT") attempt.current = null;
        window.localStorage.setItem(LAST_CHECKOUT_KEY, session.checkout_session_id);
        const url = isPayable(session);
        if (url) return window.location.assign(url); // Paystack card / Wave / Orange / MTN Mobile Money
        router.push(`/checkout/complete?session=${session.checkout_session_id}`);
      } catch (e) {
        handleError(e);
      }
      return;
    }

    setTried(true);
    const errs = validate(details, m.invalid);
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = (["full_name", "phone", "email"] as const).find((k) => errs[k]);
      document.getElementById(`details-${first}`)?.focus();
      return;
    }
    setSubmitting(true);
    setAccountNote(null);
    const body: GuestCheckoutRequest = {
      location_id: STUDIO_LOCATION_ID,
      currency: "XOF",
      guest: { full_name: details.full_name.trim().split(/\s+/).join(" "), email: details.email.trim(), phone_e164: civPhoneToE164(details.phone)! },
      retail_order: retailOrder,
    };
    try {
      const session = await createGuestCheckout(body, keyFor(body));
      if (session.status !== "AWAITING_PAYMENT") attempt.current = null;
      window.localStorage.setItem(LAST_CHECKOUT_KEY, session.checkout_session_id);
      if (session.order_link_token) {
        rememberGuestOrder({
          session_id: session.checkout_session_id,
          order_link_token: session.order_link_token,
          paystack_reference: session.paystack?.reference ?? null,
          email: body.guest.email,
          full_name: body.guest.full_name,
          created_at: new Date().toISOString(),
          items: cart.items.map((i) => ({ name: i.productName, variant: i.variantName, quantity: i.quantity, unit_minor: i.priceMinor })),
        });
      }
      const url = isPayable(session);
      if (url) return window.location.assign(url);
      router.push(`/checkout/complete?session=${session.checkout_session_id}`);
    } catch (e) {
      handleError(e);
    }
  };

  const showDetails = !loading && !user && !signIn;

  const openSignIn = (email?: string) => {
    setSignIn({ email });
    setError(null);
  };

  return (
    <div className="mx-auto max-w-5xl px-5 pt-12 md:pt-16">
      <h1 className="text-display-m">{t.checkout.title}</h1>

      <div className="mt-8 grid gap-6 md:mt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:items-start md:gap-8">
        {/* ---------------------------------------------------------------- your details */}
        <section aria-labelledby="details-title" className="petal border border-glass bg-charcoal p-6 md:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="details-title" className="text-2xl">
              {m.details}
            </h2>
            {!user && !loading && !signIn ? (
              <button type="button" onClick={() => openSignIn()} className="-mx-2 min-h-11 px-2 text-small text-ash hover:text-pearl">
                {m.haveAccount} <span className="text-magenta">{m.signIn}</span>
              </button>
            ) : null}
          </div>
          <p className="mt-1 text-small text-ash">{m.detailsFor}</p>

          <AnimatePresence mode="wait" initial={false}>
            {loading ? (
              <motion.p key="loading" className="mt-6 text-ash" exit={{ opacity: 0 }}>
                {t.checkout.checkingAccount}
              </motion.p>
            ) : user ? (
              <motion.div key="member" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={transition.petal}>
                <div className="petal-sm mt-6 flex items-start justify-between gap-4 border border-glass bg-charcoal-2 px-4 py-3">
                  <dl className="min-w-0 text-small">
                    <dt className="sr-only">{m.name}</dt>
                    <dd className="text-pearl">{user.full_name}</dd>
                    {user.phone_e164 ? (
                      <>
                        <dt className="sr-only">{m.phone}</dt>
                        <dd className="text-ash tabular-nums">+225 {formatCivPhone(user.phone_e164)}</dd>
                      </>
                    ) : null}
                    <dt className="sr-only">{m.email}</dt>
                    <dd className="truncate text-ash">{user.email}</dd>
                  </dl>
                  <button type="button" onClick={signOut} className="-my-1 min-h-11 shrink-0 px-2 text-small text-ash hover:text-pearl">
                    {m.notYou} <span className="text-magenta">{m.signOut}</span>
                  </button>
                </div>
                <StoreCreditOption className="mt-4" checked={useWallet} onChange={setUseWallet} />
              </motion.div>
            ) : signIn ? (
              <motion.div key="signin" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={transition.petal} className="mt-6">
                {signIn.email ? (
                  <p className="mb-4 text-small text-pearl">{m.welcomeBack}</p>
                ) : null}
                <AuthForm key={signIn.email ?? "signin"} defaultEmail={signIn.email} focusPassword={Boolean(signIn.email)} />
                <button type="button" onClick={() => setSignIn(null)} className="mt-3 min-h-11 text-small text-ash hover:text-pearl">
                  {m.payWithout}
                </button>
              </motion.div>
            ) : (
              <motion.form
                key="details"
                id="shop-details"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void pay();
                }}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={transition.petal}
                className="mt-6 space-y-4"
              >
                <FieldBox id="details-full_name" label={m.fullName} error={errors.full_name}>
                  <input
                    id="details-full_name"
                    name="full_name"
                    autoComplete="name"
                    className={input}
                    value={details.full_name}
                    aria-invalid={Boolean(errors.full_name)}
                    aria-describedby={errors.full_name ? "details-full_name-note" : undefined}
                    onChange={(e) => set({ full_name: e.target.value })}
                  />
                </FieldBox>
                <FieldBox
                  id="details-phone"
                  label={m.phone}
                  error={errors.phone}
                  note={
                    accountNote === "phone" ? (
                      <>
                        {m.phoneOnAccount}{" "}
                        <button type="button" className="min-h-11 text-magenta underline-offset-2 hover:underline" onClick={() => openSignIn(details.email.trim() || undefined)}>
                          {m.signInToPay}
                        </button>
                        {m.orOtherNumber}
                      </>
                    ) : null
                  }
                >
                  <div className="flex">
                    {/^\s*(\+|00)/.test(details.phone) ? null : (
                      <span
                        aria-hidden
                        className="petal-sm grid min-h-12 shrink-0 place-items-center rounded-r-none border border-r-0 border-glass bg-charcoal px-3 text-small text-ash"
                      >
                        +225
                      </span>
                    )}
                    <input
                      id="details-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="07 12 34 56 78"
                      className={clsx(input, !/^\s*(\+|00)/.test(details.phone) && "rounded-l-none")}
                      value={details.phone}
                      aria-invalid={Boolean(errors.phone) || accountNote === "phone"}
                      aria-describedby={errors.phone || accountNote === "phone" ? "details-phone-note" : undefined}
                      onChange={(e) => set({ phone: formatCivPhone(e.target.value) })}
                    />
                  </div>
                </FieldBox>
                <FieldBox
                  id="details-email"
                  label={m.email}
                  error={errors.email}
                  note={
                    accountNote === "email" ? (
                      <>
                        {m.emailOnAccount}{" "}
                        <button type="button" className="min-h-11 text-magenta underline-offset-2 hover:underline" onClick={() => openSignIn(details.email.trim())}>
                          {m.signInToPay}
                        </button>
                      </>
                    ) : null
                  }
                >
                  <input
                    id="details-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    className={input}
                    value={details.email}
                    aria-invalid={Boolean(errors.email) || accountNote === "email"}
                    aria-describedby={errors.email || accountNote === "email" ? "details-email-note" : undefined}
                    onChange={(e) => set({ email: e.target.value })}
                  />
                </FieldBox>
              </motion.form>
            )}
          </AnimatePresence>
        </section>

        {/* ---------------------------------------------------------------- summary and pay */}
        <section aria-labelledby="summary-title" className="petal border border-glass bg-charcoal p-6 md:sticky md:top-24 md:p-8">
          <h2 id="summary-title" className="text-2xl">
            {m.order}
          </h2>
          <ul className="mt-4 divide-y divide-glass text-small">
            {cart.items.map((i) => (
              <li key={i.variantId} className="flex justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="text-pearl">{i.productName}</span>
                  <span className="block text-micro text-ash">
                    {i.variantName ? `${i.variantName}, ` : ""}
                    {i.quantity} x {fcfa(i.priceMinor)}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{fcfa(i.priceMinor * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-micro text-ash">{m.collect}</p>
          <div className="mt-5 flex items-baseline justify-between border-t border-glass pt-5">
            <span className="text-ash">{t.common.total}</span>
            <span className="font-display text-3xl tabular-nums">{fcfa(cart.totalNowMinor)}</span>
          </div>
          {error ? (
            <div className="mt-5">
              <ErrorNote message={error} />
              {stockProblem ? (
                <Button type="button" variant="ghost" className="mt-3" onClick={cart.open}>
                  {m.reviewBag}
                </Button>
              ) : null}
            </div>
          ) : null}
          <Button
            type={showDetails ? "submit" : "button"}
            form={showDetails ? "shop-details" : undefined}
            onClick={showDetails ? undefined : () => void pay()}
            size="lg"
            className="mt-6 w-full"
            disabled={submitting || loading || Boolean(signIn && !user)}
          >
            {submitting ? t.checkout.starting : t.checkout.pay({ amount: fcfa(cart.totalNowMinor) })}
          </Button>
          <p className="mt-3 text-center text-micro text-ash">
            {m.secureSetAside}
          </p>
        </section>
      </div>
    </div>
  );
}

function FieldBox({
  id,
  label,
  error,
  note,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-small text-ash">
        {label}
      </label>
      {children}
      {error || note ? (
        <p id={`${id}-note`} role={note ? "alert" : undefined} className="mt-1 text-micro text-rose">
          {error ?? note}
        </p>
      ) : null}
    </div>
  );
}
