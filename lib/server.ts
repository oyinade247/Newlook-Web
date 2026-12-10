import type { Paginated } from "./types";

/** Server-side fetch that degrades to an empty result (and an explanation) instead of crashing a page. */
export async function safe<T>(load: () => Promise<T>, fallback: T): Promise<{ data: T; failed: boolean }> {
  try {
    return { data: await load(), failed: false };
  } catch {
    return { data: fallback, failed: true };
  }
}

export const emptyPage = <T,>(): Paginated<T> => ({ items: [], total: 0, limit: 0, offset: 0 });
