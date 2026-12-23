import clsx from "clsx";
import type { CSSProperties } from "react";
import { useId } from "react";

/** One petal pointing straight up from the flower's base at (100, 128). */
const PETAL = "M100 128 C 82 102, 82 58, 100 30 C 118 58, 118 102, 100 128 Z";
const INNER_PETAL = "M100 128 C 89 108, 89 80, 100 60 C 111 80, 111 108, 100 128 Z";

const OUTER = [-64, -32, 0, 32, 64];
const INNER = [-40, -13, 13, 40];

type Props = {
  size?: number;
  /** Unfold the petals once on mount (hero, confirmations). Static everywhere else. */
  bloom?: boolean;
  className?: string;
  title?: string;
};

/**
 * NEW LOOK SPA lotus: outer petals with a magenta→rose edge, filled inner petals, a calm water line.
 * The bloom is pure CSS (globals.css `.petal-path.is-blooming`): petals unfold from the centre
 * outward, it renders correctly before hydration, and reduced motion shows the open flower at once.
 */
export function LotusMark({ size = 48, bloom = false, className, title = "New Look Spa" }: Props) {
  const gid = useId().replace(/:/g, "");

  const petal = (angle: number, i: number, inner: boolean) => {
    const delay = 0.15 + Math.abs(angle) / (inner ? 140 : 110) + (inner ? 0.35 : 0) + i * 0.02;
    return (
      <path
        key={`${inner ? "i" : "o"}${angle}`}
        d={inner ? INNER_PETAL : PETAL}
        className={clsx("petal-path", bloom && "is-blooming")}
        style={{ "--angle": `${angle}deg`, animationDelay: bloom ? `${delay.toFixed(2)}s` : undefined } as CSSProperties}
        fill={inner ? `url(#${gid}-fill)` : "rgb(255 30 138 / 0.06)"}
        stroke={inner ? "none" : `url(#${gid}-edge)`}
        strokeWidth={1.6}
      />
    );
  };

  return (
    <svg viewBox="10 20 180 130" width={size} height={(size * 130) / 180} className={className} role="img" aria-label={title}>
      <defs>
        <linearGradient id={`${gid}-edge`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#E0007A" />
          <stop offset="100%" stopColor="#FF85C0" />
        </linearGradient>
        <linearGradient id={`${gid}-fill`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#E0007A" />
          <stop offset="55%" stopColor="#FF1E8A" />
          <stop offset="100%" stopColor="#FF85C0" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      {OUTER.map((a, i) => petal(a, i, false))}
      {INNER.map((a, i) => petal(a, i, true))}
      <path
        d="M44 140 C 76 132, 124 132, 156 140"
        className={clsx("water-line", bloom && "is-blooming")}
        fill="none"
        stroke={`url(#${gid}-edge)`}
        strokeWidth={1.4}
        strokeLinecap="round"
        opacity={0.9}
      />
    </svg>
  );
}

/** Logo lockup: lotus + editorial serif wordmark (the wordmark is the brand's own lettering). */
export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={compact ? "flex items-center gap-2 sm:gap-2.5" : "flex items-center gap-2.5"}>
      <LotusMark size={compact ? 30 : 36} />
      {/* Compact (site header): tighter on phones so the EN | FR switch and sign-in fit beside it at 360-390 px. */}
      <span className={compact ? "font-display text-[0.9rem] tracking-[0.1em] text-pearl sm:text-[1.05rem] sm:tracking-[0.18em]" : "font-display text-[1.05rem] tracking-[0.18em] text-pearl"}>NEW LOOK SPA</span>
    </span>
  );
}
