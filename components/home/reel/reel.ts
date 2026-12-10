import type { CmsSlot } from "@/lib/types";

/** A SERVICE_REEL item as the public API returns it. */
export type ReelItem = CmsSlot & { is_active?: boolean };

/**
 * Built-in category tokens; the admin's business line codes (BROWS, MAKEUP...) join them at runtime.
 * Labels and "Book ..." buttons: `t.home.reel.categories`, else the line's own name.
 */
export const REEL_CATEGORIES = ["NAILS", "LASHES", "FACIALS", "SPA", "PIERCING"] as const;

/** A category token: a built-in one or a business line code. */
export type ReelCategory = string;

/** Categories that are not business lines, so they never hide when a line is switched off. */
export const NON_LINE_CATEGORIES = new Set(["FACIALS"]);

/**
 * The category lives in the slot key: REEL_<CATEGORY>_<id>. Line codes may hold "_", so the longest
 * known category the key starts with wins.
 */
export function categoryOf(slotKey: string, known: readonly string[] = REEL_CATEGORIES): ReelCategory | null {
  const key = slotKey.toUpperCase();
  let best: string | null = null;
  for (const c of known) if (key.startsWith(`REEL_${c}_`) && (!best || c.length > best.length)) best = c;
  return best;
}

/** Media type comes from the file extension: .mp4, .webm and .mov are video, anything else is a photo. */
export function isVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const path = (url.split(/[?#]/)[0] ?? "").toLowerCase();
  return /\.(mp4|webm|mov)$/.test(path);
}

/** True when the visitor asked for less motion or less data, so videos wait for a tap. */
export function autoplayAllowed(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !conn?.saveData;
}
