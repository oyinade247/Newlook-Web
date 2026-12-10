"use client";

import { Badge } from "@/components/admin/kit";
import { useAdminT } from "@/lib/i18n/admin/client";

import { LOW_STOCK } from "./shared";

/** Shop-stock status: "Sold out" at zero, attention badge at 5 or fewer, nothing otherwise. */
export function StockBadge({ qty }: { qty: number | undefined }) {
  const { a } = useAdminT();
  if (qty === undefined) return null;
  if (qty <= 0) return <Badge tone="attention">{a.products.stock.soldOut}</Badge>;
  if (qty <= LOW_STOCK) return <Badge tone="attention">{a.products.stock.low}</Badge>;
  return null;
}
