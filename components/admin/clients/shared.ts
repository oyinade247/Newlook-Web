import { prettyCode } from "@/lib/businessLines";
import { STUDIO_TZ } from "@/lib/format";
import type { AdminMessages } from "@/lib/i18n/admin";

import type { Tone } from "@/components/admin/kit";

export type Page<T> = { items: T[]; total: number; limit: number; offset: number };

export type ClientRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone_e164: string | null;
  joined_at_utc: string;
  bookings: number;
  last_visit_utc: string | null;
  next_visit_utc: string | null;
  spent_minor: number;
  store_credit_minor: number;
  is_student: boolean;
  id_status: string | null;
};

export type ClientPayment = { id: string; amount_minor: number; status: string; provider: string; channel: string | null; at_utc: string };

export type ClientProfile = {
  id: string;
  full_name: string;
  email: string | null;
  phone_e164: string | null;
  date_of_birth: string | null;
  joined_at_utc: string;
  store_credit_minor: number;
  spent_minor: number;
  bookings: { id: string; reference: string; status: string; name: string; start_utc: string; total_minor: number }[];
  orders: { id: string; number: string; status: string; total_minor: number; created_at_utc: string }[];
  enrolments: { id: string; status: string; program: string; total_minor: number; balance_minor: number }[];
  payments: ClientPayment[];
  id_documents: { id: string; status: string; document_type: string; uploaded_at_utc: string }[];
  notes: string | null;
  notes_updated_at_utc: string | null;
};

export type PaymentRow = ClientPayment & { reference: string | null; customer_id: string | null; customer_name: string | null; for: string };

export const NOTES_MAX = 4000;

type PaymentsCopy = AdminMessages["payments"];

/** "bookings+shop" → "Bookings + Shop". */
export const paymentFor = (value: string, m: PaymentsCopy) =>
  value
    .split("+")
    .filter(Boolean)
    .map((part) => m.for[part] ?? prettyCode(part))
    .join(" + ");

/** "Online · Mobile Money", "At the desk · Cash". */
export function paymentMethod(p: { provider: string; channel: string | null }, m: PaymentsCopy) {
  const provider = m.provider[p.provider] ?? prettyCode(p.provider);
  const channel = p.channel ? (m.channel[p.channel.toLowerCase()] ?? prettyCode(p.channel)) : null;
  return channel ? `${provider} · ${channel}` : provider;
}

export const paymentStatus = (status: string, m: PaymentsCopy) => m.status[status] ?? prettyCode(status);
export const paymentTone = (status: string): Tone => (status === "SUCCESS" ? "positive" : status === "REFUND_PENDING" ? "attention" : "neutral");

/** Studio date of a UTC instant, for /admin/today?date=. */
export const studioDate = (isoUtc: string) => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(new Date(isoUtc));
