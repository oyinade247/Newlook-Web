import Link from "next/link";

import { Reveal } from "@/components/home/Reveal";
import { stagger } from "@/components/home/stagger";
import { SlotPhoto } from "@/components/home/SlotPhoto";
import { fcfa } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import type { CmsSlot } from "@/lib/types";

export type DisciplineTile = {
  key: string;
  label: string;
  count: number;
  fromMinor: number | null;
  slot?: CmsSlot;
  /** The line's own photo, else the showcase slot's; none shows the designed petal card. */
  photo?: Pick<CmsSlot, "media_url" | "alt_text" | "title" | "blur_data_url">;
};

/** Columns on wide screens follow how many lines are switched on. */
const COLS: Record<number, string> = { 1: "md:grid-cols-2", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-4", 5: "md:grid-cols-5", 6: "md:grid-cols-3" };

/** Each discipline gets its own light: the glow sits somewhere different and the petal leans its own way. */
const FALLBACK_LOOK = { glow: "radial-gradient(90% 70% at 20% 10%, rgb(255 30 138 / 0.42), transparent 65%)", angle: 0 };
const LOOK: Record<string, { glow: string; angle: number }> = {
  NAILS: { glow: "radial-gradient(90% 70% at 20% 10%, rgb(255 30 138 / 0.42), transparent 65%)", angle: -24 },
  LASHES: { glow: "radial-gradient(90% 70% at 80% 15%, rgb(255 133 192 / 0.38), transparent 65%)", angle: 12 },
  PIERCING: { glow: "radial-gradient(80% 70% at 30% 90%, rgb(224 0 122 / 0.45), transparent 65%)", angle: -8 },
  SPA: { glow: "radial-gradient(100% 70% at 70% 85%, rgb(255 133 192 / 0.32), transparent 65%)", angle: 26 },
};

/**
 * Tall petal tiles, one per switched-on business line, built from live service data (count and starting price).
 * Reveal: they fan open from a shared stem below the row, like petals leaving the bud.
 */
export async function DisciplineTiles({ tiles }: { tiles: DisciplineTile[] }) {
  if (!tiles.length) return null;
  const { t: m } = await getT();
  return (
    <Reveal className={`rv-fan mb-12 grid grid-cols-2 gap-3 md:gap-5 ${COLS[tiles.length] ?? "md:grid-cols-4"}`}>
      {tiles.map((t, i) => {
        const look = LOOK[t.key] ?? FALLBACK_LOOK;
        return (
          <Link
            key={t.key}
            href="/services"
            style={stagger(i)}
            className="rv-item group petal relative isolate flex aspect-[3/4] flex-col justify-end overflow-hidden border border-glass bg-charcoal p-4 max-md:[&:last-child:nth-child(odd)]:col-span-2 max-md:[&:last-child:nth-child(odd)]:aspect-[16/9] md:aspect-[4/5] md:p-5"
          >
            {/* Designed petal card: shown when the slot has no photo, or while/if its file is missing. */}
            <div aria-hidden className="absolute inset-0 -z-20" style={{ background: `${look.glow}, linear-gradient(170deg,#221f25,#100e11)` }}>
              <svg
                viewBox="0 0 100 160"
                className="absolute -top-[6%] left-1/2 h-[88%] w-auto -translate-x-1/2 transition-transform duration-1000 ease-petal group-hover:scale-105"
                style={{ rotate: `${look.angle}deg` }}
              >
                <path
                  d="M50 156 C 10 110, 12 46, 50 4 C 88 46, 90 110, 50 156 Z"
                  fill="rgb(255 30 138 / 0.06)"
                  stroke="rgb(255 133 192 / 0.55)"
                  strokeWidth="0.6"
                />
                <path d="M50 150 C 30 110, 32 60, 50 26 C 68 60, 70 110, 50 150 Z" fill="none" stroke="rgb(255 133 192 / 0.25)" strokeWidth="0.5" />
              </svg>
            </div>
            {t.photo?.media_url ? (
              <>
                {/* Positioned wrapper: SlotPhoto's own box is `relative`, which would put it in the card's flow. */}
                <div className="absolute inset-0 -z-10">
                  <SlotPhoto
                    slot={t.photo}
                    priority={i < 2}
                    sizes="(min-width: 768px) 25vw, 50vw"
                    className="size-full bg-transparent"
                    imgClassName="transition-transform duration-700 ease-petal group-hover:scale-105"
                    fallback={<span />}
                  />
                </div>
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-obsidian via-obsidian/45 to-transparent" />
              </>
            ) : null}
            <p className="text-micro text-rose">
              {m.home.tiles.count({ n: t.count })}
            </p>
            <h3 className="mt-1 text-[1.75rem] leading-none md:text-display-s">{t.label}</h3>
            {t.fromMinor != null ? <p className="mt-2 text-small text-ash">{m.home.tiles.from({ amount: fcfa(t.fromMinor) })}</p> : null}
            {t.photo?.title ? (
              <p className="mt-3 hidden border-t border-glass pt-3 font-display text-small leading-snug text-pearl/80 italic md:block">
                {t.photo.title}
              </p>
            ) : null}
          </Link>
        );
      })}
    </Reveal>
  );
}
