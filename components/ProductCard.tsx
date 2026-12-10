"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { useCart } from "@/components/providers";
import { StatusDot } from "@/components/ui";
import { mediaUrl } from "@/lib/api";
import { fcfa } from "@/lib/format";
import type { Messages } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";
import type { Product } from "@/lib/types";

export function stockTone(qty: number, t: Messages): { tone: "open" | "low" | "closed"; text: string } {
  if (qty <= 0) return { tone: "closed", text: t.shop.stock.soldOut };
  if (qty <= 5) return { tone: "low", text: t.shop.stock.onlyLeft({ n: qty }) };
  return { tone: "open", text: t.shop.stock.inStock };
}

/**
 * Bloom states for the cover photo:
 * - "css": server-rendered default. A CSS keyframe blooms it on load (works before hydration and without JS).
 * - "bud": after hydration, cards still below the fold fold into a single petal bud...
 * - "open": ...and unfurl once they scroll into view and their lazy-loaded photo has arrived.
 */
type Bloom = "css" | "bud" | "open";

export function ProductCard({
  product,
  index = 0,
  sizes = "(min-width: 1024px) 23vw, (min-width: 480px) 46vw, 92vw",
  priority = false,
}: {
  product: Product;
  /** First visible row: load the photo eagerly so it counts toward a fast first paint (LCP). */
  priority?: boolean;
  /** Position in its list: staggers the on-load bloom. */
  index?: number;
  sizes?: string;
}) {
  const { t } = useT();
  const cart = useCart();
  const [variantId, setVariantId] = useState(product.variants[0]?.variant_id);
  const [added, setAdded] = useState(false);
  const [bloom, setBloom] = useState<Bloom>("css");
  const [delayMs, setDelayMs] = useState((index % 4) * 90);
  const mediaRef = useRef<HTMLAnchorElement>(null);

  const cover = product.images?.[0] ?? (product.image_url ? { url: product.image_url, alt: product.name } : null);
  const src = mediaUrl(cover?.url);

  useLayoutEffect(() => {
    const el = mediaRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return; // on screen now: the CSS bloom is already playing
    setBloom("bud");
    let timer = 0;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((e) => e.isIntersecting);
        if (!entry) return;
        io.disconnect();
        // Stagger by the column the card actually sits in, whatever the grid or rail layout.
        const box = entry.boundingClientRect;
        const col = Math.max(0, Math.round(box.left / Math.max(box.width, 1)));
        setDelayMs(Math.min(col, 4) * 110);
        const img = el.querySelector("img");
        const open = () => setBloom("open");
        if (!img || img.complete) return open();
        img.addEventListener("load", open, { once: true });
        img.addEventListener("error", open, { once: true });
        timer = window.setTimeout(open, 1600); // never leave a card folded on a slow network
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  const variant = product.variants.find((v) => v.variant_id === variantId) ?? product.variants[0];
  if (!variant) return null;
  const qty = variant.retail_available_qty ?? variant.available_qty;
  const stock = stockTone(qty, t);
  const href = `/shop/${product.product_id}`;

  const add = () => {
    cart.addItem({
      variantId: variant.variant_id,
      productName: product.name,
      variantName: variant.variant_name,
      priceMinor: variant.price_minor,
      quantity: 1,
      maxQty: Math.max(qty, 0),
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  };

  return (
    <article className="group petal flex h-full flex-col overflow-hidden border border-glass bg-charcoal transition-colors duration-300 hover:border-glass-strong">
      <Link
        ref={mediaRef}
        href={href}
        tabIndex={-1}
        aria-hidden
        data-bloom-wrap={bloom}
        className="relative block aspect-[4/5] overflow-hidden bg-[radial-gradient(80%_60%_at_50%_100%,rgb(255_30_138/0.22),transparent_70%),linear-gradient(170deg,#1d1a1f,#121013)]"
      >
        {/* While folded: a single glowing petal at the base of the frame, the bud the photo opens from. */}
        <svg aria-hidden viewBox="0 0 40 60" className="bloom-stem absolute bottom-[6%] left-1/2 h-[22%] w-auto -translate-x-1/2 opacity-0">
          <path
            d="M20 58 C 6 42, 6 18, 20 2 C 34 18, 34 42, 20 58 Z"
            fill="rgb(255 30 138 / 0.12)"
            stroke="rgb(255 133 192 / 0.8)"
            strokeWidth="1"
          />
        </svg>
        <div
          data-bloom={bloom === "bud" ? "bud" : undefined}
          className={clsx("petal-bloom absolute inset-0", bloom === "css" && "cover-bloom")}
          style={
            {
              "--bloom-delay": `${delayMs}ms`,
              animationDelay: bloom === "css" ? `${(0.1 + delayMs / 1000).toFixed(2)}s` : undefined,
            } as CSSProperties
          }
        >
          <div className="relative size-full transition-transform duration-700 ease-petal group-hover:scale-[1.04] group-focus-within:scale-[1.04]">
            {src ? (
              <Image src={src} alt={cover?.alt || product.name} fill sizes={sizes} priority={priority} loading={priority ? undefined : "lazy"} className="object-cover" />
            ) : (
              // No photo yet: the product's initial as an editorial monogram.
              <div className="relative grid size-full place-items-center bg-[radial-gradient(110%_80%_at_30%_15%,rgb(255_30_138/0.28),transparent_62%),linear-gradient(165deg,#221f25,#121013)]">
                <span className="font-display text-[7rem] leading-none text-transparent [-webkit-text-stroke:1px_rgb(255_133_192/0.75)]">
                  {product.name.trim().charAt(0)}
                </span>
                <span className="absolute bottom-4 text-micro text-ash">{t.shop.card.photoSoon}</span>
              </div>
            )}
          </div>
        </div>
        {product.images && product.images.length > 1 ? (
          <span className="glass absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-micro text-pearl/90 tabular-nums">
            {t.shop.card.photos({ n: product.images.length })}
          </span>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="text-micro text-rose">{t.shop.line[product.brand_line] ?? product.brand_line}</p>
        <h3 className="font-display text-xl leading-snug">
          <Link href={href} className="inline-flex min-h-11 items-center transition-colors hover:text-rose">
            {product.name}
          </Link>
        </h3>
        {product.variants.length > 1 ? (
          <select
            aria-label={t.shop.card.sizeFor({ name: product.name })}
            value={variantId}
            onChange={(e) => setVariantId(e.target.value)}
            className="rounded-full border border-glass bg-charcoal-2 px-4 py-2 text-small"
          >
            {product.variants.map((v) => (
              <option key={v.variant_id} value={v.variant_id}>
                {v.variant_name}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-small text-ash">{variant.variant_name}</p>
        )}
        <div className="mt-auto flex items-center justify-between pt-2">
          <div>
            <p className="font-display text-lg tabular-nums">{fcfa(variant.price_minor)}</p>
            <StatusDot tone={stock.tone}>{stock.text}</StatusDot>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={transition.petal}
            onClick={add}
            disabled={qty <= 0}
            aria-label={t.shop.card.addToBag({ name: product.name })}
            className={clsx(
              "relative grid size-11 place-items-center overflow-hidden rounded-full border text-pearl transition-[background,border-color,box-shadow] duration-300",
              qty > 0
                ? "border-magenta/70 bg-magenta/10 hover:bg-magenta hover:shadow-[0_0_24px_-4px_rgb(255_30_138/0.9)]"
                : "border-glass opacity-40",
            )}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={added ? "done" : "add"}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={transition.badge}
                aria-hidden
              >
                {added ? "✓" : "+"}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </article>
  );
}
