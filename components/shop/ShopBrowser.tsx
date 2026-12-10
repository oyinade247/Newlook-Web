"use client";

import clsx from "clsx";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { LotusMark } from "@/components/LotusMark";
import { ProductCard } from "@/components/ProductCard";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { STUDIO_LOCATION_ID } from "@/lib/format";
import type { Paginated, Product } from "@/lib/types";

const SUGGESTIONS = ["Lash", "Cuticle", "Aftercare", "Serum", "Tweezers"];
const DEBOUNCE_MS = 300;

type Results = { q: string; items: Product[]; failed: boolean };

const withVariants = (items: Product[]) => items.filter((p) => p.variants.length);

/**
 * Product search. The first page of results is server-rendered for whatever `?q=` the URL carries, so a
 * shared link or a reload shows the same results. Typing searches the API after a 300 ms pause and keeps
 * `?q=` in the address bar (replaceState, so Back leaves the shop instead of stepping through keystrokes,
 * and returning to the shop restores the search).
 */
export function ShopBrowser({
  initialQuery,
  initialItems,
  initialFailed,
  brandLine,
}: {
  initialQuery: string;
  initialItems: Product[];
  initialFailed: boolean;
  /** "ACADEMY_SUPPLY" for the student shop; omitted for the client shop (the API then hides academy supplies). */
  brandLine?: "ACADEMY_SUPPLY";
}) {
  const { t } = useT();
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const [query, setQuery] = useState(urlQ);
  const [results, setResults] = useState<Results>({ q: initialQuery, items: withVariants(initialItems), failed: initialFailed });
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lastWritten = useRef(urlQ);
  const inputRef = useRef<HTMLInputElement>(null);

  // URL to input: Back/Forward, or a restored page whose state was reset.
  useEffect(() => {
    if (urlQ !== lastWritten.current) {
      lastWritten.current = urlQ;
      setQuery(urlQ);
    }
  }, [urlQ]);

  // Input to API and URL, debounced. Stale responses are aborted.
  const term = query.trim();
  useEffect(() => {
    if (term === results.q && attempt === 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      const qs = new URLSearchParams({ limit: "60", location_id: STUDIO_LOCATION_ID });
      if (term) qs.set("q", term);
      if (brandLine) qs.set("brand_line", brandLine);
      try {
        const page = await api<Paginated<Product>>(`/commerce/products?${qs.toString()}`, { signal: ctrl.signal });
        setResults({ q: term, items: withVariants(page.items), failed: false });
      } catch {
        if (ctrl.signal.aborted) return;
        setResults({ q: term, items: [], failed: true });
      }
      setLoading(false);
      setAttempt(0);
      const url = new URL(window.location.href);
      if (term) url.searchParams.set("q", term);
      else url.searchParams.delete("q");
      if (url.href !== window.location.href) {
        lastWritten.current = term;
        window.history.replaceState(window.history.state, "", url);
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
    // results.q is read, not watched: a finished search must not re-trigger itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, attempt]);

  const clear = () => {
    setQuery("");
    inputRef.current?.focus();
  };

  const count = results.items.length;
  const summary = results.failed
    ? ""
    : results.q
      ? t.shop.search.matches({ n: count, q: results.q })
      : t.shop.search.count({ n: count });

  return (
    <div>
      <search className="block">
        <form
          role="search"
          onSubmit={(e) => e.preventDefault()}
          className="petal-sm glass group relative flex h-14 items-center gap-3 pr-2 pl-5 transition-[border-color,box-shadow] duration-300 focus-within:border-magenta/60 focus-within:shadow-[0_0_0_4px_rgb(255_30_138/0.12),0_14px_40px_-18px_rgb(255_30_138/0.7)] md:h-16"
        >
          <label htmlFor="shop-search" className="sr-only">
            {t.shop.search.label}
          </label>
          <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0 text-rose">
            <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            id="shop-search"
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault();
                clear();
              }
            }}
            placeholder={t.shop.search.placeholder}
            autoComplete="off"
            enterKeyHint="search"
            aria-describedby="shop-search-status"
            className="h-full min-w-0 flex-1 bg-transparent text-base text-pearl placeholder:text-ash/70 focus:outline-none md:text-lede [&::-webkit-search-cancel-button]:appearance-none"
          />
          {loading ? (
            <span aria-hidden className="animate-spin-slow size-5 shrink-0 rounded-full border-2 border-magenta/25 border-t-magenta" />
          ) : null}
          {query ? (
            <button
              type="button"
              onClick={clear}
              className="h-11 shrink-0 rounded-full px-4 text-small text-ash transition-colors hover:bg-charcoal-2 hover:text-pearl"
            >
              {t.shop.search.clear}
            </button>
          ) : null}
        </form>
      </search>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-small text-ash">{t.shop.search.try}</span>
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={term.toLowerCase() === s.toLowerCase()}
            onClick={() => setQuery(s)}
            className="h-11 rounded-full border border-glass px-4 text-small text-pearl/90 transition-colors hover:border-magenta/60 aria-pressed:border-magenta aria-pressed:bg-magenta/15"
          >
            {s}
          </button>
        ))}
      </div>

      <p id="shop-search-status" role="status" aria-live="polite" className="mt-8 min-h-6 text-small text-ash">
        {loading ? t.shop.search.searching : summary}
      </p>

      <div className={clsx("mt-4 transition-opacity duration-300", loading && "opacity-60")} aria-busy={loading}>
        {results.failed ? (
          <div className="petal glass flex flex-col items-start gap-4 p-8">
            <p className="font-display text-xl">{t.shop.search.failedTitle}</p>
            <p className="max-w-[48ch] text-ash">{t.shop.search.failedBody}</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="petal-sm h-11 bg-gradient-to-br from-magenta to-magenta-deep px-5 text-small font-medium text-pearl"
            >
              {t.common.retry}
            </button>
          </div>
        ) : count ? (
          <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {results.items.map((p, i) => (
              <ProductCard key={`${results.q}:${p.product_id}`} product={p} index={i} priority={i < 4} />
            ))}
          </div>
        ) : results.q ? (
          <div className="petal glass relative flex flex-col items-start gap-4 overflow-hidden p-8 md:p-12">
            <LotusMark size={180} className="pointer-events-none absolute -right-6 -bottom-8 opacity-20" title="" />
            <p className="font-display text-display-s leading-tight">{t.shop.search.noneTitle({ q: results.q })}</p>
            <p className="max-w-[52ch] text-ash">
              {t.shop.search.noneBody}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={clear}
                className="petal-sm h-11 bg-gradient-to-br from-magenta to-magenta-deep px-5 text-small font-medium text-pearl shadow-[0_10px_30px_-12px_rgb(255_30_138/0.7)]"
              >
                {t.shop.search.showAll}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-ash">{t.shop.search.empty}</p>
        )}
      </div>
    </div>
  );
}
