"use client";

import { useEffect, useState } from "react";

import { useLocale } from "@/lib/i18n/client";
import { messages, type Locale } from "@/lib/i18n";
import { ApiError, api } from "@/lib/api";
import type { Addon, ServiceOptions } from "@/lib/types";

/** What the client picked: add-on id to quantity. */
export type Selection = Record<string, number>;

export type OptionGroupWithChoices = ServiceOptions["groups"][number];

const EMPTY: ServiceOptions = { groups: [], extras: [] };

/** A treatment's active option groups (each with its active choices) and extras. */
export async function fetchServiceOptions(serviceId: string, auth = false): Promise<ServiceOptions> {
  const o = await api<ServiceOptions>(`/scheduling/services/${serviceId}/options`, { auth, cache: "no-store" });
  const groups = (o.groups ?? [])
    .filter((g) => g.is_active !== false)
    .map((g) => ({ ...g, options: g.options.filter((a) => a.is_active !== false) }))
    .filter((g) => g.options.length);
  return { groups, extras: (o.extras ?? []).filter((a) => a.is_active !== false) };
}

/** Load the treatment's option groups and extras. Falls back to `fallbackExtras` if the call fails. */
export function useServiceOptions(serviceId: string | null, fallbackExtras: Addon[] = [], auth = false) {
  const { locale } = useLocale();
  const [state, setState] = useState<{ options: ServiceOptions; loading: boolean; error: string | null }>({ options: EMPTY, loading: Boolean(serviceId), error: null });

  useEffect(() => {
    if (!serviceId) {
      setState({ options: EMPTY, loading: false, error: null });
      return;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetchServiceOptions(serviceId, auth)
      .then((options) => {
        if (cancelled) return;
        setState({ options, loading: false, error: null });
      })
      .catch((e) => {
        if (cancelled) return;
        setState({ options: { groups: [], extras: fallbackExtras }, loading: false, error: e instanceof ApiError ? e.message : messages[locale].booking.picker.loadFailed });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceId, auth]);

  return state;
}

/** Required groups with nothing chosen yet, in display order. */
export function missingGroups(options: ServiceOptions, sel: Selection): OptionGroupWithChoices[] {
  return options.groups.filter((g) => g.is_required && !g.options.some((a) => (sel[a.id] ?? 0) > 0));
}

/** The chosen add-ons in display order (groups first, then extras), each carrying its quantity. */
export function chosenAddons(options: ServiceOptions, sel: Selection): Addon[] {
  const all = [...options.groups.flatMap((g) => g.options), ...options.extras];
  return all.filter((a) => (sel[a.id] ?? 0) > 0).map((a) => ({ ...a, quantity: sel[a.id] }));
}

/** Availability wants the id repeated once per unit. */
export function addonIdsFor(addons: Addon[]): string[] {
  return addons.flatMap((a) => Array.from({ length: Math.max(1, a.quantity ?? 1) }, () => a.id));
}

export function addonTotals(addons: Addon[]): { priceMinor: number; mins: number } {
  return addons.reduce(
    (t, a) => ({ priceMinor: t.priceMinor + a.price_minor * (a.quantity ?? 1), mins: t.mins + a.additional_duration_mins * (a.quantity ?? 1) }),
    { priceMinor: 0, mins: 0 },
  );
}

/** "Almond, Long, French tips, Rhinestones ×4": unit hints like "(per nail)" are dropped when a count is shown. */
export function optionsSummary(addons: { name: string; quantity?: number }[]): string {
  return addons
    .map((a) => ((a.quantity ?? 1) > 1 ? `${a.name.replace(/\s*\([^)]*\)\s*$/, "")} ×${a.quantity}` : a.name))
    .join(", ");
}

/** "Choose a nail shape", "Choose an ombré" ("Choisir : forme d'ongle" in French). */
export function choosePrompt(groupName: string, locale: Locale = "en"): string {
  return messages[locale].booking.rules.choose({ noun: groupName.trim().toLowerCase() });
}

export function selectionFrom(addons: Addon[]): Selection {
  return Object.fromEntries(addons.map((a) => [a.id, a.quantity ?? 1]));
}

/** "Long", "Long or Extra long", "Square, Round or Almond". */
export function orList(names: string[], locale: Locale = "en"): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} ${messages[locale].booking.rules.or} ${names[names.length - 1]}`;
}

export function andList(names: string[], locale: Locale = "en"): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} ${messages[locale].booking.rules.and} ${names[names.length - 1]}`;
}

/**
 * Choice rules for one treatment, worked out before the API has to refuse:
 * - `disabled`: choices that can't go with something already chosen (checked both ways), with the reason.
 * - `hints`: unchosen choices that need another one, e.g. "Needs Long or Extra long".
 * - `unmet`: chosen choices whose need isn't met yet, e.g. "Coffin needs Long or Extra long".
 */
export type ChoiceRules = {
  disabled: Record<string, string>;
  hints: Record<string, string>;
  unmet: { addon: Addon; needs: Addon[]; message: string; groupId: string | null }[];
};

export function choiceRules(options: ServiceOptions, sel: Selection, locale: Locale = "en"): ChoiceRules {
  const m = messages[locale].booking.rules;
  const or = (xs: Addon[]) => orList(xs.map((n) => n.name), locale);
  const groupOf = new Map<string, OptionGroupWithChoices | null>();
  for (const g of options.groups) for (const a of g.options) groupOf.set(a.id, g);
  for (const a of options.extras) groupOf.set(a.id, null);
  const all = [...options.groups.flatMap((g) => g.options), ...options.extras];
  // Needed choices in the order clients see them ("Long or Extra long").
  const needsOf = (a: Addon) => all.filter((x) => (a.requires_addon_ids ?? []).includes(x.id));
  const chosen = all.filter((a) => (sel[a.id] ?? 0) > 0);
  const chosenIds = new Set(chosen.map((a) => a.id));
  const out: ChoiceRules = { disabled: {}, hints: {}, unmet: [] };

  for (const a of all) {
    if (chosenIds.has(a.id)) continue;
    const g = groupOf.get(a.id);
    const clash = chosen.find((b) => {
      // Inside a pick-one group, choosing `a` simply replaces `b`, so there's nothing to block.
      if (g && g.selection_mode === "SINGLE" && groupOf.get(b.id)?.id === g.id) return false;
      return (b.excludes_addon_ids ?? []).includes(a.id) || (a.excludes_addon_ids ?? []).includes(b.id);
    });
    if (clash) out.disabled[a.id] = m.clash({ name: clash.name });
    // It needs a choice this treatment doesn't offer, so it can never be booked here.
    else if (a.requires_addon_ids?.length && !needsOf(a).length) out.disabled[a.id] = m.notHere;
    const needs = needsOf(a);
    if (needs.length && !needs.some((n) => chosenIds.has(n.id))) out.hints[a.id] = m.needs({ names: or(needs) });
  }
  for (const a of chosen) {
    if (a.requires_addon_ids?.length && !needsOf(a).length) {
      out.unmet.push({ addon: a, needs: [], message: m.unavailable({ name: a.name }), groupId: groupOf.get(a.id)?.id ?? null });
      continue;
    }
    const needs = needsOf(a);
    if (needs.length && !needs.some((n) => chosenIds.has(n.id))) {
      out.unmet.push({ addon: a, needs, message: m.needsUnmet({ name: a.name, names: or(needs) }), groupId: groupOf.get(needs[0]!.id)?.id ?? null });
    }
  }
  return out;
}

/** The smallest piece of a treatment the visit rules need: its id, name and rule lists. */
export type RuleService = { id: string; name: string; requires_service_ids?: string[]; excludes_service_ids?: string[] };

/** Why `candidate` can't join a visit that already holds `inVisit` (checked both ways), or null. */
export function visitBlockReason(candidate: RuleService, inVisit: RuleService[], locale: Locale = "en"): string | null {
  const clash = inVisit.find(
    (s) => s.id !== candidate.id && ((s.excludes_service_ids ?? []).includes(candidate.id) || (candidate.excludes_service_ids ?? []).includes(s.id)),
  );
  return clash ? messages[locale].booking.rules.sameVisit({ name: clash.name }) : null;
}

/** Visit-level problems, phrased like the API: conflicts first, then treatments that need a partner. */
export function visitProblems(items: RuleService[], catalog: RuleService[], locale: Locale = "en"): { message: string; suggest: RuleService[] }[] {
  const m = messages[locale].booking.rules;
  const out: { message: string; suggest: RuleService[] }[] = [];
  items.forEach((a, i) => {
    for (const b of items.slice(i + 1)) {
      if ((a.excludes_service_ids ?? []).includes(b.id) || (b.excludes_service_ids ?? []).includes(a.id)) {
        out.push({ message: m.conflict({ a: a.name, b: b.name }), suggest: [] });
      }
    }
  });
  const ids = new Set(items.map((s) => s.id));
  for (const s of items) {
    const req = s.requires_service_ids ?? [];
    if (req.length && !req.some((id) => ids.has(id))) {
      const names = req.map((id) => catalog.find((c) => c.id === id)).filter((x): x is RuleService => Boolean(x));
      out.push({ message: m.needsPartner({ name: s.name, names: orList(names.map((n) => n.name), locale) || m.anotherTreatment }), suggest: names });
    }
  }
  return out;
}
