"use client";

import { LAST_CHECKOUT_KEY } from "@/lib/lastCheckout";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { AuthForm } from "@/components/AuthForm";
import { ShopCheckout } from "@/components/checkout/ShopCheckout";
import { savingLabel, usePromotions } from "@/components/booking/promotions";
import { useAuth, useCart } from "@/components/providers";
import { HideForStudents } from "@/components/student/Audience";
import { StoreCreditOption } from "@/components/checkout/StoreCreditOption";
import { Button, ButtonLink, ErrorNote } from "@/components/ui";
import { ApiError, createCheckout, newIdempotencyKey, type CheckoutRequest } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { stepVariants } from "@/lib/motion";
import { refreshOpeningHours } from "@/lib/openingHours";

type Step = "details" | "health" | "review";

type AppointmentSpec = NonNullable<CheckoutRequest["appointment"]>;
/** The API takes either one `appointment` or a visit of up to four `appointments`, never both. */
type VisitCheckoutRequest = CheckoutRequest & { appointments?: AppointmentSpec[] };

export default function CheckoutPage() {
  const { t, fmt } = useT();
  const healthChecks = t.checkout.health.checks;
  const cart = useCart();
  const { user, loading } = useAuth();
  const router = useRouter();
  const promos = usePromotions();
  const treatments = cart.visit?.treatments ?? [];
  const gatedNames = treatments.filter((tr) => tr.service.has_precheckout_safety_gate).map((tr) => tr.service.name);
  const needsHealth = gatedNames.length > 0;
  const steps = useMemo<Step[]>(() => (needsHealth ? ["details", "health", "review"] : ["details", "review"]), [needsHealth]);
  const [stepIndex, setStepIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [checks, setChecks] = useState<boolean[]>(() => healthChecks.map(() => false));
  const [useWallet, setUseWallet] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The studio closed at the chosen time (hours or a holiday changed since it was picked).
  const [closedAtTime, setClosedAtTime] = useState(false);
  const [idemKey] = useState(() => newIdempotencyKey("checkout"));

  // Shop-only bags have their own one-page flow (no account needed); bookings and academy places need sign-in.
  const shopOnly = !cart.visit && !cart.academy && cart.items.length > 0;

  const effectiveIndex = user ? Math.max(stepIndex, 1) : 0;
  const step = steps[Math.min(effectiveIndex, steps.length - 1)]!;
  const go = (to: number) => {
    setDir(to > effectiveIndex ? 1 : -1);
    setStepIndex(to);
  };

  if (cart.count === 0) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-20 text-center">
        <h1 className="text-display-m">{t.checkout.empty.title}</h1>
        <p className="mt-4 text-ash">{t.checkout.empty.body}</p>
        <div className="mt-8 flex justify-center gap-3">
          <HideForStudents>
            <ButtonLink href="/services">{t.checkout.empty.book}</ButtonLink>
          </HideForStudents>
          <ButtonLink href="/shop" variant="ghost">
            {t.checkout.empty.shop}
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (shopOnly) return <ShopCheckout />;

  const pay = async () => {
    setSubmitting(true);
    setError(null);
    setClosedAtTime(false);
    const body: VisitCheckoutRequest = {
      location_id: STUDIO_LOCATION_ID,
      currency: "XOF",
      apply_store_credit_wallet: useWallet,
    };
    if (cart.visit) {
      const confirmed = checks.every(Boolean);
      const specs: AppointmentSpec[] = cart.visit.treatments.map((tr) => ({
        service_id: tr.service.id,
        staff_id: tr.staffId,
        service_start_utc: tr.startUtc,
        addons: tr.addons.map((a) => ({ addon_id: a.id, quantity: a.quantity ?? 1 })),
        pay_deposit_only: cart.visit!.payDepositOnly,
        precheckout_safety_confirmed: tr.service.has_precheckout_safety_gate ? confirmed : false,
      }));
      if (specs.length === 1) body.appointment = specs[0];
      else body.appointments = specs;
    }
    if (cart.items.length) {
      body.retail_order = {
        fulfillment_mode: cart.visit ? "APPOINTMENT_PICKUP" : "STANDARD_STORE_PICKUP",
        items: cart.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
      };
    }
    if (cart.academy) {
      body.academy_enrollment = {
        cohort_id: cart.academy.cohort.cohort_id,
        kit_tier_id: cart.academy.kitTier.kit_tier_id,
        payment_plan_mode: cart.academy.plan,
      };
    }
    try {
      const session = await createCheckout(body, idemKey);
      window.localStorage.setItem(LAST_CHECKOUT_KEY, session.checkout_session_id);
      const url = session.paystack?.authorization_url;
      if (session.status === "AWAITING_PAYMENT" && url && !new URL(url).hostname.endsWith(".local")) {
        window.location.assign(url); // Paystack card / Wave / Orange / MTN Mobile Money
        return;
      }
      router.push(`/checkout/complete?session=${session.checkout_session_id}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "STUDIO_CLOSED") {
        void refreshOpeningHours();
        setClosedAtTime(true);
        setError(t.checkout.review.studioClosed);
      } else setError(e instanceof ApiError ? e.message : t.checkout.startFailed);
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-5 pt-12 md:pt-16">
      <h1 className="text-display-m">{t.checkout.title}</h1>

      <ol className="mt-8 flex items-center gap-3" aria-label={t.checkout.progress}>
        {steps.map((s, i) => {
          const state = i < effectiveIndex ? "done" : i === effectiveIndex ? "current" : "todo";
          return (
            <li key={s} className="flex flex-1 items-center gap-3" aria-current={state === "current" ? "step" : undefined}>
              <span
                className={clsx(
                  "grid size-8 shrink-0 place-items-center rounded-full border text-small transition-colors duration-500",
                  state === "current" && "border-magenta bg-magenta text-pearl shadow-[0_0_18px_rgb(255_30_138/0.7)]",
                  state === "done" && "border-rose text-rose",
                  state === "todo" && "border-glass text-ash",
                )}
              >
                {state === "done" ? "✓" : i + 1}
              </span>
              <span className={clsx("text-small", state === "todo" ? "text-ash" : "text-pearl")}>
                {t.checkout.steps[s]}
              </span>
              {i < steps.length - 1 ? <span aria-hidden className="h-px flex-1 bg-glass" /> : null}
            </li>
          );
        })}
      </ol>

      <div className="relative mt-10 overflow-hidden">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.section key={step} custom={dir} variants={stepVariants} initial="enter" animate="center" exit="leave">
            {step === "details" ? (
              loading ? (
                <p className="text-ash">{t.checkout.checkingAccount}</p>
              ) : (
                <div className="petal border border-glass bg-charcoal p-6 md:p-8">
                  <h2 className="text-2xl">{t.checkout.signIn.title}</h2>
                  <p className="mt-2 text-small text-ash">
                    {cart.items.length
                      ? t.checkout.signIn.bodyWithProducts
                      : t.checkout.signIn.body}
                  </p>
                  <div className="mt-6">
                    <AuthForm onDone={() => go(1)} />
                  </div>
                </div>
              )
            ) : null}

            {step === "health" ? (
              <div className="petal border border-glass bg-charcoal p-6 md:p-8">
                <h2 className="text-2xl">{t.checkout.health.title}</h2>
                <p className="mt-2 text-small text-ash">
                  {t.checkout.health.intro({ names: gatedNames.join(t.checkout.health.and), n: gatedNames.length })}
                </p>
                <ul className="mt-6 space-y-3">
                  {healthChecks.map((text, i) => (
                    <li key={text}>
                      <label className="flex cursor-pointer gap-3 text-small leading-relaxed">
                        <input
                          type="checkbox"
                          className="mt-1 accent-magenta"
                          checked={checks[i]}
                          onChange={(e) => setChecks((c) => c.map((v, j) => (j === i ? e.target.checked : v)))}
                        />
                        {text}
                      </label>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-micro text-ash">
                  {t.checkout.health.notTrue}
                </p>
                <div className="mt-6 flex justify-end">
                  <Button disabled={!checks.every(Boolean)} onClick={() => go(effectiveIndex + 1)}>
                    {t.checkout.health.continue}
                  </Button>
                </div>
              </div>
            ) : null}

            {step === "review" ? (
              <div className="petal border border-glass bg-charcoal p-6 md:p-8">
                <h2 className="text-2xl">{t.checkout.review.title}</h2>
                <dl className="mt-6 divide-y divide-glass text-small">
                  {treatments.map((tr, i) => (
                    <div key={`${tr.service.id}-${i}`} className="flex justify-between gap-4 py-3">
                      <dt className="min-w-0">
                        <span className="text-pearl">{tr.service.name}</span>
                        <span className="block text-ash">{i === 0 ? fmt.longDate(tr.startUtc) : t.checkout.review.then({ time: fmt.time(tr.startUtc) })}</span>
                        {tr.discountMinor > 0 && tr.promotionName ? (
                          <span className="block text-micro text-rose">{savingLabel(tr.promotionName, tr.discountMinor, promos)}</span>
                        ) : null}
                      </dt>
                      <dd className="shrink-0 text-right tabular-nums">
                        {tr.discountMinor > 0 ? <s className="block text-micro text-ash/70">{fcfa(tr.priceBeforeDiscountMinor)}</s> : null}
                        {fcfa(tr.totalMinor)}
                      </dd>
                    </div>
                  ))}
                  {cart.items.map((i) => (
                    <div key={i.variantId} className="flex justify-between gap-4 py-3">
                      <dt>
                        {i.productName} <span className="text-ash">x {i.quantity}</span>
                      </dt>
                      <dd className="tabular-nums">{fcfa(i.priceMinor * i.quantity)}</dd>
                    </div>
                  ))}
                  {cart.academy ? (
                    <div className="flex justify-between gap-4 py-3">
                      <dt>
                        <span className="text-pearl">{cart.academy.cohort.program_title}</span>
                        <span className="block text-ash">{cart.academy.kitTier.name}</span>
                      </dt>
                      <dd className="tabular-nums">
                        {fcfa(cart.academy.cohort.base_tuition_minor + cart.academy.kitTier.kit_price_minor)}
                      </dd>
                    </div>
                  ) : null}
                </dl>
                {cart.items.length && cart.visit ? (
                  <p className="mt-3 text-micro text-ash">{t.checkout.review.productsAtAppointment}</p>
                ) : null}
                <StoreCreditOption className="mt-5" checked={useWallet} onChange={setUseWallet} />
                <div className="mt-6 flex items-baseline justify-between border-t border-glass pt-5">
                  <span className="text-ash">{t.checkout.review.dueToday}</span>
                  <span className="font-display text-3xl tabular-nums">{fcfa(cart.totalNowMinor)}</span>
                </div>
                {error ? (
                  <div className="mt-5">
                    <ErrorNote message={error} />
                    {closedAtTime ? (
                      <ButtonLink href="/services" variant="ghost" className="mt-3">
                        {t.checkout.review.newTime}
                      </ButtonLink>
                    ) : null}
                  </div>
                ) : null}
                <Button size="lg" className="mt-6 w-full" onClick={pay} disabled={submitting}>
                  {submitting ? t.checkout.starting : t.checkout.pay({ amount: fcfa(cart.totalNowMinor) })}
                </Button>
                <p className="mt-3 text-center text-micro text-ash">
                  {t.checkout.review.secureHold}
                </p>
                {needsHealth ? (
                  <button type="button" className="mt-4 text-micro text-ash hover:text-pearl" onClick={() => go(effectiveIndex - 1)}>
                    {t.checkout.health.back}
                  </button>
                ) : null}
              </div>
            ) : null}
          </motion.section>
        </AnimatePresence>
      </div>
    </div>
  );
}
