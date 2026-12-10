"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/components/providers";
import { useAdminT } from "@/lib/i18n/admin/client";
import { visibleSections } from "@/lib/permissions";

/** /admin opens the first section this person can use. */
export default function AdminHome() {
  const { user } = useAuth();
  const router = useRouter();
  const first = visibleSections(user)[0];
  const { a } = useAdminT();
  useEffect(() => {
    if (first) router.replace(first.href);
  }, [first, router]);
  return first ? null : <p className="py-20 text-center text-ash">{a.shell.noPermissionsYet}</p>;
}
