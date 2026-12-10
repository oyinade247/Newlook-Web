"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { Badge, Btn, DataList, EmptyState, InlineError, Input, PageHeader, Panel, Skeleton, useResource } from "@/components/admin/kit";
import { ProductSheet } from "@/components/admin/sell/ProductSheet";
import { LOW_STOCK, coverOf, type AdminProduct, type Page, type ProductVariant } from "@/components/admin/sell/shared";
import { StockBadge } from "@/components/admin/sell/StockBadge";
import { api, mediaUrl } from "@/lib/api";
import { fcfa, STUDIO_LOCATION_ID } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import type { AdminMessages } from "@/lib/i18n/admin";

export default function ProductsPage() {
  return (
    <RequireAccess requires="CAN_MANAGE_INVENTORY_POOLS">
      <Suspense fallback={<Skeleton rows={5} />}>
        <Products />
      </Suspense>
    </RequireAccess>
  );
}

const shopQty = (v: ProductVariant) => v.stock?.RETAIL_FLOOR?.available ?? v.available_qty ?? 0;
const academyQty = (v: ProductVariant) => v.stock?.ACADEMY_VAULT?.available ?? v.academy_available_qty ?? 0;

function priceRange(p: AdminProduct, m: AdminMessages["products"]): string {
  const prices = p.variants.map((v) => v.price_minor);
  if (!prices.length) return m.noOptions;
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  return lo === hi ? fcfa(lo) : m.priceRange({ lo: fcfa(lo), hi: fcfa(hi) });
}

function Thumb({ product }: { product: AdminProduct }) {
  const src = mediaUrl(coverOf(product));
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="petal-sm size-10 shrink-0 border border-glass object-cover" loading="lazy" />
  ) : (
    <span aria-hidden className="petal-sm grid size-10 shrink-0 place-items-center border border-glass bg-charcoal-2 text-ash/40">
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="3.5" y="5" width="17" height="14" rx="2" />
        <path d="m4 17 5-5 4 4 2.5-2.5L20 18" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function Products() {
  const { a } = useAdminT();
  const m = a.products;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const initialQ = params.get("q") ?? "";
  const [input, setInput] = useState(initialQ);
  const [q, setQ] = useState(initialQ.trim());
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  // A just-created product may not match the current search, so keep it to show in the sheet.
  const [pinned, setPinned] = useState<AdminProduct | null>(null);

  // Debounce typing, then sync ?q= so the search survives reloads and can be shared.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const next = input.trim();
      if (next === q) return;
      setQ(next);
      router.replace(next ? `${pathname}?q=${encodeURIComponent(next)}` : pathname, { scroll: false });
    }, 300);
    return () => window.clearTimeout(t);
  }, [input, q, pathname, router]);

  const list = useResource(() => {
    const qs = new URLSearchParams({ location_id: STUDIO_LOCATION_ID, include_inactive: "true", limit: "200" });
    if (q) qs.set("q", q.slice(0, 120));
    return api<Page<AdminProduct>>(`/admin/commerce/products?${qs}`, { auth: true, cache: "no-store" });
  }, [q]);

  const products = list.data?.items ?? [];
  const lowCount = useMemo(() => products.flatMap((p) => p.variants).filter((v) => v.is_active && shopQty(v) <= LOW_STOCK).length, [products]);
  const open = openId ? (products.find((p) => p.id === openId) ?? (pinned?.id === openId ? pinned : null)) : null;

  const close = useCallback(() => {
    setOpenId(null);
    setCreating(false);
    setPinned(null);
  }, []);

  const onSaved = useCallback(
    (updated?: AdminProduct) => {
      if (updated?.id) setPinned((p) => (p && p.id === updated.id ? { ...p, ...updated } : p));
      void list.reload();
    },
    [list],
  );

  const onCreated = useCallback(
    (created: AdminProduct) => {
      setPinned(created);
      setCreating(false);
      setOpenId(created.id);
      void list.reload();
    },
    [list],
  );

  const onDeleted = useCallback(() => {
    close();
    void list.reload();
  }, [close, list]);

  const clearSearch = () => {
    setInput("");
    setQ("");
    router.replace(pathname, { scroll: false });
  };

  return (
    <>
      <PageHeader
        title={m.title}
        description={m.intro}
        actions={
          <Btn variant="primary" onClick={() => setCreating(true)}>
            {m.addProduct}
          </Btn>
        }
      />
      <Panel
        title={m.catalogue}
        description={lowCount ? m.lowCount({ n: lowCount }) : undefined}
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            type="search"
            aria-label={m.searchLabel}
            placeholder={m.searchPlaceholder}
            value={input}
            maxLength={120}
            onChange={(e) => setInput(e.target.value)}
            className="sm:max-w-sm"
          />
          <span aria-live="polite" className="text-micro text-ash">
            {list.loading && list.data ? m.searching : q && list.data?.total ? m.matches({ n: list.data.total }) : ""}
          </span>
        </div>
        {list.loading && !list.data ? (
          <Skeleton rows={5} />
        ) : list.error ? (
          <InlineError error={m.loadError({ error: list.error })} onRetry={list.reload} />
        ) : (
          <DataList
            rows={products}
            rowKey={(p) => p.id}
            onRowClick={(p) => setOpenId(p.id)}
            empty={
              q ? (
                <EmptyState
                  title={m.noMatchTitle({ q })}
                  body={m.noMatchBody}
                  action={<Btn onClick={clearSearch}>{m.clearSearch}</Btn>}
                />
              ) : (
                <EmptyState title={m.emptyTitle} body={m.emptyBody} action={<Btn variant="primary" onClick={() => setCreating(true)}>{m.addProduct}</Btn>} />
              )
            }
            columns={[
              {
                key: "name",
                header: m.cols.product,
                cell: (p) => (
                  <span className="inline-flex items-center gap-3 text-left">
                    <Thumb product={p} />
                    <span>
                      <span className="font-medium">{p.name}</span>
                      <span className="block text-micro text-ash">{m.brandLine[p.brand_line] ?? p.brand_line}</span>
                    </span>
                  </span>
                ),
              },
              {
                key: "variants",
                header: m.cols.options,
                mobileHidden: true,
                cell: (p) => <span className="text-ash">{p.variants.map((v) => v.variant_name).join(", ") || m.none}</span>,
              },
              { key: "price", header: m.cols.price, cell: (p) => <span className="tabular-nums">{priceRange(p, m)}</span> },
              {
                key: "shop",
                header: m.cols.shop,
                cell: (p) => {
                  const live = p.variants.filter((v) => v.is_active);
                  const total = live.reduce((a, v) => a + shopQty(v), 0);
                  const worst = live.length ? Math.min(...live.map(shopQty)) : undefined;
                  return (
                    <span className="inline-flex items-center justify-end gap-2 whitespace-nowrap md:justify-start">
                      <span className="tabular-nums">{total}</span>
                      {p.is_active ? <StockBadge qty={worst} /> : null}
                    </span>
                  );
                },
              },
              {
                key: "academy",
                header: m.cols.academy,
                cell: (p) => <span className="tabular-nums">{p.variants.reduce((a, v) => a + academyQty(v), 0)}</span>,
              },
              {
                key: "status",
                header: m.cols.status,
                cell: (p) => {
                  const hiddenVariants = p.variants.filter((v) => !v.is_active).length;
                  return p.is_active ? (
                    <span className="inline-flex flex-wrap justify-end gap-1.5 whitespace-nowrap md:justify-start">
                      <Badge tone="positive">{m.inShop}</Badge>
                      {hiddenVariants ? <Badge>{m.hiddenCount({ n: hiddenVariants })}</Badge> : null}
                    </span>
                  ) : (
                    <Badge tone="negative">{m.hidden}</Badge>
                  );
                },
              },
            ]}
          />
        )}
      </Panel>
      <ProductSheet open={creating || Boolean(open)} product={creating ? null : open} onClose={close} onSaved={onSaved} onCreated={onCreated} onDeleted={onDeleted} />
    </>
  );
}
