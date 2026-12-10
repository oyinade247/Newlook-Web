"use client";

import type { ReactNode } from "react";

import { LotusMark } from "@/components/LotusMark";
import { useStudentStatus } from "@/components/providers";
import { ButtonLink } from "@/components/ui";
import { useT } from "@/lib/i18n/client";

/**
 * A product opened by direct link, for the wrong audience: students only buy academy supplies, and
 * academy supplies are only for students. Shows a short note instead of a Buy box that would fail.
 */
export function ProductAudienceGate({ brandLine, children }: { brandLine: string; children: ReactNode }) {
  const { t } = useT();
  const { isStudent, audience } = useStudentStatus();
  const supply = brandLine === "ACADEMY_SUPPLY";
  const m = t.students.shop;
  let note: { title: string; body: string; cta: string } | null = null;
  if (isStudent && !supply) note = { title: m.productTitle, body: m.productBody, cta: m.browse };
  else if (!isStudent && supply && audience !== "staff") note = { title: m.supplyTitle, body: m.supplyBody, cta: m.backToShop };
  if (!note) return <>{children}</>;
  return (
    <div role="note" data-audience-note className="petal relative mx-auto mt-6 max-w-2xl overflow-hidden border border-glass bg-charcoal p-6 md:p-10">
      <LotusMark size={180} title="" className="pointer-events-none absolute -right-8 -bottom-10 opacity-15" />
      <p className="relative font-display text-2xl leading-tight md:text-3xl">{note.title}</p>
      <p className="relative mt-3 max-w-[48ch] text-ash">{note.body}</p>
      <ButtonLink href="/shop" className="relative mt-6">
        {note.cta}
      </ButtonLink>
    </div>
  );
}
