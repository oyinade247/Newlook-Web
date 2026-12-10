"use client";

import Link from "next/link";

import { useAuth } from "@/components/providers";
import { useT } from "@/lib/i18n/client";

/** Shown on /academy for signed-in customers: a quiet way into their student portal. */
export function MyClassesLink() {
  const { user } = useAuth();
  const { t } = useT();
  if (!user) return null;
  return (
    <Link
      href="/academy/me"
      className="petal-sm glass inline-flex h-11 items-center gap-2 px-5 text-small text-pearl transition-colors hover:border-magenta/60"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-rose" />
      {t.student.link.myClasses}
    </Link>
  );
}
