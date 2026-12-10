"use client";

import clsx from "clsx";
import { motion } from "framer-motion";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { transition } from "@/lib/motion";

type Variant = "primary" | "ghost" | "quiet";
type Size = "md" | "lg";

const base =
  "petal-sm inline-flex items-center justify-center gap-2 font-sans font-medium transition-[background,box-shadow,color,opacity] duration-200 ease-petal disabled:cursor-not-allowed disabled:opacity-45";
const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-br from-magenta to-magenta-deep text-pearl shadow-[0_0_0_1px_rgb(255_30_138/0.4),0_10px_30px_-12px_rgb(255_30_138/0.7)] hover:shadow-[0_0_0_1px_rgb(255_133_192/0.6),0_14px_40px_-12px_rgb(255_30_138/0.9)]",
  ghost: "glass text-pearl hover:border-glass-strong hover:bg-charcoal-2",
  quiet: "text-ash hover:text-pearl",
};
const sizes: Record<Size, string> = { md: "h-11 px-5 text-small", lg: "h-13 px-7 text-base" };

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ComponentProps<typeof motion.button> & { variant?: Variant; size?: Size; children: ReactNode }) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      transition={transition.petal}
      className={clsx(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={clsx(base, variants[variant], sizes[size], className)}>
      {children}
    </Link>
  );
}

/** Availability / stock / seats: a short text status with a matching dot (never colour alone). */
export function StatusDot({ tone, children }: { tone: "open" | "low" | "closed"; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-micro text-ash">
      <span
        aria-hidden
        className={clsx(
          "size-1.5 rounded-full",
          tone === "open" && "bg-rose",
          tone === "low" && "bg-magenta shadow-[0_0_8px_rgb(255_30_138/0.9)]",
          tone === "closed" && "bg-ash/40",
        )}
      />
      {children}
    </span>
  );
}

/** Section heading: editorial serif title with an optional plain-language line under it. */
export function SectionHeading({
  id,
  title,
  lede,
  action,
}: {
  id?: string;
  title: string;
  lede?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex items-end justify-between gap-6">
      <div className="max-w-xl">
        <h2 id={id} className="text-display-s md:text-display-m">
          {title}
        </h2>
        {lede ? <p className="mt-3 text-ash">{lede}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="petal-sm border border-magenta/40 bg-magenta/10 px-4 py-3 text-small text-pearl">
      {message}
    </p>
  );
}
