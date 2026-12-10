"use client";

import clsx from "clsx";
import type { ReactNode } from "react";

import { useAdminT } from "@/lib/i18n/admin/client";

/** Filled vs capacity, same look as the site's cohort rows. Always paired with words. */
export function SeatMeter({ filled, capacity, held = 0 }: { filled: number; capacity: number; held?: number }) {
  const { a } = useAdminT();
  const pct = capacity > 0 ? Math.min(100, (filled / capacity) * 100) : 0;
  const heldPct = capacity > 0 ? Math.min(100 - pct, (held / capacity) * 100) : 0;
  return (
    <div className="min-w-[8rem]">
      <div
        className="flex h-1.5 overflow-hidden rounded-full bg-glass-strong"
        role="meter"
        aria-label={a.academy.seats.aria}
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={filled + held}
      >
        <div className="h-full bg-gradient-to-r from-rose to-magenta" style={{ width: `${pct}%` }} />
        {heldPct > 0 ? <div className="h-full bg-rose/40" style={{ width: `${heldPct}%` }} /> : null}
      </div>
      <p className="mt-1.5 text-micro text-ash tabular-nums">
        {a.academy.seats.enrolled({ filled, capacity })}
        {held ? a.academy.seats.onHold({ held }) : ""}
      </p>
    </div>
  );
}

/** Pick one from a small set (pills, per DESIGN.md). Exposes aria-pressed on each option. */
export function PillGroup<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; title?: string }[];
  label: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-magenta",
            size === "sm" ? "px-3 py-1 text-micro" : "px-3.5 py-1.5 text-small",
            value === o.value ? "border-magenta/70 bg-magenta/12 text-pearl" : "border-glass text-ash hover:border-glass-strong hover:text-pearl",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A small titled group inside a long form. */
export function FormGroup({ title, description, children, actions }: { title: string; description?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t border-glass pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <legend className="font-display text-lg">{title}</legend>
          {description ? <p className="mt-0.5 text-micro text-ash">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </fieldset>
  );
}

export function Note({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "attention" }) {
  return (
    <div className={clsx("petal-sm border px-4 py-3 text-small", tone === "attention" ? "border-magenta/40 bg-magenta/8" : "border-glass bg-charcoal-2 text-ash")}>
      {children}
    </div>
  );
}
