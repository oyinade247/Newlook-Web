"use client";

import clsx from "clsx";
import { motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Wordmark } from "@/components/LotusMark";
import { useAuth, useStudentStatus, type Audience } from "@/components/providers";
import { isStaff } from "@/lib/permissions";
import type { Messages } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";

type Section = { href: string; label: (t: Messages) => string; icon: (p: IconProps) => React.ReactNode };

const SERVICES: Section = { href: "/services", label: (t) => t.nav.services, icon: IconPetal };
const SHOP: Section = { href: "/shop", label: (t) => t.nav.shop, icon: IconBag };
const ACADEMY: Section = { href: "/academy", label: (t) => t.nav.academy, icon: IconCap };
const BOOKINGS: Section = { href: "/bookings", label: (t) => t.nav.bookings, icon: IconCalendar };
const MY_CLASSES: Section = { href: "/academy/me", label: (t) => t.students.nav.myClasses, icon: IconCap };

/**
 * Each audience sees only its own areas, so payments never mix: students get their classes and the
 * academy-supply shop (no treatments); signed-in clients don't see the academy; visitors see it all.
 */
const SECTIONS: Record<Audience, Section[]> = {
  visitor: [SERVICES, SHOP, ACADEMY, BOOKINGS],
  // Staff browse the site as clients see it; their own work lives in the Dashboard (no client "My bookings").
  staff: [SERVICES, SHOP, ACADEMY],
  client: [SERVICES, SHOP, BOOKINGS],
  student: [MY_CLASSES, SHOP],
};

function useSections(): Section[] {
  const { audience } = useStudentStatus();
  return SECTIONS[audience];
}

function useActive(sections: Section[]) {
  const path = usePathname();
  // The longest matching link wins, so /academy/me lights "My classes", not "Academy".
  const best = sections
    .map((s) => s.href)
    .filter((href) => path === href || path.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
  return (href: string) => href === best;
}

export function TopNav() {
  const sections = useSections();
  const isActive = useActive(sections);
  const { user } = useAuth();
  const { isStudent } = useStudentStatus();
  const { t } = useT();
  return (
    <header className="sticky top-0 z-40 border-b border-glass bg-obsidian/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-12">
        <Link href="/" aria-label={t.nav.home} className="-my-2 inline-flex min-h-11 shrink-0 items-center py-2 whitespace-nowrap">
          <Wordmark compact />
        </Link>
        <nav aria-label={t.nav.main} className="hidden md:block">
          <ul className="flex items-center gap-1">
            {sections.map((s) => (
              <li key={s.href} className="relative">
                <Link
                  href={s.href}
                  className={clsx(
                    "block px-4 py-2 text-small transition-colors duration-200",
                    isActive(s.href) ? "text-pearl" : "text-ash hover:text-pearl",
                  )}
                  aria-current={isActive(s.href) ? "page" : undefined}
                >
                  {s.label(t)}
                </Link>
                {isActive(s.href) ? (
                  <motion.span
                    layoutId="nav-underline"
                    transition={transition.petal}
                    className="absolute inset-x-4 -bottom-[1px] h-px bg-gradient-to-r from-magenta to-rose"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitch layoutId="site-lang" />
          {isStaff(user) ? (
            <Link
              href="/admin"
              className="petal-sm inline-flex min-h-11 items-center border border-magenta/50 bg-magenta/10 px-4 text-small text-pearl transition-colors hover:bg-magenta/20"
            >
              {t.nav.dashboard}
            </Link>
          ) : null}
          <Link
            href={user ? (isStaff(user) ? "/admin" : isStudent ? "/academy/me" : "/bookings") : "/login"}
            className={clsx(
              "-mx-2 min-h-11 min-w-11 items-center justify-center px-2 text-small text-ash transition-colors hover:text-pearl",
              // Staff on a phone: the Dashboard button is enough; keep the wordmark on one line.
              isStaff(user) ? "hidden sm:inline-flex" : "inline-flex",
            )}
          >
            {user ? user.full_name.split(" ")[0] : t.nav.signIn}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const sections = useSections();
  const isActive = useActive(sections);
  const { t } = useT();
  return (
    <nav
      aria-label={t.nav.main}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-glass bg-obsidian/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className={clsx("grid", sections.length === 4 ? "grid-cols-4" : sections.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {sections.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-micro transition-colors",
                  active ? "text-pearl" : "text-ash",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="tab-glow"
                    transition={transition.petal}
                    className="absolute top-0 h-0.5 w-10 rounded-full bg-magenta shadow-[0_0_12px_rgb(255_30_138/0.9)]"
                  />
                ) : null}
                <Icon active={active} />
                {label(t)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type IconProps = { active: boolean };
const stroke = (active: boolean) => (active ? "#FF1E8A" : "currentColor");

function IconPetal({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke(active)} strokeWidth="1.5" aria-hidden>
      <path d="M12 21c-4-3-5.5-7.5-3.5-12C10 6 12 3 12 3s2 3 3.5 6c2 4.5.5 9-3.5 12z" />
      <path d="M12 21c-5-1-8-4.5-8.5-9 3 .3 5.5 1.8 7 4M12 21c5-1 8-4.5 8.5-9-3 .3-5.5 1.8-7 4" />
    </svg>
  );
}
function IconBag({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke(active)} strokeWidth="1.5" aria-hidden>
      <path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}
function IconCap({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke(active)} strokeWidth="1.5" aria-hidden>
      <path d="M2.5 9 12 4.5 21.5 9 12 13.5z" />
      <path d="M6.5 11v4.5c1.5 1.6 3.4 2.5 5.5 2.5s4-.9 5.5-2.5V11M21.5 9v5" />
    </svg>
  );
}
function IconCalendar({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={stroke(active)} strokeWidth="1.5" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  );
}
