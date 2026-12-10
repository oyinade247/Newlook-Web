"use client";

import { useMemo } from "react";

import { useT } from "../client";
import { adminMessages, type AdminMessages } from "./index";

/**
 * Console strings: `const { a, t, fmt, err } = useAdminT();` -> `a.today.title` for console copy,
 * `t.common.save` / `t.errors` for shared site words, `fmt` for dates, `err(e)` for caught errors.
 */
export function useAdminT() {
  const base = useT();
  return useMemo(() => ({ ...base, a: adminMessages[base.locale] as AdminMessages }), [base]);
}
