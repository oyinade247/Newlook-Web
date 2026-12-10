"use client";

import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import { stockTone } from "@/components/ProductCard";
import { useCart } from "@/components/providers";
import { Button, StatusDot } from "@/components/ui";
import { mediaUrl } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";
import type { Product, ProductImage } from "@/lib/types";

/**
 * Photo gallery: a native scroll-snap strip (swipe on mobile, no JS needed to browse), dots on mobile
 * and a thumbnail column on desktop. The cover photo is the page's LCP, so it loads with priority and
 * blooms open with the same petal mask as the shop cards; the rest load lazily.
 */
export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const { t } = useT();
  const reduce = useReducedMotion();
  const strip = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const onScroll = useCallback(() => {
    const el = strip.current;
    if (!el) return;
    setActive(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)));
  }, []);

  const go = (i: number) => {
    const el = strip.current;
    if (!el) return;
    const next = Math.max(0, Math.min(images.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setActive(next);
  };

  if (!images.length) {
    return (
      <div className="petal relative grid aspect-[4/5] place-items-center overflow-hidden border border-glass bg-[radial-gradient(110%_80%_at_30%_15%,rgb(255_30_138/0.28),transparent_62%),linear-gradient(165deg,#221f25,#121013)]">
        <span className="font-display text-[12rem] leading-none text-transparent [-webkit-text-stroke:1px_rgb(255_133_192/0.75)]">
          {name.trim().charAt(0)}
        </span>
        <span className="absolute bottom-5 text-small text-ash">{t.shop.gallery.photosSoon}</span>
      </div>
    );
  }

  return (
    <div className="md:grid md:grid-cols-[4.5rem_1fr] md:gap-4">
      {images.length > 1 ? (
        <div className="hidden flex-col gap-3 md:flex" role="group" aria-label={t.shop.gallery.choose}>
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => go(i)}
              aria-label={t.shop.gallery.show({ i: i + 1, n: images.length })}
              aria-current={active === i}
              className={clsx(
                "petal-sm relative aspect-[4/5] w-full overflow-hidden border transition-[border-color,opacity] duration-300",
                active === i ? "border-magenta opacity-100 shadow-[0_0_18px_-6px_rgb(255_30_138/0.9)]" : "border-glass opacity-60 hover:opacity-100",
              )}
            >
              <Image src={mediaUrl(img.url) ?? ""} alt="" fill sizes="72px" className="object-cover" />
            </button>
          ))}
        </div>
      ) : null}

      <div className="relative">
        <div
          ref={strip}
          onScroll={onScroll}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label={t.shop.gallery.photosOf({ name })}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(active + 1);
            if (e.key === "ArrowLeft") go(active - 1);
          }}
          className="petal scrollbar-none flex snap-x snap-mandatory overflow-x-auto border border-glass bg-charcoal"
        >
          {images.map((img, i) => (
            <div key={img.url} className="relative aspect-[4/5] w-full shrink-0 snap-center snap-always">
              <div className={clsx("absolute inset-0", i === 0 && "cover-bloom")}>
                <Image
                  src={mediaUrl(img.url) ?? ""}
                  alt={img.alt || t.shop.gallery.photoAlt({ name, i: i + 1 })}
                  fill
                  sizes="(min-width: 1024px) 34rem, (min-width: 768px) 45vw, 100vw"
                  priority={i === 0}
                  loading={i === 0 ? undefined : "lazy"}
                  className="object-cover"
                />
              </div>
            </div>
          ))}
        </div>
        {images.length > 1 ? (
          <>
            <span className="glass absolute top-4 right-4 rounded-full px-3 py-1 text-micro text-pearl tabular-nums md:hidden">
              {t.shop.gallery.counter({ i: active + 1, n: images.length })}
            </span>
            <div className="mt-4 flex justify-center gap-2 md:hidden">
              {images.map((img, i) => (
                <button
                  key={img.url}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={t.shop.gallery.show({ i: i + 1, n: images.length })}
                  aria-current={active === i}
                  className="grid size-11 place-items-center"
                >
                  <span
                    className={clsx(
                      "block h-1.5 rounded-full transition-[width,background-color] duration-300",
                      active === i ? "w-5 bg-magenta" : "w-1.5 bg-ash/40",
                    )}
                  />
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Buy box: option picker, price, stock in words, quantity and add-to-bag through the shared cart. */
export function BuyBox({ product }: { product: Product }) {
  const { t } = useT();
  const cart = useCart();
  const firstInStock = product.variants.find((v) => (v.retail_available_qty ?? v.available_qty) > 0) ?? product.variants[0];
  const [variantId, setVariantId] = useState(firstInStock?.variant_id);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const variant = product.variants.find((v) => v.variant_id === variantId) ?? product.variants[0];
  const available = variant ? Math.max(variant.retail_available_qty ?? variant.available_qty, 0) : 0;
  const inBag = cart.items.find((i) => i.variantId === variant?.variant_id)?.quantity ?? 0;
  const canAdd = Math.max(0, available - inBag);

  useEffect(() => {
    setQty((q) => Math.max(1, Math.min(q, Math.max(canAdd, 1))));
  }, [canAdd]);

  if (!variant) return null;
  const stock = stockTone(available, t);
  const pricesDiffer = new Set(product.variants.map((v) => v.price_minor)).size > 1;

  const add = () => {
    cart.addItem({
      variantId: variant.variant_id,
      productName: product.name,
      variantName: variant.variant_name,
      priceMinor: variant.price_minor,
      quantity: qty,
      maxQty: available,
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2400);
  };

  return (
    <div>
      <p className="font-display text-display-s leading-none tabular-nums">{fcfa(variant.price_minor * (qty || 1))}</p>
      {qty > 1 ? <p className="mt-2 text-small text-ash">{t.shop.buy.each({ price: fcfa(variant.price_minor) })}</p> : null}

      {product.variants.length > 1 ? (
        <fieldset className="mt-8">
          <legend className="text-small text-ash">{t.shop.buy.size}</legend>
          <div role="radiogroup" className="mt-3 flex flex-wrap gap-2">
            {product.variants.map((v) => {
              const vQty = v.retail_available_qty ?? v.available_qty;
              const selected = v.variant_id === variant.variant_id;
              return (
                <button
                  key={v.variant_id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setVariantId(v.variant_id)}
                  className={clsx(
                    "relative min-h-11 rounded-full border px-5 py-2 text-left text-small transition-[border-color,background-color,box-shadow] duration-200",
                    selected
                      ? "border-magenta bg-magenta/15 text-pearl shadow-[0_0_20px_-8px_rgb(255_30_138/0.9)]"
                      : "border-glass text-pearl/90 hover:border-glass-strong",
                    vQty <= 0 && "text-ash line-through decoration-ash/60",
                  )}
                >
                  {v.variant_name}
                  {pricesDiffer ? <span className="ml-2 text-ash no-underline">{fcfa(v.price_minor)}</span> : null}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <p className="mt-6 text-small text-ash">{variant.variant_name}</p>
      )}

      <div className="mt-6">
        <StatusDot tone={stock.tone}>{stock.text}</StatusDot>
      </div>

      <div className="mt-8 flex items-stretch gap-3">
        <div className="glass petal-sm flex h-13 items-center" role="group" aria-label={t.shop.buy.quantity}>
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1 || available <= 0}
            aria-label={t.shop.buy.fewer}
            className="grid h-full w-11 place-items-center text-lede text-pearl disabled:opacity-35"
          >
            −
          </button>
          <span className="w-8 text-center tabular-nums" aria-live="polite">
            {qty}
          </span>
          <button
            type="button"
            onClick={() => setQty((q) => Math.min(canAdd, q + 1))}
            disabled={qty >= canAdd}
            aria-label={t.shop.buy.more}
            className="grid h-full w-11 place-items-center text-lede text-pearl disabled:opacity-35"
          >
            +
          </button>
        </div>
        <Button size="lg" className="flex-1" onClick={add} disabled={canAdd <= 0}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={added ? "added" : available <= 0 ? "out" : canAdd <= 0 ? "max" : "add"}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={transition.petal}
            >
              {added ? t.shop.buy.added : available <= 0 ? t.shop.buy.soldOut : canAdd <= 0 ? t.shop.buy.allInBag : t.shop.buy.add}
            </motion.span>
          </AnimatePresence>
        </Button>
      </div>
      <div className="mt-3 min-h-6 text-small">
        {added ? (
          <button type="button" onClick={cart.open} className="text-magenta hover:text-rose">
            {t.shop.buy.viewBag}
          </button>
        ) : available <= 0 ? (
          <p className="text-ash">{t.shop.buy.backSoon}</p>
        ) : inBag ? (
          <p className="text-ash">{t.shop.buy.inBag({ n: inBag })}</p>
        ) : null}
      </div>
    </div>
  );
}
