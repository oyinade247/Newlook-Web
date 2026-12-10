import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { OfflineNote } from "@/components/Offline";
import { ProductCard } from "@/components/ProductCard";
import { ProductAudienceGate } from "@/components/shop/ProductAudienceGate";
import { BuyBox, ProductGallery } from "@/components/shop/ProductDetail";
import { ApiError, api, getProducts } from "@/lib/api";
import { STUDIO_LOCATION_ID } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { emptyPage, safe } from "@/lib/server";
import type { Paginated, Product } from "@/lib/types";

type Loaded = { product: Product | null; missing: boolean };

const loadProduct = cache(async (id: string): Promise<Loaded> => {
  try {
    const product = await api<Product>(`/commerce/products/${encodeURIComponent(id)}?location_id=${STUDIO_LOCATION_ID}`, {
      revalidate: 30,
    });
    return { product, missing: false };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 422)) return { product: null, missing: true };
    return { product: null, missing: false };
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { product } = await loadProduct(id);
  return product ? { title: product.name, description: product.description.slice(0, 160) } : { title: (await getT()).t.shop.metaTitle };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ product, missing }, { t }] = await Promise.all([loadProduct(id), getT()]);
  if (missing) notFound();
  if (!product) {
    return (
      <div className="mx-auto max-w-6xl px-5 pt-12">
        <OfflineNote />
      </div>
    );
  }

  // "More" stays in the product's own shop: academy supplies next to academy supplies, client products otherwise.
  const supply = product.brand_line === "ACADEMY_SUPPLY";
  const others = await safe(
    () =>
      supply
        ? api<Paginated<Product>>(`/commerce/products?limit=60&location_id=${STUDIO_LOCATION_ID}&brand_line=ACADEMY_SUPPLY`, { revalidate: 60 })
        : getProducts(),
    emptyPage<Product>(),
  );
  const images = product.images?.length
    ? product.images
    : product.image_url
      ? [{ url: product.image_url, alt: product.name }]
      : [];
  const more = others.data.items
    .filter((p) => p.product_id !== product.product_id && p.variants.length)
    .sort((a, b) => Number(!!b.images?.length) - Number(!!a.images?.length))
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl px-5 pt-6 md:pt-10">
      <ProductAudienceGate brandLine={product.brand_line}>
      <nav aria-label={t.shop.product.breadcrumb} className="mb-6 text-small text-ash">
        <Link href="/shop" className="hover:text-pearl">
          {t.shop.product.shop}
        </Link>
        <span aria-hidden className="mx-2 text-ash/50">
          /
        </span>
        <span className="text-pearl/80">{product.name}</span>
      </nav>

      <div className="grid gap-10 md:grid-cols-[1.1fr_1fr] md:gap-14">
        <ProductGallery images={images} name={product.name} />

        <div className="md:sticky md:top-24 md:self-start">
          <p className="text-small text-rose">{t.shop.line[product.brand_line] ?? product.brand_line}</p>
          <h1 className="settle-in mt-2 text-display-s md:text-display-m">{product.name}</h1>
          {product.description ? (
            <p className="settle-in mt-5 max-w-[48ch] text-lede leading-relaxed text-pearl/85" style={{ animationDelay: "0.1s" }}>
              {product.description}
            </p>
          ) : null}
          <div className="mt-8 border-t border-glass pt-8">
            <BuyBox product={product} />
          </div>
          <ul className="mt-8 space-y-3 border-t border-glass pt-6 text-small text-ash">
            <li className="flex gap-3">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-rose" />
              {t.shop.product.collect}
            </li>
            <li className="flex gap-3">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-rose" />
              {t.shop.product.chosen}
            </li>
          </ul>
        </div>
      </div>

      {more.length ? (
        <section aria-labelledby="more-heading" className="mt-24 md:mt-32">
          <h2 id="more-heading" className="mb-8 text-display-s">
            {supply ? t.students.shop.more : t.shop.product.more}
          </h2>
          <div className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0">
            {more.map((p, i) => (
              <div key={p.product_id} className="w-[68vw] max-w-72 shrink-0 snap-start md:w-auto md:max-w-none">
                <ProductCard product={p} index={i} sizes="(min-width: 768px) 23vw, 68vw" />
              </div>
            ))}
          </div>
        </section>
      ) : null}
      </ProductAudienceGate>
    </div>
  );
}
