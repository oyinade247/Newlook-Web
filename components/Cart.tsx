"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { optionsSummary } from "@/components/booking/options";
import { savingLabel, usePromotions } from "@/components/booking/promotions";
import { useAuth, useCart, useStudentStatus, visitTotals } from "@/components/providers";
import { Button } from "@/components/ui";
import { capitalize, fcfa, minutes } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { riseChild, staggerParent, transition } from "@/lib/motion";
import { isStaff } from "@/lib/permissions";

/** Floating pill: always reachable, shows what is in the bag and what is due now. */
export function CartPill() {
  const cart = useCart();
  const reduce = useReducedMotion();
  const { t } = useT();
  const { user } = useAuth();
  const path = usePathname();
  // Only on the pages where people shop and book (home, treatments, shop, academy catalogue). Never in the
  // admin console, my bookings, checkout, receipts or for team accounts, so a customer's bag can't mix with
  // any other area's payments. Students shop academy supplies from the shop and from the "What to buy" list
  // in My classes (where the pill shows for them), and never see the treatment pages.
  const { isStudent } = useStudentStatus();
  const shopping = isStudent
    ? path.startsWith("/shop") || path.startsWith("/academy/me")
    : path === "/" || path.startsWith("/services") || path.startsWith("/shop") || (path.startsWith("/academy") && !path.startsWith("/academy/me"));
  const hidden = !shopping || isStaff(user);
  return (
    <AnimatePresence>
      {cart.count > 0 && !cart.isOpen && !hidden ? (
        <motion.button
          type="button"
          onClick={cart.open}
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0, transition: transition.exit }}
          transition={transition.drawer}
          className="petal fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex h-14 items-center justify-between gap-4 bg-gradient-to-br from-magenta to-magenta-deep px-5 text-pearl shadow-[0_18px_50px_-14px_rgb(255_30_138/0.85)] md:inset-x-auto md:right-8 md:bottom-8 md:w-80"
          aria-label={t.cart.openAria({ n: cart.count })}
        >
          <span className="flex items-center gap-3">
            <span className="relative grid size-8 place-items-center rounded-full bg-obsidian/25 text-small font-semibold">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={cart.count}
                  initial={reduce ? false : { scale: 0.4, opacity: 0, y: -6 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.4, opacity: 0, y: 6 }}
                  transition={transition.badge}
                >
                  {cart.count}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="text-small font-medium">{t.cart.yourBag}</span>
          </span>
          <span className="text-small font-semibold tabular-nums">{fcfa(cart.totalNowMinor)}</span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}

/** Slide-up sheet on mobile, slide-in panel on desktop. Escape or backdrop closes; focus returns. */
function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

export function CartDrawer() {
  const cart = useCart();
  const { t, fmt } = useT();
  const { user } = useAuth();
  const router = useRouter();
  const shopOnly = cart.items.length > 0 && !cart.visit && !cart.academy;
  const panelRef = useRef<HTMLDivElement>(null);
  const desktop = useIsDesktop();
  const hidden = desktop ? { x: "100%", y: 0 } : { y: "100%", x: 0 };

  useEffect(() => {
    if (!cart.isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cart.close();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus();
    };
  }, [cart.isOpen, cart.close]);

  return (
    <AnimatePresence>
      {cart.isOpen ? (
        <>
          <motion.div
            key="backdrop"
            className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition.petal}
            onClick={cart.close}
          />
          <motion.div
            key="panel"
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={t.cart.yourBag}
            className="glass fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[2rem] outline-none md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[26rem] md:rounded-t-none md:rounded-l-[2rem]"
            initial={hidden}
            animate={{ y: 0, x: 0 }}
            exit={{ ...hidden, transition: { duration: 0.32, ease: [0.4, 0, 1, 1] } }}
            transition={transition.drawer}
          >
            <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-glass-strong md:hidden" aria-hidden />
            <div className="flex items-center justify-between px-6 pt-5 pb-4">
              <h2 className="text-display-s">{t.cart.yourBag}</h2>
              <button type="button" onClick={cart.close} className="-mr-3 min-h-11 px-3 text-small text-ash hover:text-pearl">
                {t.common.close}
              </button>
            </div>

            <motion.ul
              variants={staggerParent}
              initial="hidden"
              animate="show"
              className="flex-1 space-y-3 overflow-y-auto px-6 pb-4"
            >
              {cart.count === 0 ? (
                <motion.li variants={riseChild} className="py-10 text-ash">
                  {t.cart.empty}
                </motion.li>
              ) : null}

              {cart.visit ? (
                <motion.li variants={riseChild} layout className="petal-sm border border-glass bg-charcoal-2 p-4">
                  <VisitLine />
                </motion.li>
              ) : null}

              {cart.items.map((item) => (
                <motion.li key={item.variantId} variants={riseChild} layout className="petal-sm border border-glass bg-charcoal-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-lg">{item.productName}</p>
                      <p className="mt-1 text-micro text-ash">{t.cart.collected({ variant: item.variantName })}</p>
                    </div>
                    <p className="text-small tabular-nums">{fcfa(item.priceMinor * item.quantity)}</p>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <QtyButton label={t.cart.oneFewer({ name: item.productName })} onClick={() => cart.setQty(item.variantId, item.quantity - 1)}>
                      −
                    </QtyButton>
                    <span className="w-6 text-center text-small tabular-nums">{item.quantity}</span>
                    <QtyButton
                      label={t.cart.oneMore({ name: item.productName })}
                      disabled={item.quantity >= item.maxQty}
                      onClick={() => cart.setQty(item.variantId, item.quantity + 1)}
                    >
                      +
                    </QtyButton>
                  </div>
                </motion.li>
              ))}

              {cart.academy ? (
                <motion.li variants={riseChild} layout className="petal-sm border border-glass bg-charcoal-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-lg">{cart.academy.cohort.program_title}</p>
                      <p className="mt-1 text-small text-ash">{t.cart.starts({ date: fmt.longDate(cart.academy.cohort.starts_at_utc) })}</p>
                      <p className="mt-1 text-micro text-ash">
                        {cart.academy.kitTier.name}, {cart.academy.plan === "SPLIT_DEPOSIT" ? t.cart.planSplit : t.cart.planFull}
                      </p>
                    </div>
                    <button type="button" className="-m-3 min-h-11 shrink-0 p-3 text-micro text-ash hover:text-magenta" onClick={() => cart.setAcademy(null)}>
                      {t.common.remove}
                    </button>
                  </div>
                </motion.li>
              ) : null}
            </motion.ul>

            {cart.count > 0 ? (
              <div className="border-t border-glass px-6 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                <div className="mb-4 flex items-baseline justify-between">
                  <span className="text-ash">{t.cart.dueToday}</span>
                  <span className="font-display text-2xl tabular-nums">{fcfa(cart.totalNowMinor)}</span>
                </div>
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    cart.close();
                    router.push("/checkout");
                  }}
                >
                  {t.cart.checkout}
                </Button>
                {!user ? (
                  <p className="mt-2 text-center text-micro text-ash">
                    {shopOnly ? t.cart.noAccountShop : t.cart.accountNeeded}
                  </p>
                ) : null}
              </div>
            ) : null}
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}

function QtyButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full border border-glass text-pearl transition-colors hover:border-magenta disabled:opacity-35"
    >
      {children}
    </button>
  );
}

/** The visit in the bag: one treatment, or several back to back with their own prices. */
function VisitLine() {
  const cart = useCart();
  const router = useRouter();
  const promos = usePromotions();
  const { t: m, fmt, locale } = useT();
  const v = cart.visit!;
  const t = visitTotals(v);
  const multi = v.treatments.length > 1;
  const one = v.treatments[0]!;
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-lg">{multi ? m.cart.visit.title({ n: v.treatments.length }) : one.service.name}</p>
          <p className="mt-1 text-small text-ash">{capitalize(fmt.longDate(t.startUtc))}</p>
          {!multi ? (
            <>
              <p className="mt-1 text-micro text-ash">
                {m.cart.visit.withYouThen({ duration: minutes(one.durationMins), buffer: one.bufferMins })}
              </p>
              {one.addons.length ? <p className="mt-1 text-micro text-pearl/80">{optionsSummary(one.addons)}</p> : null}
            </>
          ) : null}
        </div>
        <p className="shrink-0 text-right text-small tabular-nums">
          {t.discountMinor > 0 ? <s className="block text-micro text-ash/70">{fcfa(t.totalMinor + t.discountMinor)}</s> : null}
          {fcfa(t.totalMinor)}
        </p>
      </div>
      {multi ? (
        <ol className="mt-3 space-y-2 border-l border-glass-strong pl-3">
          {v.treatments.map((x, i) => (
            <li key={`${x.service.id}-${i}`} className="text-small">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0">
                  <span className="mr-2 text-rose tabular-nums">{fmt.time(x.startUtc)}</span>
                  {x.service.name}
                </span>
                <span className="shrink-0 tabular-nums text-ash">{fcfa(x.totalMinor)}</span>
              </div>
              {x.addons.length ? <p className="text-micro text-pearl/70">{optionsSummary(x.addons)}</p> : null}
            </li>
          ))}
          <li className="text-micro text-ash">
            {m.cart.visit.doneBy} <span className="text-pearl tabular-nums">{fmt.time(t.endUtc)}</span>
            {m.cart.visit.inAll({ duration: minutes(t.durationMins) })}
          </li>
        </ol>
      ) : null}
      {v.treatments
        .filter((x) => x.discountMinor > 0 && x.promotionName)
        .map((x, i) => (
          <p key={`${x.service.id}-${i}`} className="mt-2 text-micro text-rose">
            {multi ? m.cart.visit.namePrefix({ name: x.service.name }) : ""}
            {savingLabel(x.promotionName!, x.discountMinor, promos, locale)}
          </p>
        ))}
      <div className="mt-3 flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-micro text-ash">
          <input
            type="checkbox"
            className="accent-magenta"
            checked={v.payDepositOnly}
            disabled={!t.depositPossible}
            onChange={(e) => cart.setVisit({ ...v, payDepositOnly: e.target.checked })}
          />
          {m.cart.visit.payDeposit}
        </label>
        <span className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="min-h-11 px-2 text-micro text-magenta hover:text-rose"
            onClick={() => {
              // Reopens the booking sheet with these treatments and choices, on the booked day.
              cart.close();
              router.push("/services?change=1");
            }}
          >
            {m.cart.visit.changeTime}
          </button>
          <button type="button" className="-mr-3 min-h-11 px-3 text-micro text-ash hover:text-magenta" onClick={() => cart.setVisit(null)}>
            {m.common.remove}
          </button>
        </span>
      </div>
    </>
  );
}
