"use client";

import clsx from "clsx";

import { OpenToday, OpeningHoursList } from "@/components/OpeningHours";
import { useT } from "@/lib/i18n/client";

/** How to collect a paid shop order at the studio. Hours come from the API, like the booking calendar. */
export function PickupDetails({ orderNumber, className }: { orderNumber: string | null; className?: string }) {
  const { t } = useT();
  const m = t.checkout.pickup;
  return (
    <section aria-labelledby="pickup-title" className={clsx("petal-sm border border-glass bg-charcoal-2 p-5 md:p-6", className)}>
      <h2 id="pickup-title" className="font-display text-xl">
        {m.title}
      </h2>
      <p className="mt-1 text-small text-pearl">{m.address}</p>
      <ol className="mt-4 space-y-2 text-small text-ash">
        <li className="flex gap-3">
          <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-rose/60 text-micro text-rose">
            1
          </span>
          <span>{m.step1}</span>
        </li>
        <li className="flex gap-3">
          <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-rose/60 text-micro text-rose">
            2
          </span>
          <span>
            {m.step2Before}
            {orderNumber ? (
              <>
                {" "}
                <span className="font-medium whitespace-nowrap text-pearl tabular-nums">{orderNumber}</span>
              </>
            ) : null}{" "}
            {m.step2After}
          </span>
        </li>
      </ol>
      <div className="mt-5 border-t border-glass pt-4 text-small">
        <OpenToday className="text-pearl" />
        <OpeningHoursList className="mt-2 text-ash" />
      </div>
    </section>
  );
}
