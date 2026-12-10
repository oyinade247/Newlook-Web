import { ApiError } from "@/lib/api";
import { dateTimeShort } from "@/lib/format";
import type { Locale } from "@/lib/i18n/config";

/**
 * Types for the Sell screens (orders, products, treatments). Kept local to this area.
 * Labels for the codes below live in the console messages (a.orders.*, a.products.*, a.catalog.*).
 */

export type Page<T> = { items: T[]; total: number; limit: number; offset: number };

/* ------------------------------------------------------------------ shop orders */

export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAID_PROCESSING"
  | "AWAITING_APPOINTMENT_PICKUP"
  | "PICKUP_UNLINKED_ACTION_REQUIRED"
  | "READY_FOR_PICKUP"
  | "SHIPPED"
  | "FULFILLED"
  | "CANCELLED"
  | "REFUNDED";

export type FulfillmentMode = "DELIVERY" | "STANDARD_STORE_PICKUP" | "APPOINTMENT_PICKUP";

export type OrderItem = { variant_id: string; sku: string; name: string; quantity: number; unit_price_minor: number; line_total_minor: number };

export type RetailOrder = {
  id: string;
  order_number: string;
  customer_id: string;
  customer_full_name?: string | null;
  customer_phone_e164?: string | null;
  fulfillment_mode: FulfillmentMode;
  pickup_appointment_id: string | null;
  scheduled_pickup_utc: string | null;
  pickup_deadline_utc: string | null;
  shipping_address: Record<string, unknown> | null;
  shipping_fee_minor: number;
  subtotal_minor: number;
  total_minor: number;
  status: OrderStatus;
  version: number;
  created_at_utc: string | null;
  items: OrderItem[];
};

export function statusTone(s: OrderStatus): "positive" | "attention" | "neutral" | "negative" {
  if (s === "PAID_PROCESSING" || s === "PICKUP_UNLINKED_ACTION_REQUIRED") return "attention";
  if (s === "FULFILLED") return "positive";
  if (s === "CANCELLED" || s === "REFUNDED") return "negative";
  return "neutral";
}

/* ------------------------------------------------------------------ products */

export type BrandLine = "NEWLOOK_SIGNATURE" | "WHITE_LABEL_PRO" | "ACADEMY_SUPPLY";
/** Display order for the brand-line picker. */
export const BRAND_LINES: BrandLine[] = ["NEWLOOK_SIGNATURE", "WHITE_LABEL_PRO", "ACADEMY_SUPPLY"];

export type StockPool = "RETAIL_FLOOR" | "ACADEMY_VAULT";

export type ProductVariant = {
  id: string;
  product_id: string;
  sku: string;
  variant_name: string;
  price_minor: number;
  weight_grams: number;
  is_active: boolean;
  available_qty?: number;
  retail_available_qty?: number;
  academy_available_qty?: number;
  stock?: Partial<Record<StockPool, { on_hand: number; reserved: number; available: number }>>;
};

export type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  brand_line: BrandLine;
  description: string;
  is_active: boolean;
  created_at_utc?: string;
  /** Ordered photos; the first is the cover. */
  images?: ProductImage[];
  image_url?: string | null;
  variants: ProductVariant[];
};

export type ProductImage = { url: string; alt: string };

/** Cover photo path (pass through mediaUrl()). */
export const coverOf = (p: AdminProduct): string | null => p.images?.[0]?.url ?? p.image_url ?? null;

/** 409 codes the API returns when a product or option can't be deleted and should be hidden instead. */
export function isDeleteBlocked(e: unknown): boolean {
  return e instanceof ApiError && e.status === 409 && ["PRODUCT_HAS_ORDERS", "PRODUCT_HAS_STOCK", "PRODUCT_IN_STARTER_KIT"].includes(e.code ?? "");
}

export type InventoryView = { variant_id: string; stock_pool: StockPool; on_hand_qty: number; reserved_qty: number; available_qty: number };

export const LOW_STOCK = 5;

/* ------------------------------------------------------------------ treatments */

/** A business line code: the list comes from the API (lib/businessLines.ts). */
export type Discipline = string;
export type ServiceCategory = "FULL_SET" | "INFILL" | "REMOVAL" | "STANDARD_TREATMENT" | "PRACTICAL_TRAINING";
export type RoomType = "NAIL_DESK" | "LASH_BED" | "PIERCING_BAY" | "SPA_SUITE" | "TREATMENT_ROOM" | "ACADEMY_LAB";

/** Display order for the pickers. */
export const DISCIPLINES: Discipline[] = ["NAILS", "LASHES", "PIERCING", "SPA", "STUDENT_TRAINING"];
export const SERVICE_CATEGORIES: ServiceCategory[] = ["STANDARD_TREATMENT", "FULL_SET", "INFILL", "REMOVAL", "PRACTICAL_TRAINING"];
export const ROOM_TYPES: RoomType[] = ["NAIL_DESK", "LASH_BED", "PIERCING_BAY", "SPA_SUITE", "TREATMENT_ROOM", "ACADEMY_LAB"];

export type AdminService = {
  id: string;
  sku_code: string;
  name: string;
  discipline: Discipline;
  service_category: ServiceCategory;
  required_skill_code: string;
  required_resource_type: RoomType | null;
  base_price_minor: number;
  min_deposit_minor: number;
  deposit_percentage: number;
  base_duration_mins: number;
  sterilization_buffer_mins: number;
  required_waiver_code: string | null;
  requires_id_verification: boolean;
  has_precheckout_safety_gate: boolean;
  allowed_addon_ids: string[];
  is_active: boolean;
};

export type AdminAddon = {
  id: string;
  code: string;
  name: string;
  price_minor: number;
  additional_duration_mins: number;
  additional_buffer_mins: number;
  max_quantity: number;
  requires_id_verification: boolean;
  is_active: boolean;
};

export type AdminPackage = {
  id: string;
  package_code: string;
  name: string;
  description: string;
  primary_discipline: Discipline;
  required_skill_code: string;
  required_resource_type: RoomType | null;
  included_service_ids: string[];
  package_price_minor: number;
  min_deposit_minor: number;
  deposit_percentage: number;
  package_duration_mins: number;
  sterilization_buffer_mins: number;
  allowed_addon_ids: string[];
  is_active: boolean;
};

/* ------------------------------------------------------------------ helpers */

export function isConflict(e: unknown): boolean {
  return e instanceof ApiError && e.status === 409 && e.code === "VERSION_CONFLICT";
}

/** True when the server doesn't have this route yet (as opposed to "this record doesn't exist"). */
export function isMissingRoute(e: unknown): boolean {
  return e instanceof ApiError && (e.status === 405 || (e.status === 404 && (e.code === "NOT_FOUND" || e.code === "HTTP_ERROR")));
}

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

/** Code from a name, e.g. "Gel manicure" -> "GEL-MANICURE-4F2A". Used for SKUs and catalogue codes. */
export function codeFrom(name: string, max = 48): string {
  const base = slugify(name).toUpperCase().slice(0, max - 5) || "ITEM";
  return `${base}-${Math.random().toString(16).slice(2, 6).toUpperCase()}`;
}

/** "7 Jun, 14:30" / "7 juin, 14:30" in studio time; empty when there's no date. */
export function shortDate(iso: string | null | undefined, locale: Locale): string {
  return iso ? dateTimeShort(iso, locale) : "";
}
