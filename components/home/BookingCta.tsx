import type { CSSProperties } from "react";

import { Reveal } from "@/components/home/Reveal";
import { LotusMark } from "@/components/LotusMark";
import { OpenToday } from "@/components/OpeningHours";
import { HideAcademyForClients } from "@/components/student/Audience";
import { ButtonLink } from "@/components/ui";
import { getT } from "@/lib/i18n/server";

/**
 * Closing invitation. Reveal: the panel parts open from its centre line like two petals separating,
 * then the headline rises out of its mask.
 */
export async function BookingCta({ whatsapp }: { whatsapp?: string | null }) {
  const { t } = await getT();
  return (
    <Reveal as="section" aria-labelledby="book-cta">
      <div className="rv-part rv-item relative isolate overflow-hidden petal border border-magenta/30 px-6 py-14 md:px-14 md:py-20">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(70%_90%_at_85%_50%,rgb(255_30_138/0.4),transparent_70%),radial-gradient(60%_70%_at_0%_100%,rgb(224_0_122/0.25),transparent_70%),linear-gradient(160deg,#1d1a1f,#0e0d0f)]"
        />
        <div
          aria-hidden
          className="absolute -right-24 -bottom-14 -z-10 w-[17rem] opacity-30 md:top-1/2 md:right-6 md:bottom-auto md:w-[26rem] md:-translate-y-1/2 md:opacity-80"
        >
          <LotusMark size={420} className="h-auto w-full" title="" />
        </div>
        <div className="max-w-xl">
          <h2 id="book-cta" className="text-display-s md:text-display-l">
            <span className="rv-line">
              <span style={{ "--rv-delay": "450ms" } as CSSProperties}>
                {t.home.cta.title}
              </span>
            </span>
          </h2>
          <p className="mt-5 max-w-[42ch] text-lede leading-relaxed text-pearl/80">
            {t.home.cta.lede}
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/services" size="lg">
              {t.home.cta.book}
            </ButtonLink>
            {whatsapp ? (
              <a
                href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
                className="petal-sm glass inline-flex h-13 items-center px-7 text-pearl transition-colors hover:border-glass-strong"
              >
                {t.home.cta.whatsapp}
              </a>
            ) : (
              <HideAcademyForClients>
                <ButtonLink href="/academy" variant="ghost" size="lg">
                  {t.home.cta.joinClass}
                </ButtonLink>
              </HideAcademyForClients>
            )}
          </div>
          <OpenToday className="mt-5 text-small text-pearl/70" />
        </div>
      </div>
    </Reveal>
  );
}
