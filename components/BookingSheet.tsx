"use client";

import clsx from "clsx";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AuthForm } from "@/components/AuthForm";
import { MorphNumber, OptionPicker, type PickerHighlight } from "@/components/booking/OptionPicker";
import {
  addonIdsFor,
  addonTotals,
  andList,
  choiceRules,
  choosePrompt,
  chosenAddons as pickAddons,
  fetchServiceOptions,
  missingGroups,
  optionsSummary,
  selectionFrom,
  visitBlockReason,
  visitProblems,
  type Selection,
} from "@/components/booking/options";
import { PromoBanner } from "@/components/booking/PromoBanner";
import { savingLabel, usePromotions } from "@/components/booking/promotions";
import { MAX_TREATMENTS_PER_VISIT, draftKey, fetchVisitAvailability, moveItem, studioDay, studioHHMM } from "@/components/booking/visit";
import { VisitTimeline } from "@/components/booking/VisitTimeline";
import { useAuth, useCart, type CartTreatment } from "@/components/providers";
import { Button, ErrorNote } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa, minutes, upcomingDays } from "@/lib/format";
import { orderCodes } from "@/lib/businessLines";
import { useT } from "@/lib/i18n/client";
import { useBusinessLines } from "@/lib/useBusinessLines";
import { riseChild, staggerParent, transition } from "@/lib/motion";
import { dayStatus, refreshOpeningHours, useOpeningHours } from "@/lib/openingHours";
import type { Addon, Service, ServiceOptions, VisitAvailability, VisitOption } from "@/lib/types";

/** Skeleton of the studio day in studio time: every 30 minutes from opening to the last half hour before closing (08:00 to 19:30
 *  when no hours are set). Every start the API offers is shown on top, including quarter hours when slot spacing is 15 minutes. */
const toMins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const toHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function dayGrid(open: string | null, close: string | null): string[] {
  const from = Math.ceil((open ? toMins(open) : 8 * 60) / 30) * 30;
  const to = close ? toMins(close) : 20 * 60;
  const out: string[] = [];
  for (let m = from; m < to; m += 30) out.push(toHHMM(m));
  return out;
}

/** One treatment being planned in this visit. */
type Draft = { key: string; service: Service; selection: Selection };
type OptionsState = { options: ServiceOptions; loading: boolean };
const NO_OPTIONS: OptionsState = { options: { groups: [], extras: [] }, loading: true };

/** What stops the visit going into the bag, most urgent first. `focus` jumps to the treatment and group. */
type Blocker = { label: string; note?: string; focus?: { key: string; groupId: string | null } };

export function BookingSheet({
  service,
  addons,
  onClose,
}: {
  service: Service;
  addons: Addon[];
  onClose: () => void;
}) {
  const cart = useCart();
  const reduce = useReducedMotion();
  const { t: tr, fmt, locale } = useT();
  const s = tr.booking.sheet;
  const { user, loading: authLoading } = useAuth();
  const promos = usePromotions();
  const days = useMemo(() => upcomingDays(14), []);
  const { hours } = useOpeningHours();

  /* ------------------------------------------------------------- the treatments in this visit */
  const bag = useMemo(() => cart.visit?.treatments ?? [], []); // eslint-disable-line react-hooks/exhaustive-deps
  const openedInBag = bag.some((t) => t.service.id === service.id);
  const [initial] = useState(() => {
    const fromBag: Draft[] = bag.map((t) => ({ key: draftKey(), service: t.service, selection: selectionFrom(t.addons) }));
    const opened: Draft = fromBag.find((d) => d.service.id === service.id) ?? { key: draftKey(), service, selection: {} };
    const add = bag.length > 0 && !openedInBag && bag.length < MAX_TREATMENTS_PER_VISIT;
    return { fromBag, opened, items: openedInBag ? fromBag : add ? [...fromBag, opened] : [opened] };
  });
  // With other treatments already in the bag, this visit either grows or is replaced.
  const [mode, setMode] = useState<"add" | "alone">(bag.length && (openedInBag || bag.length < MAX_TREATMENTS_PER_VISIT) ? "add" : "alone");
  const [items, setItems] = useState<Draft[]>(initial.items);
  const [focusKey, setFocusKey] = useState(initial.opened.key);
  const multi = items.length > 1;
  const updatingVisit = mode === "add" && bag.length > 0;

  const chooseMode = (m: "add" | "alone") => {
    if (m === mode) return;
    setMode(m);
    setItems(m === "alone" ? [{ ...initial.opened, selection: items.find((d) => d.key === initial.opened.key)?.selection ?? {} }] : initial.items);
    setFocusKey(initial.opened.key);
  };

  /* ------------------------------------------------------------- catalog for "add another treatment" */
  const [catalog, setCatalog] = useState<{ services: Service[]; addons: Addon[] } | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([
      api<{ items: Service[] }>("/scheduling/services?limit=200", { cache: "no-store" }),
      api<{ items: Addon[] }>("/scheduling/addons?limit=200", { cache: "no-store" }).catch(() => ({ items: [] as Addon[] })),
    ])
      .then(([s, a]) => live && setCatalog({ services: s.items.filter((x) => x.is_active), addons: a.items }))
      .catch(() => live && setCatalog({ services: [], addons: [] }));
    return () => {
      live = false;
    };
  }, []);
  // The catalog copy of each treatment carries the visit rules when the API sends them.
  const withRules = useCallback((s: Service) => catalog?.services.find((c) => c.id === s.id) ?? s, [catalog]);

  /* ------------------------------------------------------------- options, one set per treatment */
  const [optionsBy, setOptionsBy] = useState<Record<string, OptionsState>>({});
  const serviceIds = items.map((d) => d.service.id).join(",");
  useEffect(() => {
    for (const d of items) {
      if (optionsBy[d.service.id]) continue;
      setOptionsBy((m) => ({ ...m, [d.service.id]: NO_OPTIONS }));
      const fallback = d.service.id === service.id ? addons : (catalog?.addons ?? []).filter((a) => d.service.allowed_addon_ids.includes(a.id));
      fetchServiceOptions(d.service.id)
        .then((options) => setOptionsBy((m) => ({ ...m, [d.service.id]: { options, loading: false } })))
        .catch(() => setOptionsBy((m) => ({ ...m, [d.service.id]: { options: { groups: [], extras: fallback }, loading: false } })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceIds]);
  const optionsOf = (d: Draft) => optionsBy[d.service.id] ?? NO_OPTIONS;
  const setSelection = (key: string, selection: Selection) => setItems((list) => list.map((d) => (d.key === key ? { ...d, selection } : d)));

  /* ------------------------------------------------------------- day, times and the combined quote */
  const [date, setDate] = useState(() => {
    const d = bag[0] ? studioDay(bag[0].startUtc) : null;
    return d && days.includes(d) ? d : days[0]!;
  });
  const status = dayStatus(hours, date);
  // Never sit on a day the studio is closed (the hours arrive after the sheet opens, or change).
  useEffect(() => {
    if (!dayStatus(hours, date).closed) return;
    const firstOpen = days.find((d) => !dayStatus(hours, d).closed);
    if (firstOpen) setDate(firstOpen);
  }, [hours, date, days]);
  const [visit, setVisit] = useState<VisitAvailability | null>(null);
  const [swapCount, setSwapCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Editing the visit already in the bag keeps its time while it still fits.
  const [startUtc, setStartUtc] = useState<string | null>(openedInBag ? (bag[0]?.startUtc ?? null) : null);
  const [highlight, setHighlight] = useState<PickerHighlight>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const requestItems = useMemo(
    () =>
      items.map((d) => {
        const chosen = pickAddons(optionsOf(d).options, d.selection);
        return { service_id: d.service.id, addon_ids: addonIdsFor(chosen) };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, optionsBy],
  );
  const requestKey = JSON.stringify([date, requestItems]);
  // Re-query once the client pauses between choices, not on every tap.
  const [queriedKey, setQueriedKey] = useState(requestKey);
  useEffect(() => {
    const t = window.setTimeout(() => setQueriedKey(requestKey), 350);
    return () => window.clearTimeout(t);
  }, [requestKey]);

  const firstDate = useRef(date);
  useEffect(() => {
    if (date !== firstDate.current) setStartUtc(null);
  }, [date]);

  useEffect(() => {
    const [qDate, qItems] = JSON.parse(queriedKey) as [string, typeof requestItems];
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSwapCount(0);
    fetchVisitAvailability({ location_id: STUDIO_LOCATION_ID, target_date: qDate, items: qItems }, Boolean(user))
      .then(async (v) => {
        if (cancelled) return;
        setVisit(v);
        // Keep the chosen time if it still fits with the new choices and order.
        setStartUtc((cur) => (cur && v.options.some((o) => o.service_start_utc === cur) ? cur : null));
        // Nothing fits in this order? See whether the reverse order has times, and offer it.
        if (!v.options.length && qItems.length > 1) {
          const rev = await fetchVisitAvailability({ location_id: STUDIO_LOCATION_ID, target_date: qDate, items: [...qItems].reverse() }, Boolean(user)).catch(() => null);
          if (!cancelled) setSwapCount(rev?.options.length ?? 0);
        }
      })
      .catch((e) => {
        if (cancelled) return;
        setVisit(null);
        setStartUtc(null);
        if (e instanceof ApiError && e.code === "STUDIO_CLOSED") {
          void refreshOpeningHours();
          setError(s.studioClosedError);
        } else setError(e instanceof ApiError ? e.message : s.loadTimesError);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [queriedKey, user]);

  useEffect(() => {
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const open = useMemo(() => {
    const map = new Map<string, VisitOption>();
    for (const o of visit?.options ?? []) {
      const t = studioHHMM(o.service_start_utc);
      if (!map.has(t)) map.set(t, o);
    }
    return map;
  }, [visit]);
  const option = startUtc ? (visit?.options.find((o) => o.service_start_utc === startUtc) ?? null) : null;
  const dayOpen = status.closed ? null : status.open;
  const dayClose = status.closed ? null : status.close;
  const GRID = useMemo(() => {
    const base = status.closed ? [] : dayGrid(dayOpen, dayClose);
    // Show every start the API offers (quarter hours too), even outside the usual grid.
    return [...new Set([...base, ...open.keys()])].sort();
  }, [status.closed, dayOpen, dayClose, open]);
  const openCount = GRID.filter((t) => open.has(t)).length;

  /* ------------------------------------------------------------- prices and minutes */
  const fresh = Boolean(visit) && queriedKey === requestKey && !loading;
  const local = items.map((d) => {
    const t = addonTotals(pickAddons(optionsOf(d).options, d.selection));
    return { totalMinor: d.service.base_price_minor + t.priceMinor, mins: d.service.base_duration_mins + t.mins };
  });
  const quoteOf = (i: number) => (fresh ? visit!.items[i]?.quote_summary : undefined);
  const totalMinor = fresh ? visit!.total_price_minor : local.reduce((n, x) => n + x.totalMinor, 0);
  const beforeMinor = fresh ? visit!.price_before_discount_minor : totalMinor;
  const durationMins = fresh ? visit!.client_duration_mins : local.reduce((n, x) => n + x.mins, 0);
  const lastBuffer = quoteOf(items.length - 1)?.sterilization_buffer_mins ?? items[items.length - 1]!.service.sterilization_buffer_mins;
  const savings = useMemo(() => {
    if (!fresh) return [];
    const by = new Map<string, number>();
    for (const it of visit!.items) {
      const q = it.quote_summary;
      if (q.discount_minor && q.promotion_name) by.set(q.promotion_name, (by.get(q.promotion_name) ?? 0) + q.discount_minor);
    }
    return [...by.entries()].map(([name, minor]) => savingLabel(name, minor, promos, locale));
  }, [fresh, visit, promos, locale]);

  /* ------------------------------------------------------------- rules, before the API has to refuse */
  const rulesBy = useMemo(() => Object.fromEntries(items.map((d) => [d.key, choiceRules(optionsOf(d).options, d.selection, locale)])), [items, optionsBy, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const ruleServices = items.map((d) => withRules(d.service));
  const problems = visitProblems(ruleServices, catalog?.services ?? [], locale);

  const blocker: Blocker | null = useMemo(() => {
    // The API refused this combination (treatment or choice rules): nothing else matters until it changes.
    if (error && !visit && multi) return { label: s.changeTreatments };
    for (const d of items) {
      const o = optionsOf(d);
      if (o.loading) continue;
      const miss = missingGroups(o.options, d.selection)[0];
      if (miss) {
        const prompt = choosePrompt(miss.name, locale);
        return { label: multi ? s.chooseFor({ prompt, service: d.service.name }) : s.chooseToContinue({ prompt }), focus: { key: d.key, groupId: miss.id } };
      }
    }
    for (const d of items) {
      const u = rulesBy[d.key]?.unmet[0];
      if (u) return { label: u.message, focus: { key: d.key, groupId: u.groupId } };
    }
    if (problems[0]) return { label: s.changeTreatments, note: problems[0].message };
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, optionsBy, rulesBy, problems, multi, error, visit, locale]);

  const jumpTo = useCallback((f: { key: string; groupId: string | null }) => {
    setFocusKey(f.key);
    if (!f.groupId) return;
    setHighlight({ groupId: f.groupId, nonce: Date.now() });
    window.setTimeout(() => scrollRef.current?.querySelector(`[data-option-group="${f.groupId}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }, []);

  /* ------------------------------------------------------------- editing the visit */
  const [picking, setPicking] = useState(false);
  const addTreatment = (s: Service) => {
    const d: Draft = { key: draftKey(), service: s, selection: {} };
    setItems((list) => [...list, d]);
    setFocusKey(d.key);
    setPicking(false);
    if (mode === "alone" && bag.length) setMode("add");
  };
  const removeTreatment = (key: string) => {
    setItems((list) => {
      const next = list.filter((d) => d.key !== key);
      if (focusKey === key && next[0]) setFocusKey(next[next.length - 1]!.key);
      return next;
    });
  };
  const move = (i: number, delta: number) => setItems((list) => moveItem(list, i, delta));

  const addToBag = () => {
    if (blocker?.focus) return jumpTo(blocker.focus);
    if (blocker || !option || !visit || !fresh) return;
    const treatments: CartTreatment[] = items.map((d, i) => {
      const q = visit.items[i]!.quote_summary;
      const leg = option.legs[i]!;
      return {
        service: d.service,
        addons: pickAddons(optionsOf(d).options, d.selection),
        startUtc: leg.service_start_utc,
        endUtc: leg.service_end_utc,
        // The specialist the visit plan chose for this leg, so nobody is still resetting the room from the last one.
        staffId: leg.staff_id ?? null,
        totalMinor: q.total_price_minor,
        priceBeforeDiscountMinor: q.price_before_discount_minor ?? q.total_price_minor,
        discountMinor: q.discount_minor ?? 0,
        promotionName: q.promotion_name ?? null,
        durationMins: q.client_duration_mins,
        bufferMins: q.sterilization_buffer_mins,
      };
    });
    cart.setVisit({ treatments, payDepositOnly: updatingVisit ? (cart.visit?.payDepositOnly ?? false) : false });
    onClose();
    cart.open();
  };

  const focused = items.find((d) => d.key === focusKey) ?? items[items.length - 1]!;
  const focusedOptions = optionsOf(focused);
  const gated = items.some((d) => d.service.has_precheckout_safety_gate);
  const title = multi ? s.yourVisit : items[0]!.service.name;
  const ctaReady = !blocker && Boolean(option) && fresh;

  return (
    <>
      <motion.div
        className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={transition.petal}
        onClick={onClose}
      />
      {/* Static wrapper positions the sheet; the motion layer only animates (its transform would
          otherwise override translate-based centring). */}
      <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
        <motion.div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-title"
          className="glass pointer-events-auto flex max-h-[92dvh] w-full flex-col rounded-t-[2rem] outline-none md:max-h-[86dvh] md:w-[40rem] md:rounded-[2rem]"
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0, transition: transition.exit }}
          transition={transition.drawer}
        >
          <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-glass-strong md:hidden" aria-hidden />
          <div className={clsx("flex items-start justify-between gap-4 px-6 pt-5", user && "border-b border-glass pb-4")}>
            <div className="min-w-0">
              <AnimatePresence mode="wait" initial={false}>
                <motion.h2
                  key={title}
                  id="booking-title"
                  className="text-display-s leading-tight"
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6, transition: transition.exit }}
                  transition={transition.petal}
                >
                  {title}
                </motion.h2>
              </AnimatePresence>
              <p className="mt-2 text-small text-ash" aria-live="polite">
                <MorphNumber value={durationMins} format={(n) => minutes(Math.round(n))} /> {s.withYou}{" "}
                {beforeMinor > totalMinor ? <s className="mr-1.5 text-ash/70 decoration-ash/60 tabular-nums">{fcfa(beforeMinor)}</s> : null}
                <span className="text-pearl">
                  <MorphNumber value={totalMinor} format={fcfa} step={5000} />
                </span>
              </p>
              {savings.length ? (
                <p className="mt-1 text-micro text-rose">
                  {savings.map((s) => (
                    <span key={s} className="block">
                      {s}
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
            <button type="button" onClick={onClose} className="shrink-0 pt-2 text-small text-ash hover:text-pearl">
              {tr.common.close}
            </button>
          </div>

          {!user ? (
            <div className="flex-1 overflow-y-auto px-6 pt-6 pb-8">
              {authLoading ? (
                <p className="text-ash">{s.checkingAccount}</p>
              ) : (
                <>
                  <p className="mb-6 max-w-[46ch] text-ash">
                    {s.signInIntro}
                  </p>
                  <AuthForm />
                </>
              )}
            </div>
          ) : (
            <>
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 pt-5 pb-4">
                {bag.length && !openedInBag ? (
                  <ModeChoice
                    mode={mode}
                    onMode={chooseMode}
                    bagNames={bag.map((t) => t.service.name)}
                    serviceName={service.name}
                    full={bag.length >= MAX_TREATMENTS_PER_VISIT}
                  />
                ) : null}

                <PromoBanner service={focused.service} className="mb-6" />

                {multi ? (
                  <section aria-labelledby="visit-order" className="mb-8">
                    <div className="mb-3 flex items-baseline justify-between gap-3">
                      <h3 id="visit-order" className="text-xl leading-tight">
                        {s.inThisOrder}
                      </h3>
                      <span className="text-micro text-ash">{s.moveHint}</span>
                    </div>
                    <LayoutGroup id="visit-order">
                      <ol className="space-y-2">
                        {items.map((d, i) => {
                          const q = quoteOf(i);
                          const chosen = pickAddons(optionsOf(d).options, d.selection);
                          const block = visitBlockReason(withRules(d.service), ruleServices.filter((_, j) => j !== i), locale);
                          return (
                            <motion.li
                              key={d.key}
                              layout={reduce ? false : "position"}
                              transition={transition.petal}
                              className={clsx(
                                "petal-sm border px-4 py-3 transition-colors",
                                d.key === focused.key ? "border-magenta/60 bg-magenta/[0.07]" : "border-glass bg-charcoal-2/60",
                              )}
                            >
                              <div className="flex items-start gap-3">
                                <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-glass-strong text-micro text-rose tabular-nums">
                                  {i + 1}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="font-display text-lg leading-snug">{d.service.name}</p>
                                  <p className="mt-0.5 text-micro text-ash">
                                    {chosen.length ? optionsSummary(chosen) : optionsOf(d).options.groups.some((g) => g.is_required) ? s.choicesToMake : s.noExtras}
                                  </p>
                                  <p className="mt-1 text-small tabular-nums">
                                    {q && (q.discount_minor ?? 0) > 0 ? <s className="mr-1.5 text-ash/70">{fcfa(q.price_before_discount_minor ?? q.total_price_minor)}</s> : null}
                                    <span className="text-pearl">{fcfa(q?.total_price_minor ?? local[i]!.totalMinor)}</span>
                                    <span className="text-ash">, {minutes(q?.client_duration_mins ?? local[i]!.mins)}</span>
                                  </p>
                                  {q && (q.discount_minor ?? 0) > 0 && q.promotion_name ? (
                                    <p className="text-micro text-rose">{savingLabel(q.promotion_name, q.discount_minor!, promos, locale)}</p>
                                  ) : null}
                                  {block ? <p className="mt-1 text-micro text-rose">{block}</p> : null}
                                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                                    {d.key !== focused.key && (optionsOf(d).options.groups.length || optionsOf(d).options.extras.length) ? (
                                      <button type="button" className="text-micro text-magenta hover:text-rose" onClick={() => setFocusKey(d.key)}>
                                        {s.changeChoices}
                                      </button>
                                    ) : null}
                                    <button type="button" className="text-micro text-ash hover:text-magenta" onClick={() => removeTreatment(d.key)}>
                                      {tr.common.remove}
                                    </button>
                                  </div>
                                </div>
                                <div className="flex shrink-0 flex-col gap-1">
                                  <OrderButton dir="up" disabled={i === 0} label={s.moveEarlier({ name: d.service.name })} onClick={() => move(i, -1)} />
                                  <OrderButton dir="down" disabled={i === items.length - 1} label={s.moveLater({ name: d.service.name })} onClick={() => move(i, 1)} />
                                </div>
                              </div>
                            </motion.li>
                          );
                        })}
                      </ol>
                    </LayoutGroup>
                    {problems.map((p) => (
                      <div key={p.message} className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-rose" role="status">
                        <span>{p.message}</span>
                        {p.suggest.slice(0, 2).map((s) =>
                          items.length < MAX_TREATMENTS_PER_VISIT ? (
                            <button key={s.id} type="button" className="text-micro text-magenta underline-offset-4 hover:underline" onClick={() => {
                              const full = catalog?.services.find((c) => c.id === s.id);
                              if (full) addTreatment(full);
                            }}>
                              {tr.booking.sheet.addNamed({ name: s.name })}
                            </button>
                          ) : null,
                        )}
                      </div>
                    ))}
                  </section>
                ) : null}

                {focusedOptions.loading ? (
                  <div className="mb-9 space-y-3" aria-hidden>
                    <div className="h-5 w-32 animate-pulse rounded-full bg-charcoal-2" />
                    <div className="flex gap-2">
                      {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="petal-sm h-14 w-24 animate-pulse bg-charcoal-2" />
                      ))}
                    </div>
                  </div>
                ) : focusedOptions.options.groups.length || focusedOptions.options.extras.length ? (
                  <div className="mb-8 border-b border-glass pb-8">
                    {multi ? <p className="mb-5 text-small text-ash">{s.choicesFor} <span className="text-pearl">{focused.service.name}</span></p> : null}
                    <OptionPicker
                      key={focused.key}
                      options={focusedOptions.options}
                      value={focused.selection}
                      onChange={(sel) => setSelection(focused.key, sel)}
                      highlight={highlight}
                      rules={rulesBy[focused.key]}
                      idPrefix={`bk-${focused.key}`}
                    />
                  </div>
                ) : null}

                <AddAnother
                  label={multi || (bag.length > 0 && !openedInBag) ? s.addOneMore : s.addAnother}
                  open={picking}
                  onToggle={() => setPicking((v) => !v)}
                  count={items.length}
                  services={catalog?.services ?? null}
                  inVisit={ruleServices}
                  onAdd={addTreatment}
                />

                <p className="mb-3 text-small text-ash">{s.chooseDay}</p>
                <div className="scrollbar-none -mx-6 mb-6 flex gap-2 overflow-x-auto px-6 pb-1" role="listbox" aria-label={s.dayAria}>
                  {days.map((d) => {
                    const l = fmt.dayLabel(d);
                    const active = d === date;
                    const closed = dayStatus(hours, d).closed;
                    return (
                      <button
                        key={d}
                        type="button"
                        role="option"
                        aria-selected={active}
                        aria-disabled={closed}
                        disabled={closed}
                        title={closed ? s.closedDayTitle : undefined}
                        onClick={() => setDate(d)}
                        className={clsx(
                          "relative flex w-16 shrink-0 flex-col items-center rounded-[1.25rem] border py-3 transition-colors duration-200",
                          closed
                            ? "cursor-not-allowed border-glass/40 text-ash/35"
                            : active
                              ? "border-transparent text-pearl"
                              : "border-glass text-ash hover:text-pearl",
                        )}
                      >
                        {active ? (
                          <motion.span
                            layoutId="day-active"
                            transition={transition.petal}
                            className="absolute inset-0 rounded-[1.25rem] bg-gradient-to-b from-magenta to-magenta-deep shadow-[0_8px_24px_-8px_rgb(255_30_138/0.8)]"
                          />
                        ) : null}
                        <span className="relative text-micro">{l.weekday}</span>
                        <span className="relative font-display text-xl">{l.day}</span>
                        <span className="relative text-micro">{closed ? tr.common.closed : l.month}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="text-small text-ash">{multi ? s.chooseYourTime : s.chooseTime}</p>
                  <p className="text-micro text-ash tabular-nums">
                    {dayOpen && dayClose ? <span className="text-rose">{s.openRange({ open: dayOpen, close: dayClose })}</span> : null}
                    {dayOpen && !loading && visit ? <span aria-hidden> · </span> : null}
                    {!loading && visit ? (openCount ? s.openCount({ n: openCount }) : s.fullyBooked) : null}
                  </p>
                </div>

                {error ? (
                  <div className="mb-4">
                    <ErrorNote message={error} />
                  </div>
                ) : null}

                {!loading && visit && !openCount && multi ? (
                  <div className="petal-sm mb-4 border border-glass bg-charcoal-2/60 px-4 py-3 text-small">
                    <p className="text-pearl">{s.noFit({ n: items.length })}</p>
                    {swapCount ? (
                      <p className="mt-1 text-ash">
                        {s.otherWay({ n: swapCount })}{" "}
                        <button type="button" className="text-magenta hover:text-rose" onClick={() => setItems((l) => [...l].reverse())}>
                          {s.swapOrder}
                        </button>
                      </p>
                    ) : (
                      <p className="mt-1 text-ash">{s.tryAnother}</p>
                    )}
                  </div>
                ) : null}

                <AnimatePresence mode="wait">
                  <motion.ul
                    key={`${queriedKey}-${loading ? "l" : "r"}`}
                    variants={staggerParent}
                    initial="hidden"
                    animate="show"
                    exit={{ opacity: 0, transition: transition.exit }}
                    className="grid grid-cols-4 gap-2 sm:grid-cols-6"
                    aria-label={s.availableTimes}
                    aria-busy={loading}
                  >
                    {GRID.map((t) => {
                      const o = open.get(t);
                      const selected = Boolean(o && startUtc === o.service_start_utc);
                      return (
                        <motion.li key={t} variants={riseChild}>
                          <button
                            type="button"
                            disabled={loading || !o}
                            aria-pressed={selected}
                            onClick={() => o && setStartUtc(o.service_start_utc)}
                            className={clsx(
                              "relative h-11 w-full rounded-full text-small tabular-nums transition-colors duration-200",
                              loading && "animate-pulse bg-charcoal-2 text-transparent",
                              !loading && !o && "cursor-not-allowed text-ash/35 line-through decoration-ash/30",
                              !loading && o && !selected && "border border-glass text-pearl hover:border-rose",
                              selected && "text-pearl",
                            )}
                          >
                            {selected ? (
                              <motion.span
                                layoutId="slot-active"
                                transition={transition.petal}
                                className="absolute inset-0 rounded-full bg-gradient-to-br from-magenta to-magenta-deep shadow-[0_0_0_1px_rgb(255_133_192/0.5),0_8px_22px_-8px_rgb(255_30_138/0.9)]"
                              />
                            ) : null}
                            <span className="relative">{t}</span>
                          </button>
                        </motion.li>
                      );
                    })}
                  </motion.ul>
                </AnimatePresence>

                <AnimatePresence>
                  {option ? (
                    <motion.div
                      key={option.service_start_utc}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={transition.petal}
                      className="overflow-hidden"
                    >
                      <div className="mt-6">
                        {multi ? (
                          <>
                            <VisitTimeline
                              bufferMins={lastBuffer}
                              legs={option.legs.map((l) => ({ name: items[l.index]?.service.name ?? "", startUtc: l.service_start_utc, endUtc: l.service_end_utc }))}
                            />
                            <p className="mt-2 text-micro text-ash">{s.multiTimelineNote}</p>
                          </>
                        ) : (
                          <>
                            <div className="flex h-2 overflow-hidden rounded-full" aria-hidden>
                              <span className="bg-gradient-to-r from-magenta to-magenta-deep" style={{ flex: durationMins }} />
                              <span
                                className="bg-[repeating-linear-gradient(135deg,rgb(255_133_192/0.55)_0_4px,transparent_4px_8px)]"
                                style={{ flex: lastBuffer }}
                              />
                            </div>
                            <p className="mt-3 text-small text-ash">
                              {s.singleTimeline({ start: fmt.time(option.service_start_utc), end: fmt.time(option.service_end_utc), buffer: lastBuffer })}
                            </p>
                          </>
                        )}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                {gated ? (
                  <p className="mt-6 text-small text-ash">
                    {multi
                      ? s.healthCheckMulti({ names: andList(items.filter((d) => d.service.has_precheckout_safety_gate).map((d) => d.service.name), locale) })
                      : s.healthCheckOne}
                  </p>
                ) : null}
              </div>

              <div className="border-t border-glass px-6 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                {blocker?.note ? <p className="mb-2.5 text-center text-micro text-rose">{blocker.note}</p> : null}
                <Button
                  size="lg"
                  className={clsx("w-full", blocker && "cursor-not-allowed opacity-45")}
                  disabled={!ctaReady && !blocker?.focus}
                  aria-disabled={!ctaReady}
                  onClick={addToBag}
                >
                  {blocker
                    ? blocker.label
                    : option
                      ? updatingVisit
                        ? s.updateAt({ time: fmt.time(option.service_start_utc) })
                        : multi
                          ? s.addVisitAt({ time: fmt.time(option.service_start_utc) })
                          : s.addTimeAt({ time: fmt.time(option.service_start_utc) })
                      : s.chooseTimeToContinue}
                </Button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ pieces */

function ModeChoice({
  mode,
  onMode,
  bagNames,
  serviceName,
  full,
}: {
  mode: "add" | "alone";
  onMode: (m: "add" | "alone") => void;
  bagNames: string[];
  serviceName: string;
  full: boolean;
}) {
  const { t } = useT();
  const m = t.booking.mode;
  const inBag = bagNames.length === 1 ? (bagNames[0] ?? "") : m.treatmentsCount({ n: bagNames.length });
  return (
    <div role="radiogroup" aria-label={m.aria} className="mb-6 grid gap-2 sm:grid-cols-2">
      <ModeCard
        on={mode === "add"}
        disabled={full}
        onClick={() => onMode("add")}
        title={t.booking.sheet.addAnother}
        body={full ? m.full : m.backToBack({ what: inBag })}
      />
      <ModeCard on={mode === "alone"} onClick={() => onMode("alone")} title={m.bookOnly({ name: serviceName })} body={m.replaces({ what: inBag })} />
    </div>
  );
}

function ModeCard({ on, disabled, onClick, title, body }: { on: boolean; disabled?: boolean; onClick: () => void; title: string; body: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "petal-sm flex items-start gap-3 border px-4 py-3 text-left transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50",
        on ? "border-magenta/70 bg-magenta/10" : "border-glass hover:border-glass-strong",
      )}
    >
      <span aria-hidden className={clsx("mt-1 grid size-4 shrink-0 place-items-center rounded-full border", on ? "border-magenta" : "border-ash/50")}>
        {on ? <span className="size-2 rounded-full bg-magenta" /> : null}
      </span>
      <span>
        <span className="block text-small text-pearl">{title}</span>
        <span className="mt-0.5 block text-micro text-ash">{body}</span>
      </span>
    </button>
  );
}

function OrderButton({ dir, disabled, label, onClick }: { dir: "up" | "down"; disabled: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-full border border-glass text-pearl transition-colors hover:border-rose disabled:opacity-25"
    >
      <svg viewBox="0 0 16 16" className={clsx("size-3.5", dir === "down" && "rotate-180")} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3.5 10l4.5-4.5 4.5 4.5" />
      </svg>
    </button>
  );
}

function AddAnother({
  label,
  open,
  onToggle,
  count,
  services,
  inVisit,
  onAdd,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  count: number;
  services: Service[] | null;
  inVisit: Service[];
  onAdd: (s: Service) => void;
}) {
  const reduce = useReducedMotion();
  const { t, locale } = useT();
  const m = t.booking.addAnother;
  const full = count >= MAX_TREATMENTS_PER_VISIT;
  const ids = new Set(inVisit.map((s) => s.id));
  const { lines, label: lineLabel } = useBusinessLines();
  const offered = (services ?? []).filter((s) => !ids.has(s.id) && (!lines || lines.some((l) => l.code === s.discipline)));
  const groups = orderCodes(offered.map((s) => s.discipline), lines)
    .map((d) => [d, offered.filter((s) => s.discipline === d)] as const)
    .filter(([, l]) => l.length);

  return (
    <div className="mb-8">
      <button
        type="button"
        onClick={onToggle}
        disabled={full}
        aria-expanded={open}
        className="petal-sm flex w-full items-center justify-between gap-3 border border-dashed border-glass-strong px-4 py-3 text-left text-small text-pearl transition-colors hover:border-rose disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span>
          {label}
          <span className="block text-micro text-ash">
            {full ? m.full : m.note}
          </span>
        </span>
        <span aria-hidden className={clsx("grid size-7 shrink-0 place-items-center rounded-full border border-glass text-rose transition-transform duration-300", open && "rotate-45")}>
          +
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && !full ? (
          <motion.div
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0, transition: transition.exit }}
            transition={transition.petal}
            className="overflow-hidden"
          >
            <div className="space-y-5 pt-4">
              {services === null ? (
                <p className="text-small text-ash">{m.loadingMenu}</p>
              ) : !groups.length ? (
                <p className="text-small text-ash">{m.allInVisit}</p>
              ) : (
                groups.map(([d, list]) => (
                  <div key={d}>
                    <p className="mb-2 text-micro text-ash">{lineLabel(d)}</p>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {list.map((s) => {
                        const why = visitBlockReason(s, inVisit, locale);
                        return (
                          <li key={s.id}>
                            <button
                              type="button"
                              disabled={Boolean(why)}
                              onClick={() => onAdd(s)}
                              className="petal-sm flex h-full w-full flex-col items-start border border-glass bg-charcoal-2/60 px-3.5 py-2.5 text-left transition-colors hover:border-rose disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-55"
                            >
                              <span className="text-small text-pearl">{s.name}</span>
                              <span className="text-micro text-ash tabular-nums">
                                {fcfa(s.base_price_minor)}, {minutes(s.base_duration_mins)}
                              </span>
                              {why ? <span className="mt-0.5 text-micro text-rose/90">{why}</span> : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
