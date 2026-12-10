import { CohortList } from "@/components/CohortList";
import { MaskedHeading, Reveal } from "@/components/home/Reveal";
import { SlotPhoto } from "@/components/home/SlotPhoto";
import { stagger } from "@/components/home/stagger";
import { ButtonLink } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import type { Cohort, CmsSlot } from "@/lib/types";

/**
 * Academy: a statement with live seat numbers (and the academy banner when set), then the next classes.
 * Reveal: a magenta stem draws down the timeline, then the classes slide in from it.
 */
export async function AcademySection({ cohorts, banner }: { cohorts: Cohort[]; banner?: CmsSlot }) {
  if (!cohorts.length) return null;
  const { t } = await getT();
  const open = cohorts.filter((c) => c.seats_available > 0);
  const seats = open.reduce((n, c) => n + c.seats_available, 0);

  return (
    <Reveal as="section" aria-labelledby="academy-heading">
      <div className="grid items-end gap-8 md:grid-cols-[1fr_0.9fr] md:gap-14">
        <div>
          <p className="rv-rise text-small text-rose">{t.home.academy.eyebrow}</p>
          <MaskedHeading id="academy-heading" className="mt-2">
            {t.home.academy.title}
          </MaskedHeading>
          <p className="rv-rise mt-4 max-w-[44ch] text-ash" style={stagger(1)}>
            {t.home.academy.lede}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            <dl className="petal-sm grid grid-cols-2 gap-px overflow-hidden border border-glass bg-glass">
              <div className="rv-rise bg-obsidian px-5 py-3" style={stagger(2)}>
                <dt className="text-micro text-ash">{t.home.academy.classesOpen}</dt>
                <dd className="font-display text-display-s leading-none tabular-nums">{open.length}</dd>
              </div>
              <div className="rv-rise bg-obsidian px-5 py-3" style={stagger(3)}>
                <dt className="text-micro text-ash">{t.home.academy.seatsLeft}</dt>
                <dd className="font-display text-display-s leading-none tabular-nums">{seats}</dd>
              </div>
            </dl>
            <div className="rv-rise" style={stagger(4)}>
              <ButtonLink href="/academy" variant="ghost">
                {t.home.academy.seeAll}
              </ButtonLink>
            </div>
          </div>
        </div>
        {banner?.media_url ? (
          <div className="rv-rise petal hidden aspect-[16/10] overflow-hidden border border-glass md:block" style={stagger(2)}>
            <SlotPhoto slot={banner} sizes="40vw" className="size-full" />
          </div>
        ) : null}
      </div>

      <div className="relative mt-12 pl-6 md:pl-10">
        <span aria-hidden className="rv-stem absolute top-1 bottom-1 left-0 w-px bg-gradient-to-b from-magenta via-rose/50 to-transparent" />
        <span aria-hidden className="absolute top-1 -left-[5px] size-[11px] rounded-full bg-magenta shadow-[0_0_14px_rgb(255_30_138/0.9)]" />
        <div className="rv-item rv-slide" style={stagger(3)}>
          <CohortList cohorts={cohorts.slice(0, 3)} />
        </div>
      </div>
    </Reveal>
  );
}
