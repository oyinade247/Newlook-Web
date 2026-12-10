import { api } from "@/lib/api";
import { STUDIO_TZ } from "@/lib/format";
import type { VisitAvailability } from "@/lib/types";

export const MAX_TREATMENTS_PER_VISIT = 4;

export type VisitRequestItem = { service_id?: string; package_id?: string; addon_ids: string[]; preferred_staff_id?: string };

/** Start times where every treatment fits back to back, in the given order, with the combined quote. */
export const fetchVisitAvailability = (
  body: { location_id: string; target_date: string; items: VisitRequestItem[]; customer_id?: string },
  auth = true,
) => api<VisitAvailability>("/scheduling/availability/visit", { method: "POST", body, auth, cache: "no-store" });

/** Studio-time calendar day of a UTC instant, YYYY-MM-DD. */
export const studioDay = (isoUtc: string) => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(new Date(isoUtc));

/** "09:00" in studio time. */
export const studioHHMM = (isoUtc: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: STUDIO_TZ }).format(new Date(isoUtc));

let seq = 0;
export const draftKey = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Move the item at `from` by `delta` places (up = -1, down = +1). */
export function moveItem<T>(list: T[], from: number, delta: number): T[] {
  const to = from + delta;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it!);
  return next;
}
