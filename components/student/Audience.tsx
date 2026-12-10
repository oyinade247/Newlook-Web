"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { LotusMark } from "@/components/LotusMark";
import { useStudentStatus } from "@/components/providers";
import { ButtonLink } from "@/components/ui";
import { getBranding } from "@/lib/api";
import { useT } from "@/lib/i18n/client";

/**
 * Who sees what (ADR-16 #34): confirmed students book classes and shop academy supplies only; signed-in
 * clients don't see the academy; signed-out visitors see everything so new students can find the academy.
 */

/** Renders its children for everyone except confirmed students (treatment menus, Book buttons). */
export function HideForStudents({ children }: { children: ReactNode }) {
  const { isStudent } = useStudentStatus();
  return isStudent ? null : <>{children}</>;
}

/** Renders its children for everyone except signed-in clients who aren't students (academy entry points). */
export function HideAcademyForClients({ children }: { children: ReactNode }) {
  const { audience } = useStudentStatus();
  return audience === "client" ? null : <>{children}</>;
}

/** Students see the "classes, not treatments" note instead of a booking flow. */
export function StudentBookingGate({ children }: { children: ReactNode }) {
  const { isStudent } = useStudentStatus();
  return isStudent ? <StudentBookingNote /> : <>{children}</>;
}

function useWhatsapp(): string | null {
  const [wa, setWa] = useState<string | null>(null);
  useEffect(() => {
    getBranding()
      .then((b) => setWa(b.whatsapp_e164 ? b.whatsapp_e164.replace(/\D/g, "") : null))
      .catch(() => setWa(null));
  }, []);
  return wa;
}

/** Friendly stop for a student who reaches a treatment booking: links to My classes and WhatsApp. */
export function StudentBookingNote({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  const m = t.students.booking;
  const wa = useWhatsapp();
  return (
    <div role="note" data-student-note className="petal relative overflow-hidden border border-magenta/30 bg-charcoal p-6 md:p-8">
      <div aria-hidden className="glow-magenta pointer-events-none absolute -top-20 -right-20 h-56 w-56 opacity-50" />
      <LotusMark size={compact ? 40 : 52} title="" className="relative" />
      <p className="relative mt-4 font-display text-2xl leading-tight md:text-3xl">{m.title}</p>
      <p className="relative mt-3 max-w-[52ch] text-ash">{m.body}</p>
      <div className="relative mt-6 flex flex-wrap gap-3">
        <ButtonLink href="/academy/me">{m.myClasses}</ButtonLink>
        {wa ? (
          <a
            href={`https://wa.me/${wa}`}
            target="_blank"
            rel="noopener noreferrer"
            className="petal-sm glass inline-flex h-11 items-center px-5 text-small text-pearl transition-colors hover:border-glass-strong"
          >
            {m.whatsapp}
          </a>
        ) : null}
      </div>
    </div>
  );
}

/** The home page pushes treatments, so a confirmed student goes straight to My classes. */
export function StudentHomeRedirect() {
  const { isStudent } = useStudentStatus();
  const router = useRouter();
  const { t } = useT();
  useEffect(() => {
    if (isStudent) router.replace("/academy/me");
  }, [isStudent, router]);
  if (!isStudent) return null;
  // Cover the treatment-led home while the redirect happens.
  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-obsidian" role="status">
      <div className="flex flex-col items-center gap-4">
        <LotusMark size={64} bloom title="" />
        <p className="text-small text-ash">{t.students.redirecting}</p>
      </div>
    </div>
  );
}
