"use client";

import clsx from "clsx";
import { useLayoutEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";

/**
 * Scroll reveal that never hides content by default. The server HTML is fully visible; after hydration,
 * only an element that is still below the fold is switched to `data-rv="out"` (its hidden pose, defined
 * per variant in globals.css), and it plays in once when it scrolls into view. Elements already on
 * screen, no-JS visitors and reduced-motion visitors simply see the final state.
 */
export function Reveal({
  as: Tag = "div",
  className,
  style,
  children,
  threshold = 0.18,
  ...rest
}: {
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  threshold?: number;
  id?: string;
  "aria-labelledby"?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) return; // already visible: never hide what the reader can see
    el.dataset.rv = "out";
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.rv = "in";
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return (
    <Tag ref={ref} className={clsx("rv", className)} style={style} {...rest}>
      {children}
    </Tag>
  );
}

/** A heading that rises out of a hairline mask when its Reveal plays. */
export function MaskedHeading({
  id,
  children,
  className,
  delayMs = 0,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  return (
    <h2 id={id} className={clsx("text-display-s md:text-display-m", className)}>
      <span className="rv-line">
        <span style={{ "--rv-delay": `${delayMs}ms` } as CSSProperties}>{children}</span>
      </span>
    </h2>
  );
}
