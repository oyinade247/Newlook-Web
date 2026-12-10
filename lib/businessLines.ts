import { api } from "./api";
import type { Locale } from "./i18n/config";

/**
 * Business lines (Nails, Lashes, Brows, ...): admin-managed in Admin → Treatments → Business lines.
 * A treatment's `discipline` is a line code. The public list holds only switched-on lines, in order.
 */
export type BusinessLine = {
  code: string;
  name_en: string;
  name_fr: string;
  tagline_en: string | null;
  tagline_fr: string | null;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  is_system: boolean;
  treatment_count: number;
};

/** Seconds the public list is cached for: switching a line off reaches the site within this window. */
export const LINES_TTL_S = 15;

/** Server components: the switched-on lines, cached briefly. */
export const getBusinessLines = () =>
  api<{ items: BusinessLine[] }>("/scheduling/business-lines", { revalidate: LINES_TTL_S, tags: ["business-lines"] }).then((r) =>
    [...r.items].sort((a, b) => a.display_order - b.display_order),
  );

/** "MAKEUP_ARTISTRY" → "Makeup artistry": the last resort when a code has no name anywhere. */
export const prettyCode = (code: string) => {
  const s = code.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const lineName = (l: Pick<BusinessLine, "name_en" | "name_fr">, locale: Locale) => (locale === "fr" ? l.name_fr || l.name_en : l.name_en || l.name_fr);
export const lineTagline = (l: Pick<BusinessLine, "tagline_en" | "tagline_fr">, locale: Locale) =>
  (locale === "fr" ? l.tagline_fr || l.tagline_en : l.tagline_en || l.tagline_fr) ?? "";

/** Label for a line code: the line's own name, else the existing translation, else the code made readable. */
export function makeLineLabel(lines: BusinessLine[] | null | undefined, locale: Locale, fallback: Record<string, string>) {
  return (code: string | null | undefined): string => {
    if (!code) return "";
    const line = lines?.find((l) => l.code === code);
    return line ? lineName(line, locale) : (fallback[code] ?? prettyCode(code));
  };
}

/** Codes in line order, then any extra codes (e.g. a line switched off since) in their given order. */
export function orderCodes(codes: Iterable<string>, lines: BusinessLine[] | null | undefined): string[] {
  const set = new Set(codes);
  const ordered = (lines ?? []).map((l) => l.code).filter((c) => set.has(c));
  return [...ordered, ...[...set].filter((c) => !ordered.includes(c))];
}

/** Suggest a line code from an English name: "Make-up & hair" → "MAKE_UP_HAIR". 2–32 of A–Z, 0–9, _. */
export const suggestCode = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);

export const CODE_RE = /^[A-Z0-9_]{2,32}$/;
