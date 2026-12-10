import Link from "next/link";

import { AcademySection } from "@/components/home/AcademySection";
import { BookingCta } from "@/components/home/BookingCta";
import { DisciplineRibbon } from "@/components/home/DisciplineRibbon";
import { DisciplineTiles, type DisciplineTile } from "@/components/home/DisciplineTiles";
import { Lookbook } from "@/components/home/Lookbook";
import { MaskedHeading, Reveal } from "@/components/home/Reveal";
import { ServiceReel } from "@/components/home/ServiceReel";
import { stagger } from "@/components/home/stagger";
import { Hero } from "@/components/Hero";
import { OfflineNote } from "@/components/Offline";
import { OpenToday, OpeningHoursList } from "@/components/OpeningHours";
import { ProductCard } from "@/components/ProductCard";
import { ServiceMenu } from "@/components/ServiceMenu";
import { HideAcademyForClients, HideForStudents, StudentHomeRedirect } from "@/components/student/Audience";
import { getT } from "@/lib/i18n/server";
import { getBusinessLines, lineName, type BusinessLine } from "@/lib/businessLines";
import { api, getAddons, getBranding, getCmsMedia, getCohorts, getProducts, getServices } from "@/lib/api";
import { emptyPage, safe } from "@/lib/server";
import type { Addon, CmsSlot, Cohort, Paginated, Product, Service } from "@/lib/types";

/** The service showcase ("See the work"): active SERVICE_REEL photos and short videos, in the admin's order. */
const getServiceReel = () =>
  api<Paginated<CmsSlot>>("/public/cms-media?section_group=SERVICE_REEL&limit=50", { revalidate: 60, tags: ["cms-media"] });

export default async function Home() {
  const { t, locale } = await getT();
  const [branding, cms, services, addons, products, cohorts, reel, lines] = await Promise.all([
    safe(getBranding, null),
    safe(getCmsMedia, emptyPage<CmsSlot>()),
    safe(getServices, emptyPage<Service>()),
    safe(getAddons, emptyPage<Addon>()),
    safe(getProducts, emptyPage<Product>()),
    safe(getCohorts, emptyPage<Cohort>()),
    safe(getServiceReel, emptyPage<CmsSlot>()),
    safe(getBusinessLines, [] as BusinessLine[]),
  ]);
  const reelItems = reel.data.items
    .filter((s) => s.section_group === "SERVICE_REEL" && s.media_url)
    .sort((a, b) => a.display_order - b.display_order);
  const slots = [...cms.data.items].sort((a, b) => a.display_order - b.display_order);
  const offline = services.failed && products.failed;
  // Only treatments in a switched-on business line (the API already hides the rest; this covers its short cache).
  const liveCodes = new Set(lines.data.map((l) => l.code));
  const activeServices = services.data.items.filter((s) => s.is_active && (lines.failed || liveCodes.has(s.discipline)));

  // One tile per switched-on line, in the admin's order; a line with no treatments yet stays off the site.
  const tiles: DisciplineTile[] = lines.data
    .map((line) => {
      const key = line.code;
      const list = activeServices.filter((s) => s.discipline === key);
      const slot = slots.find((s) => s.section_group === "DISCIPLINE_SHOWCASE" && s.slot_key.endsWith(key));
      const label = lineName(line, locale);
      return {
        key,
        label,
        count: list.length,
        fromMinor: list.length ? Math.min(...list.map((s) => s.base_price_minor)) : null,
        slot,
        photo: line.image_url
          ? { media_url: line.image_url, alt_text: label, title: slot?.title ?? null, blur_data_url: null }
          : slot?.media_url
            ? slot
            : undefined,
      };
    })
    .filter((tile) => tile.count > 0);

  // "From the shop": products with photography first, so the strip reads like a shop window.
  const shopItems = products.data.items
    .filter((p) => p.variants.length)
    .sort((a, b) => Number(!!b.images?.length) - Number(!!a.images?.length))
    .slice(0, 4);

  // Lookbook: every gallery slot the admin has published, in their chosen order.
  const lookbook = slots.filter((s) => s.section_group === "LOOKBOOK_GALLERY" && s.media_url);

  return (
    <>
      {/* Students book classes, not treatments: their home is My classes. */}
      <StudentHomeRedirect />
      <Hero
        headline={branding.data?.hero_headline || t.home.defaultHeadline}
        subheadline={branding.data?.hero_subheadline || t.home.defaultSub}
      />

      <DisciplineRibbon names={tiles.length ? tiles.map((tile) => tile.label) : undefined} />

      <div className="mx-auto max-w-6xl space-y-24 px-5 pt-20 md:space-y-36 md:pt-28">
        {offline ? <OfflineNote /> : null}

        <section aria-labelledby="treatments">
          <Reveal className="mb-8 flex items-end justify-between gap-6">
            <div className="max-w-xl">
              <p className="rv-rise text-small text-rose">{t.home.treatments.eyebrow}</p>
              <MaskedHeading id="treatments" className="mt-2">
                {t.home.treatments.title}
              </MaskedHeading>
              <p className="rv-rise mt-3 text-ash" style={stagger(1)}>
                {t.home.treatments.lede}
              </p>
            </div>
            <Link href="/services" className="hidden shrink-0 text-small text-magenta hover:text-rose md:block">
              {t.home.treatments.fullMenu}
            </Link>
          </Reveal>
          <DisciplineTiles tiles={tiles} />
          <Reveal>
            <div className="rv-wipe rv-item">
              <ServiceMenu services={activeServices} addons={addons.data.items} lines={lines.failed ? undefined : lines.data} limit={5} />
            </div>
          </Reveal>
        </section>

        <ServiceReel items={reelItems} lines={lines.data} />

        <Lookbook slots={lookbook} lines={lines.failed ? undefined : lines.data} />

        {shopItems.length ? (
          <section aria-labelledby="shop-heading">
            <Reveal className="mb-8 flex items-end justify-between gap-6">
              <div className="max-w-xl">
                <p className="rv-rise text-small text-rose">{t.home.shop.eyebrow}</p>
                <MaskedHeading id="shop-heading" className="mt-2">
                  {t.home.shop.title}
                </MaskedHeading>
                <p className="rv-rise mt-3 text-ash" style={stagger(1)}>
                  {t.home.shop.lede}
                </p>
              </div>
              <Link href="/shop" className="hidden shrink-0 text-small text-magenta hover:text-rose md:block">
                {t.home.shop.visit}
              </Link>
            </Reveal>
            <div className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0">
              {shopItems.map((p, i) => (
                <div key={p.product_id} className="w-[68vw] max-w-72 shrink-0 snap-start md:w-auto md:max-w-none">
                  <ProductCard product={p} index={i} sizes="(min-width: 768px) 23vw, 68vw" />
                </div>
              ))}
            </div>
            <Link href="/shop" className="mt-6 inline-block text-small text-magenta hover:text-rose md:hidden">
              {t.home.shop.visit}
            </Link>
          </section>
        ) : null}

        <HideAcademyForClients>
          <AcademySection cohorts={cohorts.data.items} banner={slots.find((s) => s.section_group === "ACADEMY_HIGHLIGHT")} />
        </HideAcademyForClients>

        <HideForStudents>
          <BookingCta whatsapp={branding.data?.whatsapp_e164} />
        </HideForStudents>

        <footer className="grid gap-8 border-t border-glass py-12 text-small text-ash md:grid-cols-3">
          <div>
            <p className="font-display text-xl text-pearl">{branding.data?.brand_name ?? t.common.brand}</p>
            <p className="mt-2">Cocody, Abidjan</p>
          </div>
          <div>
            <p className="text-pearl">{t.home.footer.hours}</p>
            <OpeningHoursList className="mt-2" />
          </div>
          <div>
            <p className="text-pearl">{t.home.footer.talk}</p>
            <OpenToday className="mt-2 text-pearl/80" />
            {branding.data?.whatsapp_e164 ? (
              <a className="mt-1 flex min-h-11 items-center hover:text-magenta" href={`https://wa.me/${branding.data.whatsapp_e164.replace("+", "")}`}>
                {t.home.footer.whatsapp}
              </a>
            ) : (
              <p className="mt-2">{t.home.footer.noWhatsapp}</p>
            )}
            {branding.data?.instagram_url ? (
              <a className="flex min-h-11 items-center hover:text-magenta" href={branding.data.instagram_url} target="_blank" rel="noopener noreferrer">
                {t.home.footer.instagram}
              </a>
            ) : null}
            {branding.data?.tiktok_url ? (
              <a className="flex min-h-11 items-center hover:text-magenta" href={branding.data.tiktok_url} target="_blank" rel="noopener noreferrer">
                {t.home.footer.tiktok}
              </a>
            ) : null}
          </div>
        </footer>
      </div>
    </>
  );
}
