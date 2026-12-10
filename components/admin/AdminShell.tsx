"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { AuthForm } from "@/components/AuthForm";
import { BackHome } from "@/components/BackHome";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { LotusMark } from "@/components/LotusMark";
import { BellButton, NotificationPanel, useNotifications } from "@/components/admin/NotificationBell";
import { useAuth } from "@/components/providers";
import { can, isStaff, visibleSections, type AdminSection, type Requirement } from "@/lib/permissions";
import { useAdminT } from "@/lib/i18n/admin/client";
import { transition } from "@/lib/motion";

const GROUPS: AdminSection["group"][] = ["Studio", "Sell", "Academy", "Setup"];

function SectionNav({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const path = usePathname();
  const sections = visibleSections(user);
  const { a } = useAdminT();
  return (
    <nav aria-label={a.shell.sectionsLabel} className="space-y-6">
      {GROUPS.map((group) => {
        const items = sections.filter((s) => s.group === group);
        if (!items.length) return null;
        return (
          <div key={group}>
            <p className="mb-2 px-3 text-micro text-ash/70">{a.shell.groups[group]}</p>
            <ul className="space-y-0.5">
              {items.map((s) => {
                const active = path === s.href || path.startsWith(`${s.href}/`);
                return (
                  <li key={s.href} className="relative">
                    {active ? (
                      <motion.span layoutId="admin-nav-active" transition={transition.petal} className="petal-sm absolute inset-0 border border-magenta/40 bg-magenta/10" />
                    ) : null}
                    <Link
                      href={s.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={clsx("relative block px-3 py-2 text-small transition-colors", active ? "text-pearl" : "text-ash hover:text-pearl")}
                    >
                      {a.shell.sections[s.key].label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/** Console chrome: sign-in gate, role gate, sidebar (desktop) and section sheet (mobile). */
export function AdminShell({ children }: { children: ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const path = usePathname();
  useEffect(() => {
    setMenuOpen(false);
    setBellOpen(false);
  }, [path]);
  // Same rule as the API: admins, plus staff who take bookings, run the shop or manage the academy.
  const notes = useNotifications(
    can(user, "CAN_CREATE_CUSTOMER_BOOKING") || can(user, "CAN_MANAGE_INVENTORY_POOLS") || can(user, "CAN_MANAGE_ACADEMY_COHORTS"),
  );
  const closeBell = useCallback(() => setBellOpen(false), []);
  const { a } = useAdminT();

  if (loading) return <p className="p-10 text-ash">{a.shell.opening}</p>;

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-5 pt-16">
        <LotusMark size={56} />
        <div className="flex items-start justify-between gap-4">
          <h1 className="mt-6 text-display-s">{a.shell.signInTitle}</h1>
          <LanguageSwitch layoutId="admin-signin-lang" className="mt-6" />
        </div>
        <p className="mt-2 text-ash">{a.shell.signInBody}</p>
        <div className="mt-8">
          <AuthForm signInOnly />
        </div>
      </div>
    );
  }

  if (!isStaff(user)) {
    return (
      <div className="mx-auto max-w-md px-5 pt-20 text-center">
        <h1 className="text-display-s">{a.shell.customerTitle}</h1>
        <p className="mt-3 text-ash">{a.shell.customerBody}</p>
        <Link href="/bookings" className="mt-6 inline-flex min-h-11 items-center text-magenta hover:text-rose">
          {a.shell.goToBookings}
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-glass bg-obsidian px-3 py-6 md:flex">
        <div className="mb-6 flex items-center justify-between gap-1 pl-2">
          <Link href="/admin" className="flex min-h-11 min-w-0 items-center gap-2">
            <LotusMark size={26} />
            <span className="font-display text-sm whitespace-nowrap tracking-[0.1em]">NEW LOOK SPA</span>
          </Link>
          {notes.allowed ? <BellButton state={notes} open={bellOpen} onToggle={() => setBellOpen((o) => !o)} /> : null}
        </div>
        <div className="flex-1 overflow-y-auto">
          <SectionNav />
        </div>
        <div className="mt-6 border-t border-glass px-3 pt-4 text-small">
          <p className="truncate text-pearl">{user.full_name}</p>
          <p className="text-micro text-ash">{user.role === "STUDIO_ADMIN" ? a.shell.roleAdmin : a.shell.roleStaff}</p>
          <LanguageSwitch layoutId="admin-side-lang" className="mt-3" />
          <div className="mt-2 -ml-2 flex flex-wrap gap-x-1 text-micro">
            <Link href="/" className="inline-flex min-h-11 items-center px-2 text-ash hover:text-pearl" title={a.shell.viewSiteHint}>
              {a.shell.viewSite}
            </Link>
            <button type="button" onClick={signOut} className="inline-flex min-h-11 items-center px-2 text-ash hover:text-pearl">
              {a.shell.signOut}
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-glass bg-obsidian/85 px-4 backdrop-blur-xl md:hidden">
        <Link href="/admin" className="flex min-h-11 items-center gap-2">
          <LotusMark size={26} />
          <span className="font-display text-sm tracking-[0.16em]">NEW LOOK SPA</span>
        </Link>
        <div className="-mr-2 flex items-center gap-1">
          {notes.allowed ? (
            <BellButton
              state={notes}
              open={bellOpen}
              onToggle={() => {
                setMenuOpen(false);
                setBellOpen((o) => !o);
              }}
            />
          ) : null}
          <button type="button" onClick={() => setMenuOpen(true)} className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-small text-ash hover:text-pearl" aria-expanded={menuOpen}>
            {a.shell.menu}
          </button>
        </div>
      </header>

      {notes.allowed ? <NotificationPanel state={notes} open={bellOpen} onClose={closeBell} /> : null}

      <AnimatePresence>
        {menuOpen ? (
          <>
            <motion.div className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenuOpen(false)} />
            <motion.div
              role="dialog"
              aria-label={a.shell.sectionsLabel}
              className="glass fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[2rem] px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:hidden"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%", transition: transition.exit }}
              transition={transition.drawer}
            >
              <div className="mb-3 flex items-center justify-between pl-3">
                <span className="font-display text-lg">{a.shell.menu}</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label={a.shell.closeMenu}
                  className="grid size-11 place-items-center rounded-full border border-glass text-ash transition-colors hover:border-glass-strong hover:text-pearl"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <SectionNav onNavigate={() => setMenuOpen(false)} />
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-glass px-1 pt-3 text-small">
                <LanguageSwitch layoutId="admin-sheet-lang" />
                <Link href="/" className="inline-flex min-h-11 items-center px-2 text-ash">
                  {a.shell.viewSite}
                </Link>
                <button type="button" onClick={signOut} className="inline-flex min-h-11 items-center px-2 text-ash">
                  {a.shell.signOut}
                </button>
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>

      <main id="content" className="min-w-0 px-4 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-6xl">
          <BackHome home="/admin" homeLabel={a.shell.dashboard} className="mb-6" />
          {children}
        </div>
      </main>
    </div>
  );
}

/** Page-level guard: wrap each admin page's content. Mirrors the backend permission for that area. */
export function RequireAccess({ requires, children }: { requires: Requirement; children: ReactNode }) {
  const { user } = useAuth();
  const { a } = useAdminT();
  if (!can(user, requires)) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-display-s">{a.shell.noAccessTitle}</h1>
        <p className="mx-auto mt-3 max-w-[44ch] text-ash">{a.shell.noAccessBody}</p>
      </div>
    );
  }
  return <>{children}</>;
}
