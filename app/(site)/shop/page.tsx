import type { Metadata } from "next";

import { ShopView } from "@/components/shop/ShopView";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { emptyPage, safe } from "@/lib/server";
import type { Paginated, Product } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.shop.metaTitle };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sp = await searchParams;
  const q = ((Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "").trim().slice(0, 80);
  const load = (brandLine?: string) => {
    const qs = new URLSearchParams({ limit: "60", location_id: STUDIO_LOCATION_ID });
    if (q) qs.set("q", q);
    if (brandLine) qs.set("brand_line", brandLine);
    return safe(() => api<Paginated<Product>>(`/commerce/products?${qs.toString()}`, { revalidate: 60 }), emptyPage<Product>());
  };
  // The client shop (academy supplies hidden by the API) and the student shop; the page shows the one for
  // the signed-in account, which only the browser knows.
  const [clients, supplies] = await Promise.all([load(), load("ACADEMY_SUPPLY")]);

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10 md:pt-16">
      <ShopView
        q={q}
        clientList={{ items: clients.data.items, failed: clients.failed }}
        supplyList={{ items: supplies.data.items, failed: supplies.failed }}
      />
    </div>
  );
}
