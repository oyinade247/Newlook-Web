"use client";

import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useMemo, useState } from "react";

import { MaskedHeading, Reveal } from "@/components/home/Reveal";
import { stagger } from "@/components/home/stagger";
import { SlotPhoto } from "@/components/home/SlotPhoto";
import { LotusMark } from "@/components/LotusMark";
import { ButtonLink } from "@/components/ui";
import { lineName, type BusinessLine } from "@/lib/businessLines";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";
import type { CmsSlot } from "@/lib/types";
import { useBusinessLines } from "@/lib/useBusinessLines";

/** Group tokens in tab order; their labels live in `t.home.lookbook.groups` (business lines use their own name). */
const DISCIPLINES = ["NAILS", "SPA", "LASHES", "PIERCING", "RETAIL"];
/** Groups that are not business lines, so switching a line off never hides them. */
const NON_LINE_GROUPS = new Set(["RETAIL", "STUDIO"]);

/**
 * The discipline lives in the slot key (GALLERY_NAILS_2, GALLERY_SPA_1...), so admin-added slots group themselves.
 * Business line codes may hold "_", so the longest line code the key starts with wins.
 */
function disciplineOf(slot: CmsSlot, lineCodes: readonly string[] = []): string {
  const key = slot.slot_key.toUpperCase();
  let best: string | null = null;
  for (const c of lineCodes) if (key.startsWith(`GALLERY_${c}_`) && (!best || c.length > best.length)) best = c;
  return best ?? DISCIPLINES.find((d) => key.split("_").includes(d)) ?? "STUDIO";
}

/** Tile rhythm: a feature photo, then squares, with a wide frame every so often. */
function tileClass(i: number, total: number) {
  if (total <= 2) return "col-span-2 row-span-2";
  if (i === 0) return "col-span-2 row-span-2";
  if (total === 3) return "col-span-1 row-span-2";
  if (i % 5 === 3) return "col-span-2 row-span-1";
  return "col-span-1 row-span-1";
}

/**
 * The lookbook: every LOOKBOOK_GALLERY slot from the CMS in display order, with title and caption,
 * filterable by discipline. Motion: on first scroll each frame opens like a lens iris (CSS, see
 * globals.css .rv-iris); switching discipline re-flows the grid with a layout animation.
 */
export function Lookbook({ slots: allSlots, lines: initialLines }: { slots: CmsSlot[]; lines?: BusinessLine[] }) {
  const reduce = useReducedMotion();
  const { t: m, locale } = useT();
  const L = m.home.lookbook;
  const { lines } = useBusinessLines({ initial: initialLines });
  const [filter, setFilter] = useState<string>("ALL");
  const [broken, setBroken] = useState<Set<string>>(new Set());

  // A switched-off business line takes its lookbook pieces off the site with it (system lines always count as on).
  const { slots, groupOf, labelOf } = useMemo(() => {
    const live = (lines ?? []).filter((l) => l.is_active || l.is_system);
    const codes = live.map((l) => l.code);
    const lineTokens = new Set([...codes, ...Object.keys(m.common.disciplines), ...DISCIPLINES].filter((c) => !NON_LINE_GROUPS.has(c)));
    const groupOf = (slot: CmsSlot) => disciplineOf(slot, codes);
    const labelOf = (token: string) => {
      const line = live.find((l) => l.code === token);
      return line ? lineName(line, locale) : (L.groups[token] ?? L.groups.STUDIO ?? token);
    };
    const visible = lines ? allSlots.filter((s) => {
      const g = groupOf(s);
      return !lineTokens.has(g) || codes.includes(g);
    }) : allSlots;
    return { slots: visible, groupOf, labelOf };
  }, [allSlots, lines, locale, L, m]);

  const groups = useMemo(() => {
    const seen = new Map<string, number>();
    for (const s of slots) seen.set(groupOf(s), (seen.get(groupOf(s)) ?? 0) + 1);
    const rank = (t: string) => {
      const i = DISCIPLINES.indexOf(t);
      return i < 0 ? 99 : i;
    };
    return [...seen.entries()]
      .sort((a, b) => rank(a[0]) - rank(b[0]))
      .map(([token, count]) => ({ token, count }));
  }, [slots, groupOf]);

  if (!slots.length) return null;
  const shown = filter === "ALL" ? slots : slots.filter((s) => groupOf(s) === filter);
  const tabs = [{ token: "ALL", label: L.all, count: slots.length }, ...groups.map((g) => ({ ...g, label: labelOf(g.token) }))];

  return (
    <section aria-labelledby="lookbook-heading">
      <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl">
          <p className="rv-rise text-small text-rose">{L.eyebrow}</p>
          <MaskedHeading id="lookbook-heading" className="mt-2">
            {L.title}
          </MaskedHeading>
          <p className="rv-rise mt-3 text-ash" style={stagger(1)}>
            {L.lede}
          </p>
        </div>
        <div className="rv-rise hidden md:block" style={stagger(2)}>
          <ButtonLink href="/services" size="lg">
            {L.bookNow}
          </ButtonLink>
        </div>
      </Reveal>

      {groups.length > 1 ? (
        <div role="tablist" aria-label={L.filterLabel} className="scrollbar-none -mx-5 mb-6 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
          {tabs.map((t) => {
            const active = filter === t.token;
            return (
              <button
                key={t.token}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="lookbook-grid"
                onClick={() => setFilter(t.token)}
                className={clsx(
                  "relative isolate h-11 shrink-0 rounded-full border px-5 text-small transition-colors duration-200",
                  active ? "border-transparent text-pearl" : "border-glass text-ash hover:border-glass-strong hover:text-pearl",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="lookbook-pill"
                    transition={reduce ? { duration: 0 } : transition.petal}
                    className="absolute inset-0 -z-10 rounded-full bg-gradient-to-br from-magenta to-magenta-deep shadow-[0_8px_24px_-10px_rgb(255_30_138/0.9)]"
                  />
                ) : null}
                <span className="relative">
                  {t.label} <span className={clsx("tabular-nums", active ? "text-pearl/80" : "text-ash/70")}>{t.count}</span>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      <Reveal threshold={0.08}>
        <ul
          id="lookbook-grid"
          role="tabpanel"
          className="grid auto-rows-[13.5rem] grid-cols-2 gap-3 [grid-auto-flow:dense] md:auto-rows-[15rem] md:grid-cols-4 md:gap-4"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {shown.map((s, i) => (
              <motion.li
                key={s.slot_key}
                layout={!reduce}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96, transition: transition.exit }}
                transition={reduce ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className={clsx(tileClass(i, shown.length))}
              >
                <figure
                  style={stagger(Math.min(i, 6))}
                  className="rv-iris rv-item group petal relative size-full overflow-hidden border border-glass bg-charcoal"
                >
                  <div className="rv-iris-img absolute inset-0">
                    <SlotPhoto
                      slot={s}
                      sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
                      className="size-full"
                      imgClassName="transition-transform duration-1000 ease-petal group-hover:scale-[1.05]"
                      onFail={() => setBroken((b) => new Set(b).add(s.slot_key))}
                      fallback={
                        <div className="grid size-full place-items-center bg-[radial-gradient(90%_80%_at_25%_20%,rgb(255_30_138/0.34),transparent_62%),linear-gradient(160deg,#221f25,#0e0d0f)]">
                          <LotusMark size={i === 0 ? 120 : 64} className="opacity-60" title="" />
                        </div>
                      }
                    />
                  </div>
                  <figcaption
                    className={clsx(
                      "absolute inset-x-0 bottom-0 bg-gradient-to-t from-obsidian/95 via-obsidian/60 to-transparent p-3 pt-12 md:p-5 md:pt-16",
                      broken.has(s.slot_key) && "from-obsidian/70",
                    )}
                  >
                    <span className="text-micro text-rose">{labelOf(groupOf(s))}</span>
                    {s.title ? (
                      <span className={clsx("mt-0.5 block font-display leading-snug text-pearl", i === 0 ? "text-xl md:text-display-s" : "text-base md:text-lg")}>
                        {s.title}
                      </span>
                    ) : null}
                    {s.caption ? (
                      <span
                        className={clsx(
                          "mt-1 text-small leading-snug text-pearl/75",
                          i === 0 ? "line-clamp-3" : "line-clamp-2 text-micro md:text-small",
                        )}
                      >
                        {s.caption}
                      </span>
                    ) : null}
                  </figcaption>
                </figure>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </Reveal>

      <div className="petal-sm glass mt-6 flex flex-col items-start justify-between gap-4 p-5 md:flex-row md:items-center md:p-6">
        <p className="max-w-[56ch] text-pearl/90">
          <span className="font-display text-lg text-pearl">{L.loveTitle}</span>{" "}
          <span className="text-ash">{L.loveText}</span>
        </p>
        <div className="flex shrink-0 items-center gap-4">
          <ButtonLink href="/services">{L.bookNow}</ButtonLink>
          <Link href="/services" className="text-small text-magenta hover:text-rose">
            {L.fullMenu}
          </Link>
        </div>
      </div>
    </section>
  );
}
