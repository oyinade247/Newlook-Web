"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { useT } from "@/lib/i18n/client";

/**
 * "Back one step" + "Home" row for every page except the home page itself.
 * Back uses browser history when the visitor came from inside the site, otherwise it goes up one level
 * in the URL (so a shared link to /bookings/123/waiver still has a sensible "back").
 */
export function BackHome({ home = "/", homeLabel, className = "" }: { home?: string; homeLabel?: string; className?: string }) {
  const path = usePathname();
  const router = useRouter();
  const { t } = useT();
  if (path === home) return null;

  const up = () => {
    const sameSite = typeof document !== "undefined" && document.referrer.startsWith(window.location.origin);
    if (sameSite && window.history.length > 1) {
      router.back();
      return;
    }
    const parent = path.replace(/\/[^/]+\/?$/, "") || home;
    router.push(parent.startsWith(home) ? parent : home);
  };

  return (
    <nav aria-label={t.nav.pageNav} className={`flex items-center gap-2 text-small ${className}`}>
      <button
        type="button"
        onClick={up}
        className="petal-sm inline-flex min-h-11 items-center gap-1.5 border border-glass px-3.5 text-ash transition-colors hover:border-glass-strong hover:text-pearl"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M15 5l-7 7 7 7" />
        </svg>
        {t.common.back}
      </button>
      <Link
        href={home}
        className="petal-sm inline-flex min-h-11 items-center gap-1.5 border border-glass px-3.5 text-ash transition-colors hover:border-glass-strong hover:text-pearl"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />
        </svg>
        {homeLabel ?? t.nav.homeLink}
      </Link>
    </nav>
  );
}
