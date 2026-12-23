"use client";

import clsx from "clsx";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { MaskedHeading, Reveal } from "@/components/home/Reveal";
import { stagger } from "@/components/home/stagger";
import { ButtonLink } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";

import { lineName, type BusinessLine } from "@/lib/businessLines";
import { useBusinessLines } from "@/lib/useBusinessLines";

import { categoryOf, NON_LINE_CATEGORIES, REEL_CATEGORIES, type ReelCategory, type ReelItem } from "./reel/reel";
import { ReelMedia } from "./reel/ReelMedia";

type Filter = ReelCategory | "ALL";

/** Each petal settles at its own slight angle, so the stack reads as a hand-laid fan, not a grid. */
const REST_ANGLE = [-3, 2.5, -1.5, 3.2, -2.4, 1.6];
/** How far the reel has to be scrolled before the last petal lands; the rest is a short hold. */
const LAND_AT = 0.86;
/** Scroll distance per petal, in small-viewport heights. */
const STEP_SVH = 68;
const NAV_PX = 64;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** easeOutCubic: the petal does most of its travel early and then settles slowly (lotus physics). */
const settle = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/**
 * "See the work": the studio's own photos and short films, one per treatment, from SERVICE_REEL.
 *
 * Motion (the "petal deck"): the reel pins in a sticky stage, and scrolling deals the pieces onto it one
 * by one. Each piece swings up from a stem below the stage, opening out of a narrow bud (clip-path) into
 * the petal-cornered card, and settles at its own slight angle on top of the last; the earlier ones sink
 * back, fan out and dim behind it. The caption panel beside it swaps with each piece.
 *
 * The server renders a plain, fully visible reel (scroll-snapped on phones, a grid on desktop) with
 * every title and caption. After hydration, visitors without reduced motion get the deck instead.
 */
/**
 * Categories follow the business lines: their own names and "Book ..." labels, in the admin's order.
 * `known` lists every token a slot key may carry; `live` the ones the site shows today.
 */
function useReelCategories(initial?: BusinessLine[]) {
  const { t, locale } = useT();
  const R = t.home.reel;
  const { lines } = useBusinessLines({ initial });
  return useMemo(() => {
    const builtIn = R.categories as Record<string, { label: string; book: string } | undefined>;
    // System lines always count as switched on.
    const lineCodes = (lines ?? []).filter((l) => l.is_active || l.is_system).map((l) => l.code);
    const known = [...new Set([...lineCodes, ...REEL_CATEGORIES, ...Object.keys(t.common.disciplines)])];
    const live = new Set([...(lines ? lineCodes : known), ...NON_LINE_CATEGORIES]);
    const meta = (c: ReelCategory | null) => {
      if (!c) return null;
      const line = lines?.find((l) => l.code === c);
      if (line) {
        const label = lineName(line, locale);
        return { label, book: builtIn[c]?.book ?? R.bookLine({ name: label.toLowerCase() }) };
      }
      return builtIn[c] ?? null;
    };
    const order = [...lineCodes, ...REEL_CATEGORIES.filter((c) => !lineCodes.includes(c))];
    return { known, live, meta, order, of: (slotKey: string) => categoryOf(slotKey, known) };
  }, [lines, locale, R, t]);
}

export function ServiceReel({ items: allItems, lines }: { items: ReelItem[]; lines?: BusinessLine[] }) {
  const reduce = useReducedMotion();
  const { t } = useT();
  const R = t.home.reel;
  const cats = useReelCategories(lines);
  // A switched-off business line takes its showcase pieces off the site with it.
  const items = useMemo(() => allItems.filter((it) => {
    const c = cats.of(it.slot_key);
    return !c || cats.live.has(c);
  }), [allItems, cats]);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [deck, setDeck] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const deckWrap = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    setDeck(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const mq = window.matchMedia("(min-width: 768px)");
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const tabs = useMemo(() => {
    const present = cats.order.filter((c) => cats.meta(c) && items.some((it) => cats.of(it.slot_key) === c));
    return [{ key: "ALL" as Filter, label: R.all, count: items.length }, ...present.map((c) => ({ key: c as Filter, label: cats.meta(c)!.label, count: items.filter((it) => cats.of(it.slot_key) === c).length }))];
  }, [items, R, cats]);

  if (!items.length) return null;
  const shown = filter === "ALL" ? items : items.filter((it) => cats.of(it.slot_key) === filter);

  const choose = (f: Filter) => {
    setFilter(f);
    // Inside the pinned deck, a new filter starts again from its first piece.
    const top = deckWrap.current?.getBoundingClientRect().top;
    if (deck && top !== undefined && top < NAV_PX) {
      window.scrollTo({ top: window.scrollY + top - NAV_PX, behavior: reduce ? "auto" : "smooth" });
    }
  };

  const pills = tabs.length > 2 ? <Pills tabs={tabs} value={filter} onChange={choose} reduce={!!reduce} /> : null;

  return (
    <section aria-labelledby="reel-heading" className="relative">
      <Reveal className="mb-6 max-w-xl md:mb-2">
        <p className="rv-rise text-small text-rose">{R.eyebrow}</p>
        <MaskedHeading id="reel-heading" className="mt-2">
          {R.title}
        </MaskedHeading>
        <p className="rv-rise mt-3 text-ash" style={stagger(1)}>
          {R.lede}
        </p>
      </Reveal>

      {deck && isDesktop ? (
        <div ref={deckWrap}>
          <PetalDeck key={filter} items={shown} pills={pills} />
        </div>
      ) : deck ? (
        <MobilePetalDeck key={filter} items={shown} pills={pills} />
      ) : (
        <>
          {pills ? <div className="mb-6">{pills}</div> : null}
          <ReelList items={shown} />
        </>
      )}
    </section>
  );
}

function Pills({
  tabs,
  value,
  onChange,
  reduce,
}: {
  tabs: { key: Filter; label: string; count: number }[];
  value: Filter;
  onChange: (f: Filter) => void;
  reduce: boolean;
}) {
  const { t } = useT();
  return (
    <div role="tablist" aria-label={t.home.reel.filterLabel} className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:flex-wrap md:px-0">
      {tabs.map((t) => {
        const active = value === t.key;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.key)}
            className={clsx(
              "relative isolate h-11 shrink-0 rounded-full border px-4 text-small transition-colors duration-200",
              active ? "border-transparent text-pearl" : "border-glass text-ash hover:border-glass-strong hover:text-pearl",
            )}
          >
            {active ? (
              <motion.span
                layoutId="reel-pill"
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34, mass: 0.7 }}
                className="absolute inset-0 -z-10 rounded-full bg-gradient-to-br from-magenta to-magenta-deep shadow-[0_8px_24px_-10px_rgb(255_30_138/0.9)]"
              />
            ) : null}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ mobile deck */

function MobilePetalDeck({ items, pills }: { items: ReelItem[]; pills: ReactNode }) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const { t } = useT();
  const R = t.home.reel;
  const cats = useReelCategories();
  const n = items.length;

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView || reduce || n < 2) return;
    const id = window.setInterval(() => {
      setActive((a) => (a + 1) % n);
    }, 5000);
    return () => window.clearInterval(id);
  }, [playing, inView, reduce, n]);

  const goTo = (i: number) => {
    setPlaying(false);
    setActive(((i % n) + n) % n);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    swipeStart.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!swipeStart.current) return;
    const dx = e.clientX - swipeStart.current.x;
    const dy = e.clientY - swipeStart.current.y;
    swipeStart.current = null;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
      goTo(dx < 0 ? active + 1 : active - 1);
    }
  };

  const item = items[active] ?? items[0]!;
  const meta = cats.meta(cats.of(item.slot_key));

  return (
    <div ref={rootRef} className="space-y-4">
      {pills ? <div>{pills}</div> : null}

      <div
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        style={{ touchAction: "pan-y" }}
        className="relative py-2"
      >
        <div aria-hidden className="pointer-events-none absolute inset-[8%_4%] rounded-full bg-[radial-gradient(closest-side,rgb(255_30_138/0.22),transparent)] blur-2xl" />
        <div className="relative mx-auto w-full max-w-[22rem]" style={{ aspectRatio: "4 / 5" }}>
          {items.map((it, i) => {
            const rest = REST_ANGLE[i % REST_ANGLE.length] ?? 0;
            const side = i % 2 ? 1 : -1;
            const depth = active - i;
            const isFuture = i > active;
            const isCurrent = i === active;
            const tx = isFuture ? side * 14 : -depth * side * 10;
            const ty = isFuture ? 48 : -depth * 6;
            const rot = isFuture ? side * 8 : rest - depth * side * 3;
            const scale = isFuture ? 0.94 : Math.max(0.84, 1 - depth * 0.045);
            const opacity = isFuture ? 0 : isCurrent ? 1 : Math.max(0.28, 1 - depth * 0.28);

            return (
              <div
                key={it.slot_key}
                style={{
                  zIndex: i + 1,
                  transform: `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg) scale(${scale})`,
                  opacity,
                }}
                className="absolute inset-0 overflow-hidden rounded-t-[46%] rounded-b-[1.5rem] border border-glass-strong bg-plum-deep shadow-[0_28px_60px_-24px_rgb(0_0_0/0.85)] transition-[transform,opacity] duration-500 ease-out will-change-[transform,opacity]"
              >
                <ReelMedia item={it} sizes="88vw" active={isCurrent} className="size-full" />
                <div
                  aria-hidden
                  className={clsx(
                    "pointer-events-none absolute inset-0 bg-obsidian transition-opacity duration-500",
                    isCurrent ? "opacity-0" : "opacity-55",
                  )}
                />
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center gap-3 text-micro text-ash">
          <span className="tabular-nums text-pearl">
            {String(active + 1).padStart(2, "0")}
            <span className="text-ash">{R.of({ n: String(n).padStart(2, "0") })}</span>
          </span>
          {n > 1 ? (
            <>
              <span className="flex items-center gap-1.5">
                {items.map((it, i) => (
                  <button
                    key={it.slot_key}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={R.show({ title: it.title ?? R.piece({ n: i + 1 }) })}
                    aria-current={i === active ? "true" : undefined}
                    className="relative grid h-11 w-6 place-items-center"
                  >
                    <span className={clsx("block h-1 w-full rounded-full transition-colors", i === active ? "bg-magenta" : "bg-glass-strong")} />
                  </button>
                ))}
              </span>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? "Pause slideshow" : "Play slideshow"}
                className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-full border border-glass text-ash hover:text-pearl"
              >
                {playing ? "❚❚" : "▶"}
              </button>
            </>
          ) : null}
        </div>

        <div className="relative mt-3 h-[10.5rem]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={item.slot_key}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.18 } }}
              transition={{ duration: 0.28 }}
            >
              {meta ? <p className="text-small text-rose">{meta.label}</p> : null}
              {item.title ? <h3 className="mt-1 line-clamp-2 text-[1.75rem] leading-tight">{item.title}</h3> : null}
              {item.caption ? <p className="mt-2 line-clamp-2 max-w-[40ch] text-small text-ash">{item.caption}</p> : null}
              <ButtonLink href="/services" className="mt-4">
                {meta?.book ?? R.bookNow}
              </ButtonLink>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ deck */

function PetalDeck({ items, pills }: { items: ReelItem[]; pills: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const n = items.length;
  const { scrollYProgress } = useScroll({ target: track, offset: [`start ${NAV_PX}px`, "end end"] });
  const raw = useTransform(scrollYProgress, (p) => clamp01(p / LAND_AT) * Math.max(0, n - 1));
  const pos = useSpring(raw, { stiffness: 190, damping: 30, mass: 0.35 });
  const [active, setActive] = useState(0);
  const { t } = useT();
  const R = t.home.reel;
  const cats = useReelCategories();
  useMotionValueEvent(pos, "change", (v) => {
    const i = Math.min(n - 1, Math.max(0, Math.round(v)));
    setActive((a) => (a === i ? a : i));
  });

  /** Ticks jump straight to a piece: scroll to where it has just landed. */
  const goTo = (i: number) => {
    const el = track.current;
    if (!el || n < 2) return;
    const top = el.getBoundingClientRect().top + window.scrollY - NAV_PX;
    const span = el.offsetHeight - (window.innerHeight - NAV_PX);
    window.scrollTo({ top: top + (i / (n - 1)) * LAND_AT * Math.max(0, span), behavior: "smooth" });
  };

  const item = items[active] ?? items[0]!;
  const meta = cats.meta(cats.of(item.slot_key));

  return (
    <div ref={track} className="reel-track relative -mx-5 px-5" style={{ "--reel-steps": Math.max(0, n - 1), "--reel-step": `${STEP_SVH}svh` } as CSSProperties}>
      <div className="reel-stage sticky top-16">
        {pills ? <div className="reel-area-pills min-w-0">{pills}</div> : null}

        <div className="reel-area-stage relative min-h-0">
          {/* a soft magenta light the petals land in */}
          <div aria-hidden className="pointer-events-none absolute inset-[8%_4%] rounded-full bg-[radial-gradient(closest-side,rgb(255_30_138/0.22),transparent)] blur-2xl" />
          <div className="relative mx-auto h-full max-h-[40rem] max-w-[88%] md:max-w-full" style={{ aspectRatio: "4 / 5" }}>
            {items.map((it, i) => (
              <DeckCard key={it.slot_key} item={it} index={i} pos={pos} active={i === active} />
            ))}
          </div>
        </div>

        <div className="reel-area-text min-w-0">
          <div className="flex items-center gap-3 text-micro text-ash">
            <span className="tabular-nums text-pearl">
              {String(active + 1).padStart(2, "0")}
              <span className="text-ash">{R.of({ n: String(n).padStart(2, "0") })}</span>
            </span>
            {n > 1 ? (
              <span className="flex items-center gap-1.5">
                {items.map((it, i) => (
                  <button
                    key={it.slot_key}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={R.show({ title: it.title ?? R.piece({ n: i + 1 }) })}
                    aria-current={i === active ? "true" : undefined}
                    className="group relative grid h-11 w-6 place-items-center"
                  >
                    <span className="block h-1 w-full rounded-full bg-glass-strong transition-colors group-hover:bg-ash/60" />
                    {i === active ? (
                      <motion.span layoutId="reel-tick" transition={transition.petal} className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-magenta" />
                    ) : null}
                  </button>
                ))}
              </span>
            ) : null}
          </div>

          <div className="relative mt-3 min-h-[8.5rem] md:mt-5 md:min-h-[13rem]" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={item.slot_key}
                initial={{ opacity: 0, y: 22, clipPath: "inset(0 0 100% 0)" }}
                animate={{ opacity: 1, y: 0, clipPath: "inset(0 0 -20% 0)" }}
                exit={{ opacity: 0, y: -14, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                {meta ? <p className="text-small text-rose">{meta.label}</p> : null}
                {item.title ? <h3 className="mt-1 line-clamp-2 text-[1.75rem] leading-tight md:text-display-s">{item.title}</h3> : null}
                {item.caption ? <p className="mt-2 line-clamp-2 max-w-[40ch] text-small text-ash md:mt-3 md:line-clamp-3 md:text-base">{item.caption}</p> : null}
                <ButtonLink href="/services" className="mt-4 md:mt-6">
                  {meta?.book ?? R.bookNow}
                </ButtonLink>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function DeckCard({ item, index, pos, active }: { item: ReelItem; index: number; pos: MotionValue<number>; active: boolean }) {
  const rest = REST_ANGLE[index % REST_ANGLE.length] ?? 0;
  const side = index % 2 ? 1 : -1;

  // d < 0: still arriving (d = -1 waiting at the stem, 0 landed); d > 0: buried under d newer petals.
  const rotate = useTransform(pos, (v) => {
    const d = v - index;
    if (d < 0) return lerp(rest + side * 18, rest, settle(d + 1));
    return rest - side * Math.min(d, 3) * 3.2;
  });
  const y = useTransform(pos, (v) => {
    const d = v - index;
    if (d < 0) return `${lerp(34, 0, settle(d + 1))}%`;
    return `${-Math.min(d, 3) * 4}%`;
  });
  const scale = useTransform(pos, (v) => {
    const d = v - index;
    if (d < 0) return lerp(0.82, 1, settle(d + 1));
    return 1 - Math.min(d, 3) * 0.06;
  });
  const opacity = useTransform(pos, (v) => {
    const d = v - index;
    if (d < 0) return clamp01((d + 1 - 0.14) / 0.26);
    return clamp01(1 - (d - 2.6) / 0.6);
  });
  // The bud: a narrow, rounded slit that opens out to the full petal card.
  const clipPath = useTransform(pos, (v) => {
    const d = v - index;
    const e = d < 0 ? settle(d + 1) : 1;
    const x = lerp(36, 0, e);
    const top = lerp(42, 0, e);
    const big = lerp(220, 28, e);
    const small = lerp(220, 4, e);
    return `inset(${top}% ${x}% 0% ${x}% round ${big}px ${small}px ${big}px ${small}px)`;
  });
  const dim = useTransform(pos, (v) => clamp01((v - index) * 0.32));
  const zoom = useTransform(pos, (v) => {
    const d = v - index;
    return d < 0 ? lerp(1.28, 1, settle(d + 1)) : 1 + Math.min(d, 1) * 0.04;
  });

  return (
    <motion.figure
      style={{ rotate, y, scale, opacity, clipPath, zIndex: index, transformOrigin: "50% 125%" }}
      className={clsx("absolute inset-0 overflow-hidden bg-charcoal will-change-transform", !active && "pointer-events-none")}
      inert={!active}
    >
      <motion.div style={{ scale: zoom }} className="absolute inset-0">
        <ReelMedia item={item} active={active} sizes="(min-width: 768px) 44vw, 90vw" className="size-full" />
      </motion.div>
      <motion.div aria-hidden style={{ opacity: dim }} className="pointer-events-none absolute inset-0 bg-obsidian" />
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-pearl/10 ring-inset" />
      <figcaption className="sr-only">
        {item.title}
        {item.caption ? `. ${item.caption}` : ""}
      </figcaption>
    </motion.figure>
  );
}

/* ------------------------------------------------------------------------------- list (SSR, reduced) */

function ReelList({ items }: { items: ReelItem[] }) {
  const { t } = useT();
  const R = t.home.reel;
  const cats = useReelCategories();
  return (
    <ul className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
      {items.map((it, i) => {
        const meta = cats.meta(cats.of(it.slot_key));
        return (
          <li key={it.slot_key} className="w-[78vw] max-w-80 shrink-0 snap-start md:w-auto md:max-w-none">
            <figure>
              <div className="petal relative aspect-[4/5] overflow-hidden border border-glass bg-charcoal">
                <ReelMedia item={it} sizes="(min-width: 768px) 33vw, 78vw" className="size-full" />
              </div>
              <figcaption className="mt-4">
                {meta ? <span className="block text-small text-rose">{meta.label}</span> : null}
                {it.title ? <span className="mt-1 block font-display text-xl leading-snug text-pearl md:text-2xl">{it.title}</span> : null}
                {it.caption ? <span className="mt-1 block text-small text-ash">{it.caption}</span> : null}
              </figcaption>
            </figure>
            <ButtonLink href="/services" variant={i === 0 ? "primary" : "ghost"} className="mt-4">
              {meta?.book ?? R.bookNow}
            </ButtonLink>
          </li>
        );
      })}
    </ul>
  );
}
