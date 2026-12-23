"use client";

import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";

const SEEN_KEY = "nl_hero_seen";

export function MobileHeroIntro({
  text,
  lotus,
}: {
  text: ReactNode;
  lotus: ReactNode;
}) {
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = sessionStorage.getItem(SEEN_KEY) === "1";
    if (reduce || seen) {
      setSettled(true);
      return;
    }

    const finish = () => {
      sessionStorage.setItem(SEEN_KEY, "1");
      setSettled(true);
    };

    const timer = window.setTimeout(finish, 1900);
    window.addEventListener("scroll", finish, { once: true, passive: true });
    window.addEventListener("pointerdown", finish, { once: true, passive: true });

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", finish);
      window.removeEventListener("pointerdown", finish);
    };
  }, []);

  return (
    <div className="relative mx-auto grid min-h-[calc(100svh-8.75rem)] w-full max-w-[1440px] items-center gap-10 px-4 pt-6 pb-8 sm:px-6 md:min-h-0 md:grid-cols-[1.05fr_1fr] md:gap-12 md:pt-20 md:pb-24 lg:px-12">
      <div
        className={clsx(
          "relative z-10 order-2 rounded-2xl bg-gradient-to-b from-obsidian/35 via-obsidian/65 to-obsidian/80 py-2 md:order-1 md:rounded-none md:bg-none md:py-0 [&>*]:transition-[opacity,transform] [&>*]:duration-[600ms] [&>*]:ease-out [&>*:nth-child(2)]:delay-[300ms] [&>*:nth-child(3)]:delay-[600ms] md:[&>*]:translate-y-0 md:[&>*]:opacity-100 md:[&>*]:delay-0",
          settled ? "[&>*]:translate-y-0 [&>*]:opacity-100" : "[&>*]:translate-y-3 [&>*]:opacity-0",
        )}
      >
        {text}
      </div>

      <div
        className={clsx(
          "pointer-events-none absolute inset-x-0 top-1/2 -z-0 mx-auto grid aspect-square w-[110vw] max-w-none -translate-y-1/2 place-items-center transition-opacity duration-[1200ms] ease-out md:pointer-events-auto md:static md:order-2 md:mx-0 md:aspect-[4/5] md:w-full md:max-w-md md:translate-y-0 md:justify-self-end md:opacity-100",
          settled ? "opacity-35" : "opacity-100",
        )}
      >
        {lotus}
      </div>
    </div>
  );
}
