/* Guest shop checkout: API calls, Côte d'Ivoire phone formatting, and the small amount of browser storage
   a guest needs (their details for this tab, and the order links they've created on this device). */

import { api, type CheckoutRequest } from "./api";
import type { CheckoutSession } from "./types";

export type GuestDetails = { full_name: string; email: string; phone: string };

export type CheckoutLine = {
  vertical_type: "RETAIL_ORDER" | "APPOINTMENT" | "ACADEMY_ENROLLMENT" | string;
  vertical_entity_id: string;
  description: string;
  contract_amount_minor: number;
  payable_now_minor: number;
  deferred_amount_minor: number;
};

export type CheckoutInvoice = {
  invoice_id: string;
  invoice_number: string;
  status: string;
  amount_due_minor: number;
  amount_paid_minor: number;
  paid_at_utc: string | null;
  created_at_utc: string;
};

/** The full session body the API renders (members' verify and the guest order link return the same shape). */
export type DetailedCheckoutSession = CheckoutSession & {
  settled_at_utc?: string | null;
  line_items?: CheckoutLine[];
  invoices?: CheckoutInvoice[];
  order_link_token?: string;
  /** Shop orders: the order itself (items, order number, pickup), so the order page works on any device. */
  retail_order?: {
    order_number: string;
    fulfillment_mode: string;
    status: string;
    pickup_deadline_utc: string | null;
    total_minor: number;
    items: { name: string; sku: string; quantity: number; unit_price_minor: number; line_total_minor: number }[];
  } | null;
};

export type GuestCheckoutRequest = {
  location_id: string;
  currency: "XOF";
  guest: { full_name: string; email: string; phone_e164: string };
  retail_order: NonNullable<CheckoutRequest["retail_order"]>;
};

export const createGuestCheckout = (body: GuestCheckoutRequest, idempotencyKey: string) =>
  api<DetailedCheckoutSession>("/checkout/guest-sessions", { method: "POST", body, idempotencyKey });

export const getGuestCheckout = (sessionId: string, token: string) =>
  api<DetailedCheckoutSession>(`/checkout/guest-sessions/${encodeURIComponent(sessionId)}?token=${encodeURIComponent(token)}`, {
    cache: "no-store",
  });

/* ------------------------------------------------------------------ phone (Côte d'Ivoire) */

/** True when the customer is typing an international number ("+234 803 ..." or "00234 ..."). */
const isInternational = (input: string) => {
  const t = input.trim();
  return (t.startsWith("+") || t.startsWith("00")) && !/^(\+|00)\s*225/.test(t);
};

/** Ivorian local digits without the country code: "+225 07 12 34 56 78" and "0712345678" give "0712345678". */
function localDigits(input: string): string {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("00225")) d = d.slice(5);
  else if (d.startsWith("225") && d.length > 10) d = d.slice(3);
  return d;
}

/** As the customer types: "07 12 34 56 78" for Ivorian numbers; international numbers are left as typed. */
export function formatCivPhone(input: string): string {
  if (isInternational(input)) return input.replace(/[^\d+ ]/g, "").replace(/\s+/g, " ");
  return localDigits(input).slice(0, 10).replace(/(\d{2})(?=\d)/g, "$1 ").trim();
}

/**
 * "07 12 34 56 78" -> "+2250712345678". Ivorian numbers have 10 digits since 2021 (mobiles 01 / 05 / 07,
 * landlines 21 / 25 / 27). International numbers ("+234 803 123 4567") are accepted as typed (8 to 15 digits).
 */
export function civPhoneToE164(input: string): string | null {
  if (isInternational(input)) {
    const d = input.replace(/\D/g, "").replace(/^00/, "");
    return /^[1-9]\d{7,14}$/.test(d) ? `+${d}` : null;
  }
  const d = localDigits(input);
  return /^\d{10}$/.test(d) ? `+225${d}` : null;
}

export const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/* ------------------------------------------------------------------ storage */

const DETAILS_KEY = "newlook.guest.details";
const ORDERS_KEY = "newlook.guestOrders";

export type StoredGuestDetails = GuestDetails;

export function loadGuestDetails(): StoredGuestDetails | null {
  try {
    const raw = window.sessionStorage.getItem(DETAILS_KEY);
    return raw ? (JSON.parse(raw) as StoredGuestDetails) : null;
  } catch {
    return null;
  }
}

export function saveGuestDetails(d: StoredGuestDetails | null) {
  try {
    if (d) window.sessionStorage.setItem(DETAILS_KEY, JSON.stringify(d));
    else window.sessionStorage.removeItem(DETAILS_KEY);
  } catch {
    /* private mode: details just won't survive a refresh */
  }
}

/** What we keep on this device for each guest order: the link to see it, plus a snapshot of the bag,
 *  because the order link API returns totals and the order number but not the individual products. */
export type GuestOrderRecord = {
  session_id: string;
  order_link_token: string;
  paystack_reference: string | null;
  email: string;
  full_name: string;
  created_at: string;
  items: { name: string; variant: string; quantity: number; unit_minor: number }[];
};

export function loadGuestOrders(): GuestOrderRecord[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_KEY);
    const list = raw ? (JSON.parse(raw) as GuestOrderRecord[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function rememberGuestOrder(rec: GuestOrderRecord) {
  try {
    const rest = loadGuestOrders().filter((r) => r.session_id !== rec.session_id);
    window.localStorage.setItem(ORDERS_KEY, JSON.stringify([rec, ...rest].slice(0, 20)));
  } catch {
    /* storage full or blocked: the receipt email still carries the link */
  }
}

/** Finds a stored guest order by session id or by the Paystack reference Paystack sends back. */
export function findGuestOrder(idOrReference: string | null | undefined): GuestOrderRecord | null {
  if (!idOrReference || typeof window === "undefined") return null;
  return loadGuestOrders().find((r) => r.session_id === idOrReference || r.paystack_reference === idOrReference) ?? null;
}

export const orderPath = (sessionId: string, token: string) => `/order/${sessionId}?token=${encodeURIComponent(token)}`;

/** "Retail order NL-ORD-20261130-53E0DF" -> "NL-ORD-20261130-53E0DF". */
export function orderNumberFrom(session: DetailedCheckoutSession | null): string | null {
  if (session?.retail_order?.order_number) return session.retail_order.order_number;
  for (const line of session?.line_items ?? []) {
    const m = /NL-ORD-[A-Z0-9-]+/i.exec(line.description);
    if (m) return m[0].toUpperCase();
  }
  return null;
}

export const PAID_STATUSES = new Set(["SETTLED", "SETTLED_LATE_RECOVERY"]);
