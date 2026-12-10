"use client";

import clsx from "clsx";
import { AnimatePresence, LayoutGroup, animate, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

import { mediaUrl } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n";
import { ease } from "@/lib/motion";
import type { Addon, ServiceOptions } from "@/lib/types";

import { choosePrompt, type ChoiceRules, type OptionGroupWithChoices, type Selection } from "./options";

/** Shared spring for the "chosen" indicator gliding between choices. Damped: it settles, it doesn't bounce. */
const glide = { type: "spring", stiffness: 420, damping: 36, mass: 0.8 } as const;

export type PickerHighlight = { groupId: string; nonce: number } | null;

function priceDelta(t: Messages, a: Addon, each = false): string {
  const parts: string[] = [a.price_minor ? `+${fcfa(a.price_minor)}${each ? t.booking.picker.each : ""}` : t.booking.picker.included];
  if (a.additional_duration_mins) parts.push(`+${a.additional_duration_mins} min`);
  return parts.join(", ");
}

/**
 * Treatment options, one block per group: pick-one groups as petal pills (or photo cards for designs)
 * with a gliding indicator, pick-any groups as toggle chips with a quantity stepper, then extras.
 */
export function OptionPicker({
  options,
  value,
  onChange,
  highlight = null,
  variant = "site",
  idPrefix = "opt",
  rules,
}: {
  options: ServiceOptions;
  value: Selection;
  onChange: (next: Selection) => void;
  highlight?: PickerHighlight;
  variant?: "site" | "desk";
  idPrefix?: string;
  /** Choice rules: blocked choices carry their reason, others a hint about what they need. */
  rules?: ChoiceRules;
}) {
  const blocked = (a: Addon) => rules?.disabled[a.id] ?? null;
  const hint = (a: Addon) => rules?.hints[a.id] ?? null;
  const reduce = useReducedMotion();
  const { t, locale } = useT();
  const desk = variant === "desk";

  const setSingle = (g: OptionGroupWithChoices, a: Addon) => {
    const next = { ...value };
    const wasOn = (next[a.id] ?? 0) > 0;
    for (const o of g.options) delete next[o.id];
    // Optional pick-one groups can be cleared by tapping the choice again.
    if (!wasOn || g.is_required) next[a.id] = 1;
    onChange(next);
  };
  const setQty = (a: Addon, qty: number) => {
    const next = { ...value };
    if (qty <= 0) delete next[a.id];
    else next[a.id] = Math.min(qty, Math.max(1, a.max_quantity ?? 1));
    onChange(next);
  };

  return (
    <LayoutGroup id={idPrefix}>
      <div className={clsx(desk ? "space-y-6" : "space-y-8")}>
        {options.groups.map((g) => {
          const chosen = g.options.filter((a) => (value[a.id] ?? 0) > 0);
          const lit = highlight?.groupId === g.id;
          const withPhotos = g.selection_mode === "SINGLE" && g.options.some((a) => a.image_url);
          return (
            <section key={g.id} data-option-group={g.id} aria-labelledby={`${idPrefix}-${g.id}-title`} className="relative scroll-mt-6">
              {lit ? (
                <motion.span
                  key={highlight?.nonce}
                  aria-hidden
                  className="pointer-events-none absolute -inset-3 rounded-[1.5rem] border border-rose/70 bg-rose/[0.06]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: reduce ? 1 : [0, 1, 0.55, 1, 0] }}
                  transition={{ duration: reduce ? 0 : 2.2, ease: "easeInOut" }}
                />
              ) : null}
              <div className="relative mb-3 flex items-baseline justify-between gap-3">
                <h3 id={`${idPrefix}-${g.id}-title`} className={clsx(desk ? "font-sans text-small font-medium text-pearl" : "text-xl leading-tight")}>
                  {g.name}
                </h3>
                <span className="shrink-0 text-micro">
                  {g.is_required && !chosen.length ? (
                    <span className={clsx("transition-colors", lit ? "text-magenta" : "text-rose")}>{choosePrompt(g.name, locale)}</span>
                  ) : g.selection_mode === "SINGLE" && chosen[0] ? (
                    <span className="text-ash">{chosen[0].name}</span>
                  ) : !g.is_required ? (
                    <span className="text-ash/70">{g.selection_mode === "MULTI" ? t.booking.picker.pickAny : t.booking.picker.optional}</span>
                  ) : null}
                </span>
              </div>
              {g.description ? <p className="relative -mt-1.5 mb-3.5 text-small text-ash">{g.description}</p> : null}
              {rules?.unmet
                .filter((u) => u.groupId === g.id)
                .map((u) => (
                  <p key={u.addon.id} className="relative -mt-1 mb-3 text-micro text-rose" role="status">
                    {u.message}.
                  </p>
                ))}

              {g.selection_mode === "SINGLE" ? (
                withPhotos ? (
                  <div role="radiogroup" aria-labelledby={`${idPrefix}-${g.id}-title`} className={clsx("scrollbar-none relative flex gap-3 overflow-x-auto pt-1.5 pb-2 sm:grid sm:grid-cols-5 sm:overflow-visible", !desk && "-mx-6 px-6 sm:mx-0 sm:px-0")}>
                    {g.options.map((a) => (
                      <PhotoCard key={a.id} a={a} on={(value[a.id] ?? 0) > 0} blocked={blocked(a)} hint={hint(a)} layoutId={`${idPrefix}-${g.id}-on`} reduce={Boolean(reduce)} onPick={() => setSingle(g, a)} />
                    ))}
                  </div>
                ) : (
                  <div role="radiogroup" aria-labelledby={`${idPrefix}-${g.id}-title`} className="relative flex flex-wrap gap-2">
                    {g.options.map((a) => {
                      const on = (value[a.id] ?? 0) > 0;
                      const why = blocked(a);
                      const needs = hint(a);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          aria-disabled={Boolean(why)}
                          disabled={Boolean(why)}
                          title={why ?? needs ?? undefined}
                          onClick={() => setSingle(g, a)}
                          className={clsx(
                            "petal-sm relative min-w-[6.5rem] border px-4 py-2.5 text-left transition-colors duration-200",
                            on ? "border-transparent" : why ? "cursor-not-allowed border-dashed border-glass opacity-55" : "border-glass hover:border-glass-strong",
                          )}
                        >
                          {on ? (
                            <motion.span
                              layoutId={`${idPrefix}-${g.id}-on`}
                              transition={reduce ? { duration: 0 } : glide}
                              className="petal-sm absolute inset-0 bg-gradient-to-br from-magenta to-magenta-deep shadow-[0_0_0_1px_rgb(255_133_192/0.45),0_10px_26px_-12px_rgb(255_30_138/0.9)]"
                            />
                          ) : null}
                          <span className={clsx("relative block text-small", on ? "text-pearl" : "text-pearl/90")}>{a.name}</span>
                          <span className={clsx("relative block text-micro tabular-nums", on ? "text-pearl/80" : "text-ash")}>{priceDelta(t, a)}</span>
                          {why || (needs && !on) ? (
                            <span className={clsx("relative block max-w-[11rem] text-micro leading-snug", why ? "text-ash" : "text-rose/90")}>{why ?? needs}</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="relative flex flex-wrap gap-2">
                  {g.options.map((a) => (
                    <Chip key={a.id} a={a} qty={value[a.id] ?? 0} blocked={blocked(a)} hint={hint(a)} onQty={(q) => setQty(a, q)} reduce={Boolean(reduce)} />
                  ))}
                </div>
              )}
              {g.selection_mode === "SINGLE" && chosen[0]?.description && !withPhotos ? (
                <p className="relative mt-2.5 text-micro text-ash">{chosen[0].description}</p>
              ) : null}
            </section>
          );
        })}

        {options.extras.length ? (
          <fieldset>
            <legend className="mb-3 text-small text-ash">{options.groups.length ? t.booking.picker.anythingElse : t.booking.picker.addToTreatment}</legend>
            <div className="flex flex-wrap gap-2">
              {options.extras.map((a) => (
                <Chip key={a.id} a={a} qty={value[a.id] ?? 0} blocked={blocked(a)} hint={hint(a)} onQty={(q) => setQty(a, q)} reduce={Boolean(reduce)} />
              ))}
            </div>
          </fieldset>
        ) : null}
      </div>
    </LayoutGroup>
  );
}

function PhotoCard({ a, on, blocked, hint, layoutId, reduce, onPick }: { a: Addon; on: boolean; blocked: string | null; hint: string | null; layoutId: string; reduce: boolean; onPick: () => void }) {
  const src = mediaUrl(a.image_url);
  const { t } = useT();
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-disabled={Boolean(blocked)}
      disabled={Boolean(blocked)}
      title={blocked ?? hint ?? undefined}
      onClick={onPick}
      className={clsx("group relative flex w-[7.25rem] shrink-0 flex-col self-start text-left sm:w-auto", blocked && "cursor-not-allowed opacity-50 grayscale-[0.6]")}
    >
      <span className="petal-sm relative block aspect-[4/5] overflow-hidden bg-charcoal-2">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" loading="lazy" className={clsx("size-full object-cover transition-transform duration-700 ease-petal", on ? "scale-[1.06]" : "group-hover:scale-[1.03]")} />
        ) : (
          <span aria-hidden className="flex size-full items-center justify-center bg-[radial-gradient(120%_90%_at_30%_10%,rgb(255_133_192/0.22),transparent_60%),linear-gradient(160deg,#2a2330,#18161a)]">
            <span className="font-display text-3xl text-rose/80">{a.name.slice(0, 1)}</span>
          </span>
        )}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-obsidian/70 to-transparent" />
      </span>
      {on ? (
        <motion.span
          layoutId={layoutId}
          transition={reduce ? { duration: 0 } : glide}
          aria-hidden
          className="petal-sm pointer-events-none absolute inset-x-0 top-0 aspect-[4/5] ring-2 ring-magenta shadow-[0_12px_30px_-12px_rgb(255_30_138/0.9)]"
        />
      ) : null}
      <AnimatePresence>
        {on ? (
          <motion.span
            initial={reduce ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.3, ease: ease.petal }}
            aria-hidden
            className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-magenta text-pearl shadow-lg"
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
          </motion.span>
        ) : null}
      </AnimatePresence>
      <span className={clsx("mt-2 block text-small leading-snug", on ? "text-pearl" : "text-pearl/85")}>{a.name}</span>
      <span className="block text-micro text-ash tabular-nums">{a.price_minor ? `+${fcfa(a.price_minor)}` : t.booking.picker.included}</span>
      {a.additional_duration_mins ? <span className="block text-micro text-ash/70 tabular-nums">+{a.additional_duration_mins} min</span> : null}
      {blocked || (hint && !on) ? <span className={clsx("mt-0.5 block text-micro leading-snug", blocked ? "text-ash" : "text-rose/90")}>{blocked ?? hint}</span> : null}
    </button>
  );
}

function Chip({ a, qty, blocked, hint, onQty, reduce }: { a: Addon; qty: number; blocked: string | null; hint: string | null; onQty: (q: number) => void; reduce: boolean }) {
  const { t } = useT();
  const on = qty > 0;
  const max = Math.max(1, a.max_quantity ?? 1);
  const stepper = on && max > 1;
  return (
    <motion.div
      layout={reduce ? false : "position"}
      transition={{ duration: 0.35, ease: ease.petal }}
      className={clsx(
        "flex items-center overflow-hidden rounded-[1.35rem] border transition-colors duration-200",
        on ? "border-magenta bg-magenta/15" : blocked ? "cursor-not-allowed border-dashed border-glass opacity-55" : "border-glass hover:border-glass-strong",
      )}
    >
      <button
        type="button"
        aria-pressed={on}
        disabled={Boolean(blocked) && !on}
        title={blocked ?? hint ?? undefined}
        onClick={() => onQty(on ? 0 : 1)}
        className="flex items-center gap-2.5 py-2 pr-4 pl-3.5 text-left text-small disabled:cursor-not-allowed"
      >
        <span
          aria-hidden
          className={clsx("flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors", on ? "border-magenta bg-magenta" : "border-ash/50")}
        >
          {on ? (
            <svg viewBox="0 0 16 16" className="size-2.5 text-pearl" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
          ) : null}
        </span>
        <span className="min-w-0">
          <span className={clsx("block leading-snug", on ? "text-pearl" : "text-pearl/85")}>{a.name}</span>
          <span className="block text-micro text-ash tabular-nums">{priceDelta(t, a, max > 1)}</span>
          {blocked || (hint && !on) ? <span className={clsx("block text-micro leading-snug", blocked ? "text-ash" : "text-rose/90")}>{blocked ?? hint}</span> : null}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {stepper ? (
          <motion.span
            initial={reduce ? false : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.12 } }}
            transition={{ duration: 0.3, ease: ease.petal }}
            className="mr-1.5 flex shrink-0 items-center gap-0.5 rounded-full bg-obsidian/60 p-0.5"
          >
            <button type="button" aria-label={t.booking.picker.oneFewer({ name: a.name })} onClick={() => onQty(qty - 1)} className="flex size-7 items-center justify-center rounded-full text-pearl hover:bg-glass-strong">
              −
            </button>
            <span className="w-6 text-center text-small tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              aria-label={t.booking.picker.oneMore({ name: a.name })}
              disabled={qty >= max}
              onClick={() => onQty(qty + 1)}
              className="flex size-7 items-center justify-center rounded-full text-pearl hover:bg-glass-strong disabled:opacity-30"
            >
              +
            </button>
          </motion.span>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

/** A number that glides to its new value (price and minutes in the header). */
export function MorphNumber({ value, format, step = 1 }: { value: number; format: (n: number) => string; step?: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  // React renders the first value only; later values are written by the tween so React never fights it.
  const initial = useRef(format(value)).current;
  const fmt = useRef(format);
  fmt.current = format;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce || shown.current === value) {
      shown.current = value;
      el.textContent = fmt.current(value);
      return;
    }
    const controls = animate(shown.current, value, {
      duration: 0.7,
      ease: ease.petal,
      onUpdate: (v) => {
        shown.current = v;
        el.textContent = fmt.current(Math.round(v / step) * step);
      },
      onComplete: () => {
        shown.current = value;
        el.textContent = fmt.current(value);
      },
    });
    return () => controls.stop();
  }, [value, reduce, step]);

  return (
    <span ref={ref} className="tabular-nums">
      {initial}
    </span>
  );
}
