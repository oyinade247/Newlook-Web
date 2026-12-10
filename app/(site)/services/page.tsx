import type { Metadata } from "next";

import { PromoBanner } from "@/components/booking/PromoBanner";
import { OfflineNote } from "@/components/Offline";
import { ServiceMenu } from "@/components/ServiceMenu";
import { StudentBookingGate } from "@/components/student/Audience";
import { getAddons, getServices } from "@/lib/api";
import { getBusinessLines, type BusinessLine } from "@/lib/businessLines";
import { getT } from "@/lib/i18n/server";
import { emptyPage, safe } from "@/lib/server";
import type { Addon, Service } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.services.title };
}

export default async function ServicesPage() {
  const [services, addons, { t }, lines] = await Promise.all([
    safe(getServices, emptyPage<Service>()),
    safe(getAddons, emptyPage<Addon>()),
    getT(),
    safe(getBusinessLines, [] as BusinessLine[]),
  ]);
  return (
    <div className="mx-auto max-w-4xl px-5 pt-12 md:pt-20">
      {/* Student accounts book classes, not treatments: they get a friendly note instead of the menu. */}
      <StudentBookingGate>
        <h1 className="text-display-m md:text-display-l">{t.services.title}</h1>
        <p className="mt-4 max-w-[52ch] text-lede text-ash">
          {t.services.intro}
        </p>
        <PromoBanner
          className="mt-8 max-w-xl"
          services={services.data.items.map((s) => ({
            id: s.id,
            name: s.name,
          }))}
        />
        <div className="mt-12">
          {services.failed ? <OfflineNote /> : null}
          <ServiceMenu
            services={services.data.items.filter((s) => s.is_active)}
            addons={addons.data.items}
            lines={lines.failed ? undefined : lines.data}
          />
        </div>
      </StudentBookingGate>
    </div>
  );
}
