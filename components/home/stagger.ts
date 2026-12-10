import type { CSSProperties } from "react";

/** Stagger index for children of a Reveal (`--rv-i`), read by the transition-delay in globals.css. */
export const stagger = (i: number, extra?: CSSProperties) => ({ "--rv-i": i, ...extra }) as CSSProperties;
