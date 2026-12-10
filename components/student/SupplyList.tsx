"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { useCart } from "@/components/providers";
import { mediaUrl } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import type { Product } from "@/lib/types";

/**
 * "What to buy for this training": the programme's supply list (ids set by the studio), matched against the
 * academy-supply catalogue. Unknown or hidden products are skipped.
 */
export function SupplyList({ productIds, catalog, failed }: { productIds: string[]; catalog: Product[] | null; failed: boolean }) {
  const { t } = useT();
  const m = t.students.supplies;
  const byId = new Map((catalog ?? []).map((p) => [p.product_id, p]));
  const items = productIds.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p && p.variants.length));

  return (
    <section data-supplies className="mt-6 border-t border-glass pt-5" aria-label={m.title}>
      <h4 className="font-display text-xl">{m.title}</h4>
      <p className="mt-1 max-w-[56ch] text-small text-ash">{m.hint}</p>
      {failed ? <p className="mt-4 text-small text-magenta">{m.error}</p> : null}
      {!catalog && !failed ? <p className="mt-4 text-small text-ash">{m.loading}</p> : null}
      {catalog && !items.length ? <p className="mt-4 text-small text-ash">{m.empty}</p> : null}
      {items.length ? (
        <ul className="mt-4 divide-y divide-glass border-y border-glass">
          {items.map((p) => (
            <SupplyRow key={p.product_id} product={p} />
          ))}
        </ul>
      ) : null}
      <Link href="/shop" className="mt-4 inline-flex min-h-11 items-center text-small text-magenta hover:text-rose">
        {m.browseAll}
      </Link>
    </section>
  );
}

function SupplyRow({ product }: { product: Product }) {
  const { t } = useT();
  const m = t.students.supplies;
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const variant = product.variants.find((v) => (v.retail_available_qty ?? v.available_qty) > 0) ?? product.variants[0]!;
  const available = Math.max(variant.retail_available_qty ?? variant.available_qty, 0);
  const inBag = cart.items.find((i) => i.variantId === variant.variant_id)?.quantity ?? 0;
  const soldOut = available <= 0;
  const full = !soldOut && inBag >= available;
  const cover = product.images?.[0] ?? (product.image_url ? { url: product.image_url, alt: product.name } : null);
  const src = mediaUrl(cover?.url);

  return (
    <li className="flex items-center gap-3 py-3 sm:gap-4">
      <Link
        href={`/shop/${product.product_id}`}
        tabIndex={-1}
        aria-hidden
        className="petal-sm relative block size-14 shrink-0 overflow-hidden bg-[radial-gradient(80%_60%_at_50%_100%,rgb(255_30_138/0.22),transparent_70%),linear-gradient(170deg,#1d1a1f,#121013)] sm:size-16"
      >
        {src ? <Image src={src} alt="" fill sizes="64px" className="object-cover" /> : null}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/shop/${product.product_id}`} className="line-clamp-2 text-small text-pearl hover:text-rose sm:text-base">
          {product.name}
        </Link>
        <p className="mt-0.5 text-micro text-ash tabular-nums">
          {fcfa(variant.price_minor)}
          {product.variants.length > 1 && variant.variant_name ? `, ${variant.variant_name}` : ""}
        </p>
      </div>
      <button
        type="button"
        disabled={soldOut || full}
        aria-label={m.addAria({ name: product.name })}
        onClick={() => {
          cart.addItem({
            variantId: variant.variant_id,
            productName: product.name,
            variantName: variant.variant_name,
            priceMinor: variant.price_minor,
            quantity: 1,
            maxQty: available,
          });
          setAdded(true);
          window.setTimeout(() => setAdded(false), 1400);
        }}
        className="petal-sm inline-flex h-11 shrink-0 items-center justify-center border border-magenta/50 bg-magenta/10 px-3 text-small text-pearl transition-colors hover:bg-magenta/20 disabled:opacity-45 sm:px-4"
      >
        {soldOut ? m.soldOut : added ? m.added : m.add}
      </button>
    </li>
  );
}
