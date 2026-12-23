import type { CSSProperties } from "react";

import { LotusMark } from "@/components/LotusMark";
import { HideForStudents } from "@/components/student/Audience";
import { ButtonLink } from "@/components/ui";
import { getT } from "@/lib/i18n/server";

const settle = (delaySeconds: number) => ({ animationDelay: `${delaySeconds}s` }) as CSSProperties;

/**
 * The page's single orchestrated moment: the lotus unfolds over a slow magenta glow, then the
 * headline and actions settle in beneath it. Driven by CSS so it renders before hydration.
 */
export async function Hero({ headline, subheadline }: { headline: string; subheadline: string }) {
  const { t } = await getT();
  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto grid min-h-[calc(100svh-8.75rem)] w-full max-w-[1440px] items-center gap-10 px-4 pt-6 pb-8 sm:px-6 md:min-h-0 md:grid-cols-[1.05fr_1fr] md:gap-12 md:pt-20 md:pb-24 lg:px-12">
        <div className="relative z-10 order-2 rounded-2xl bg-gradient-to-b from-obsidian/35 via-obsidian/65 to-obsidian/80 py-2 md:order-1 md:rounded-none md:bg-none md:py-0">
          <h1
            style={settle(1.0)}
            className={
              headline.length > 42
                ? "settle-in max-w-[18ch] text-display-s leading-[1.06] md:text-display-l"
                : "settle-in max-w-[14ch] text-display-m leading-[1.02] md:text-display-xl"
            }
          >
            {headline}
          </h1>
          <p style={settle(1.15)} className="settle-in mt-6 max-w-[42ch] text-lede leading-relaxed text-ash">
            {subheadline}
          </p>
          <div style={settle(1.3)} className="settle-in mt-9 flex flex-wrap gap-3">
            <HideForStudents>
              <ButtonLink href="/services" size="lg">
                {t.home.hero.book}
              </ButtonLink>
            </HideForStudents>
            <ButtonLink href="/shop" variant="ghost" size="lg">
              {t.home.hero.shop}
            </ButtonLink>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-1/2 -z-0 mx-auto grid aspect-square w-[110vw] max-w-none -translate-y-1/2 place-items-center opacity-20 md:pointer-events-auto md:static md:order-2 md:mx-0 md:aspect-[4/5] md:w-full md:max-w-md md:translate-y-0 md:justify-self-end md:opacity-100">
          <div aria-hidden className="glow-magenta animate-breathe absolute -inset-[22%] rounded-full" />
          {/* The lotus on its own, large, blooming over the magenta glow. */}
          <div className="relative grid w-full place-items-center">
            <LotusMark size={420} bloom title={t.home.hero.lotus} className="h-auto w-full" />
          </div>
        </div>
      </div>
    </section>
  );
}
