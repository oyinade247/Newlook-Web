/**
 * i18n entry for code that is neither a hook nor a server component (plain helpers, lib/api).
 * Client components: `useT()` from "@/lib/i18n/client". Server components: `getT()` from
 * "@/lib/i18n/server". Console components: `useAdminT()` from "@/lib/i18n/admin/client".
 */
import type { Locale } from "./config";
import en, { type Messages } from "./en";
import fr from "./fr";
import type { ErrorCode } from "./messages/en/errors";

export * from "./config";
export type { Messages };

export const messages: Record<Locale, Messages> = { en, fr };

type ProblemLike = { code?: string; detail?: string; title?: string; status?: number };

/** API problem -> message in `locale`: mapped by `code`, else the API's own `detail`. */
export function localizeProblem(problem: ProblemLike, locale: Locale): string {
  const errs = messages[locale].errors;
  const entry = problem.code ? errs.codes[problem.code as ErrorCode] : undefined;
  if (entry !== undefined) {
    const text = typeof entry === "function" ? entry(problem.detail ?? "") : entry;
    if (text) return text;
  }
  return problem.detail || problem.title || errs.generic;
}

/** Any thrown value -> readable message in `locale`. ApiErrors are localised by code. */
export function errorText(e: unknown, locale: Locale): string {
  if (e && typeof e === "object" && "problem" in e && (e as { problem?: unknown }).problem) {
    return localizeProblem((e as { problem: ProblemLike }).problem, locale);
  }
  if (e instanceof Error && e.message) return e.message;
  return messages[locale].errors.generic;
}
