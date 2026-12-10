"use client";

import { OfflineNote } from "@/components/Offline";
import { useStudentStatus } from "@/components/providers";
import { ShopBrowser } from "@/components/shop/ShopBrowser";
import { useT } from "@/lib/i18n/client";
import type { Product } from "@/lib/types";

type List = { items: Product[]; failed: boolean };

/**
 * The shop for whoever is looking: confirmed students get the academy-supply shop, everyone else the
 * client shop (which never lists academy supplies). Both first pages are server-rendered.
 */
export function ShopView({ q, clientList, supplyList }: { q: string; clientList: List; supplyList: List }) {
  const { t } = useT();
  const { isStudent } = useStudentStatus();
  const list = isStudent ? supplyList : clientList;
  const head = isStudent ? t.students.shop : t.shop.page;
  return (
    <>
      <div className="relative">
        <div aria-hidden className="glow-magenta pointer-events-none absolute -top-24 -left-24 -z-10 h-72 w-[30rem] opacity-60" />
        <p className="text-small text-rose">{head.eyebrow}</p>
        <h1 className="mt-2 text-display-m md:text-display-l">{head.title}</h1>
        <p className="mt-4 max-w-[52ch] text-lede text-ash">{head.lede}</p>
      </div>
      <div className="mt-10">
        {list.failed && !q ? (
          <div className="mb-6">
            <OfflineNote />
          </div>
        ) : null}
        <ShopBrowser
          key={isStudent ? "students" : "clients"}
          initialQuery={q}
          initialItems={list.items}
          initialFailed={list.failed}
          brandLine={isStudent ? "ACADEMY_SUPPLY" : undefined}
        />
      </div>
    </>
  );
}
