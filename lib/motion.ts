import type { Transition, Variants } from "framer-motion";

/** Motion tokens (DESIGN.md §Motion). Organic and unhurried: lotus petals unfolding, no harsh snaps. */
export const ease = {
  petal: [0.22, 1, 0.36, 1] as const, // entrances, drawers
  settle: [0.32, 0.72, 0, 1] as const, // sheets settling into place
  exit: [0.4, 0, 1, 1] as const, // quick, quiet exits
};

export const duration = {
  quick: 0.18, // hover/press feedback
  base: 0.42, // state changes (slots, steps)
  slow: 0.7, // drawers, page sections
  bloom: 1.6, // hero lotus unfolding (once per page load)
};

export const transition = {
  petal: { duration: duration.base, ease: ease.petal } satisfies Transition,
  drawer: { duration: duration.slow, ease: ease.petal } satisfies Transition,
  exit: { duration: duration.quick, ease: ease.exit } satisfies Transition,
  /** Count badge: a soft spring, damped so it settles without a cartoon bounce. */
  badge: { type: "spring", stiffness: 520, damping: 26, mass: 0.6 } satisfies Transition,
};

/** Staggered list (time slots, cart lines): each child rises a few px and fades in. */
export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035, delayChildren: 0.05 } },
};

export const riseChild: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: transition.petal },
  exit: { opacity: 0, y: -4, transition: transition.exit },
};

/** Checkout / waiver steps slide horizontally in the direction of travel. */
export const stepVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 36 }),
  center: { opacity: 1, x: 0, transition: transition.petal },
  leave: (dir: number) => ({ opacity: 0, x: dir * -24, transition: transition.exit }),
};
