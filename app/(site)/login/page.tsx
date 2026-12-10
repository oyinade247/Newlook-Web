"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AuthForm } from "@/components/AuthForm";
import { LotusMark } from "@/components/LotusMark";
import { useAuth } from "@/components/providers";
import { useT } from "@/lib/i18n/client";
import { isStaff } from "@/lib/permissions";

/** Only same-site paths are honoured, so ?next= can't send someone to another website. */
function safeNext(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export default function LoginPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useT();

  // Once signed in (here, or already), go where the visitor was heading: staff to the dashboard,
  // customers back to the page that sent them, otherwise their bookings.
  useEffect(() => {
    if (!user) return;
    router.replace(safeNext() ?? (isStaff(user) ? "/admin" : "/bookings"));
  }, [user, router]);

  return (
    <div className="mx-auto max-w-md px-5 pt-14 md:pt-20">
      <LotusMark size={64} />
      <h1 className="mt-6 text-display-s">{t.auth.login.title}</h1>
      <p className="mt-2 text-ash">{t.auth.login.intro}</p>
      <div className="mt-8">
        <AuthForm />
      </div>
    </div>
  );
}
