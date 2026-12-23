import type { CSSProperties } from "react";

import { LotusMark } from "@/components/LotusMark";
import { MobileHeroIntro } from "@/components/MobileHeroIntro";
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
      <MobileHeroIntro
        text={
          <>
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
          </>
        }
        lotus={
          <>
            <div aria-hidden className="glow-magenta animate-breathe absolute -inset-[22%] rounded-full" />
            {/* The lotus on its own, large, blooming over the magenta glow. */}
            <div className="relative grid w-full place-items-center">
              <LotusMark size={420} bloom title={t.home.hero.lotus} className="h-auto w-full" />
            </div>
          </>
        }
      />
    </section>
  );
}
