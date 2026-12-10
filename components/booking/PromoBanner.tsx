"use client";

import clsx from "clsx";
import { motion, useReducedMotion } from "framer-motion";

import { useT } from "@/lib/i18n/client";
import { ease } from "@/lib/motion";
import { fcfa } from "@/lib/format";
import { useBusinessLines } from "@/lib/useBusinessLines";
import type { Promotion } from "@/lib/types";

import { dayMonth, isRunningOn, promotionCovers, scopeLabel, studioToday, usePromotions } from "./promotions";


/**
 * A quiet line announcing a festival discount running today. With `service`, it only shows when the
 * discount covers that treatment (used inside the booking sheet).
 */
export function PromoBanner({
  services = [],
  service,
  className,
}: {
  services?: { id: string; name: string }[];
  service?: { id: string; discipline: string };
  className?: string;
}) {
  const reduce = useReducedMotion();
  const { t, locale } = useT();
  const { label: lineLabel } = useBusinessLines();
  const m = t.booking.promo;
  const offLabel = (p: Promotion) => (p.discount_type === "PERCENT" ? m.percentOff({ n: p.percent_off ?? 0 }) : m.amountOff({ amount: fcfa(p.amount_off_minor ?? 0) }));
  const today = studioToday();
  const running = usePromotions().filter((p) => isRunningOn(p, today) && (!service || promotionCovers(p, service)));
  if (!running.length) return null;
  const name = (id: string) => services.find((s) => s.id === id)?.name;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: ease.petal }}
      className={clsx("space-y-2", className)}
      aria-label={m.aria}
      role="note"
    >
      {running.map((p) => (
        <div key={p.id} className="petal-sm flex items-start gap-3 border border-rose/25 bg-[linear-gradient(100deg,rgb(255_30_138/0.10),rgb(255_133_192/0.03)_60%,transparent)] px-4 py-3">
          <span aria-hidden className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-rose shadow-[0_0_10px_rgb(255_133_192/0.9)]" />
          <p className="text-small leading-relaxed text-pearl">
            <span className="font-display text-base text-rose">{p.name}</span>{" "}
            <span className="text-pearl/90">
              {m.offOn({ off: offLabel(p), what: service ? m.thisTreatment : scopeLabel(p, name, locale, lineLabel) })}
              {p.ends_on === today ? m.todayOnly : m.until({ date: dayMonth(p.ends_on, locale) })}.
            </span>
            {p.description ? <span className="block text-micro text-ash">{p.description}</span> : null}
          </p>
        </div>
      ))}
    </motion.div>
  );
}
