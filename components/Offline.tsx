"use client";

import { useT } from "@/lib/i18n/client";

export function OfflineNote() {
  const { t } = useT();
  return (
    <p role="status" className="petal-sm mb-6 border border-glass bg-charcoal px-4 py-3 text-small text-ash">
      {t.home.offline}
    </p>
  );
}
