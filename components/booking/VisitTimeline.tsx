"use client";

import clsx from "clsx";
import { motion, useReducedMotion } from "framer-motion";

import { useT } from "@/lib/i18n/client";
import { ease } from "@/lib/motion";

export type TimelineLeg = { name: string; startUtc: string; endUtc: string };

const mins = (a: string, b: string) => Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 60_000));

/**
 * The visit at a glance: a proportional bar (one segment per treatment, then the room reset) and the
 * running order, e.g. "09:00 Gel manicure, 10:00 Lash set, done 11:30".
 */
export function VisitTimeline({ legs, bufferMins, variant = "site" }: { legs: TimelineLeg[]; bufferMins: number; variant?: "site" | "desk" }) {
  const reduce = useReducedMotion();
  const { t, fmt } = useT();
  if (!legs.length) return null;
  const end = legs[legs.length - 1]!.endUtc;
  const spoken = t.booking.timeline.spoken({ steps: legs.map((l) => `${fmt.time(l.startUtc)} ${l.name}`), end: fmt.time(end) });

  return (
    <figure aria-label={spoken} className="m-0">
      <div className="flex h-2 gap-[3px] overflow-hidden rounded-full" aria-hidden>
        {legs.map((l, i) => (
          <motion.span
            key={`${l.startUtc}-${i}`}
            className={clsx(
              "h-full origin-left rounded-full",
              i % 2 === 0 ? "bg-gradient-to-r from-magenta to-magenta-deep" : "bg-gradient-to-r from-rose to-[#ff5fae]",
            )}
            style={{ flex: mins(l.startUtc, l.endUtc) }}
            initial={reduce ? false : { scaleX: 0, opacity: 0.4 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.55, delay: reduce ? 0 : i * 0.12, ease: ease.petal }}
          />
        ))}
        {bufferMins ? (
          <span className="h-full rounded-full bg-[repeating-linear-gradient(135deg,rgb(255_133_192/0.55)_0_4px,transparent_4px_8px)]" style={{ flex: bufferMins }} />
        ) : null}
      </div>
      <ol className={clsx("mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5", variant === "desk" ? "text-small" : "text-small")} aria-hidden>
        {legs.map((l, i) => (
          <li key={`${l.startUtc}-${i}`} className="flex items-center gap-2">
            <span className="flex items-baseline gap-1.5">
              <span className={clsx("tabular-nums", i % 2 === 0 ? "text-magenta" : "text-rose")}>{fmt.time(l.startUtc)}</span>
              <span className="text-pearl">{l.name}</span>
            </span>
            <Chevron />
          </li>
        ))}
        <li className="text-ash">
          {t.booking.timeline.done} <span className="tabular-nums text-pearl">{fmt.time(end)}</span>
        </li>
      </ol>
    </figure>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" className="size-3 shrink-0 text-ash/60" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 3.5l4.5 4.5L6 12.5" />
    </svg>
  );
}
