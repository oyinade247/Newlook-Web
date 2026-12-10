"use client";

import { useEffect, useMemo, useState } from "react";

import { api } from "./api";
import { LINES_TTL_S, makeLineLabel, type BusinessLine } from "./businessLines";
import { useT } from "./i18n/client";

type Scope = "public" | "admin";
const cache: Record<Scope, { at: number; items: BusinessLine[] } | undefined> = { public: undefined, admin: undefined };
const inflight: Partial<Record<Scope, Promise<BusinessLine[]>>> = {};
const listeners = new Set<() => void>();

function load(scope: Scope, force = false): Promise<BusinessLine[]> {
  const hit = cache[scope];
  if (!force && hit && Date.now() - hit.at < LINES_TTL_S * 1000) return Promise.resolve(hit.items);
  if (!force && inflight[scope]) return inflight[scope]!;
  const fetchList = api<{ items: BusinessLine[] }>(scope === "admin" ? "/admin/business-lines" : "/scheduling/business-lines", {
    auth: scope === "admin",
    cache: "no-store",
  });
  // Staff without the catalogue permission still get the switched-on lines.
  const p = (scope === "admin" ? fetchList.catch(() => api<{ items: BusinessLine[] }>("/scheduling/business-lines", { cache: "no-store" })) : fetchList)
    .then((r) => {
      const items = [...r.items].sort((a, b) => a.display_order - b.display_order);
      cache[scope] = { at: Date.now(), items };
      return items;
    })
    .finally(() => {
      delete inflight[scope];
    });
  inflight[scope] = p;
  return p;
}

/** After an admin edit: drop both caches and tell every mounted hook to refetch. */
export function invalidateBusinessLines() {
  cache.public = undefined;
  cache.admin = undefined;
  listeners.forEach((fn) => fn());
}

/**
 * The business lines, cached for a few seconds and shared by every component on the page.
 * `scope: "admin"` lists switched-off lines too (needs the catalogue permission).
 * `initial` lets a server component hand over what it already fetched.
 */
export function useBusinessLines(opts: { scope?: Scope; initial?: BusinessLine[] } = {}) {
  const scope = opts.scope ?? "public";
  const { locale, t } = useT();
  const [lines, setLines] = useState<BusinessLine[] | null>(cache[scope]?.items ?? opts.initial ?? null);
  const [error, setError] = useState<unknown>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    listeners.add(bump);
    return () => {
      listeners.delete(bump);
    };
  }, []);

  useEffect(() => {
    let live = true;
    load(scope).then(
      (items) => live && (setLines(items), setError(null)),
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [scope, tick]);

  const label = useMemo(() => makeLineLabel(lines, locale, t.common.disciplines), [lines, locale, t]);
  return { lines, error, label, reload: () => load(scope, true).then(setLines) };
}
