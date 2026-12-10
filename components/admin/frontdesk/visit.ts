"use client";

import { useSyncExternalStore } from "react";

import type { VisitAvailability, VisitOption } from "@/lib/types";

import type { FdAddon, FdService, Treatment } from "./types";

/**
 * Several treatments in one visit at the front desk. The booking page owns the first treatment
 * (`treatment` + `addons`); the others, their order and the chosen back-to-back option live here so
 * every step can read them.
 */
export type DeskExtra = { key: string; treatment: Treatment; addons: FdAddon[] };
export type DeskVisitItem = { key: string; treatment: Treatment; addons: FdAddon[] };

type State = {
  extras: DeskExtra[];
  /** Keys in visit order; "primary" is the page's treatment. */
  order: string[];
  option: VisitOption | null;
  /** Favourite specialist per treatment in order (null: anyone available), fixed when the time is picked. */
  staffIds: (string | null)[];
  quote: VisitAvailability | null;
};

export const PRIMARY = "primary";
const INITIAL: State = { extras: [], order: [PRIMARY], option: null, staffIds: [], quote: null };
let state: State = INITIAL;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const deskVisit = {
  get: () => state,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  set(patch: Partial<State>) {
    state = { ...state, ...patch };
    emit();
  },
  reset() {
    state = INITIAL;
    emit();
  },
  add(treatment: Treatment) {
    const key = `x${Date.now().toString(36)}${state.extras.length}`;
    state = { ...state, extras: [...state.extras, { key, treatment, addons: [] }], order: [...state.order, key], option: null, quote: null };
    emit();
  },
  remove(key: string) {
    state = { ...state, extras: state.extras.filter((e) => e.key !== key), order: state.order.filter((k) => k !== key), option: null, quote: null };
    emit();
  },
  setAddons(key: string, addons: FdAddon[]) {
    state = { ...state, extras: state.extras.map((e) => (e.key === key ? { ...e, addons } : e)), option: null, quote: null };
    emit();
  },
  move(key: string, delta: number) {
    const i = state.order.indexOf(key);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= state.order.length) return;
    const order = [...state.order];
    [order[i], order[j]] = [order[j]!, order[i]!];
    state = { ...state, order, option: null };
    emit();
  },
};

export function useDeskVisit(): State {
  return useSyncExternalStore(deskVisit.subscribe, deskVisit.get, () => INITIAL);
}

/** The whole visit in order: the page's treatment plus the extras. */
export function visitItems(primary: Treatment | null, primaryAddons: FdAddon[], s: State): DeskVisitItem[] {
  const out: DeskVisitItem[] = [];
  for (const k of s.order) {
    if (k === PRIMARY) {
      if (primary) out.push({ key: PRIMARY, treatment: primary, addons: primaryAddons });
    } else {
      const e = s.extras.find((x) => x.key === k);
      if (e) out.push(e);
    }
  }
  return out;
}

/** Rule fields arrive on treatments when the API sends them. */
export type RuledFdService = FdService & { requires_service_ids?: string[]; excludes_service_ids?: string[] };
