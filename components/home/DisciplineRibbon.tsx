import clsx from "clsx";
import { Fragment } from "react";

import { getT } from "@/lib/i18n/server";

function Petal() {
  return (
    <svg aria-hidden viewBox="0 0 40 60" className="mx-6 inline-block h-[0.55em] w-auto align-middle md:mx-10">
      <path d="M20 58 C 6 42, 6 18, 20 2 C 34 18, 34 42, 20 58 Z" fill="url(#ribbon-petal)" />
    </svg>
  );
}

/**
 * A big editorial ribbon of what the studio does. It moves only while the visitor scrolls (a CSS
 * scroll-driven animation, compositor only), so it answers an action rather than looping on its own.
 */
export async function DisciplineRibbon({ names }: { names?: string[] }) {
  const { t } = await getT();
  // The switched-on business lines, then the academy; the written list only if the lines didn't load.
  const words = names?.length ? [...names, t.home.ribbonAcademy] : t.home.ribbon;
  const run = [...words, ...words];
  return (
    <div aria-hidden className="relative overflow-x-clip border-y border-glass py-6 md:py-9">
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="ribbon-petal" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#e0007a" />
            <stop offset="1" stopColor="#ff85c0" />
          </linearGradient>
        </defs>
      </svg>
      <div className="ribbon-track font-display text-[2.6rem] leading-none whitespace-nowrap md:text-[5.5rem]">
        {run.map((w, i) => (
          <Fragment key={i}>
            <span
              className={clsx(
                i % 2
                  ? "text-transparent italic [-webkit-text-stroke:1px_rgb(255_133_192/0.8)]"
                  : "text-pearl",
              )}
            >
              {w}
            </span>
            <Petal />
          </Fragment>
        ))}
      </div>
    </div>
  );
}
