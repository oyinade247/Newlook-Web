"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { StudioFeatures } from "@/components/admin/setup/types";
import { api, ApiError } from "@/lib/api";
import { fcfa } from "@/lib/format";
import type { AdminMessages } from "@/lib/i18n/admin";
import { useAdminT } from "@/lib/i18n/admin/client";
import { transition } from "@/lib/motion";

export type AdminNotification = {
  id: string;
  kind: "NEW_BOOKING" | "NEW_ORDER" | "NEW_ENROLMENT" | "NEW_VISIT" | string;
  title: string;
  body: string;
  link_path: string | null;
  customer_name: string | null;
  customer_phone_e164: string | null;
  amount_minor: number | null;
  whatsapp_status: string;
  read: boolean;
  created_at_utc: string;
};

type Feed = { items: AdminNotification[]; total: number; unread: number };

const POLL_MS = 30_000;

/** "2 min ago" / "il y a 2 min". */
function ago(iso: string, w: AdminMessages["notifications"]["ago"]): string {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 1) return w.justNow;
  if (mins < 60) return w.minutes({ n: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return w.hours({ n: hours });
  const days = Math.round(hours / 24);
  return days === 1 ? w.yesterday : w.days({ n: days });
}

export function whatsappLink(numberE164: string, n: Pick<AdminNotification, "title" | "body">): string {
  return `https://wa.me/${numberE164.replace(/^\+/, "")}?text=${encodeURIComponent(`${n.title}\n\n${n.body}`)}`;
}

/**
 * One poller for the console's notification bell (any team member can read the feed). Polls every 30 s while the
 * tab is visible and refreshes when it becomes visible again. `allowed` turns false on a 403 so the bell hides.
 */
export function useNotifications(enabled: boolean) {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [features, setFeatures] = useState<Pick<StudioFeatures, "whatsapp_mode" | "whatsapp_admin_numbers"> | null>(null);
  const [allowed, setAllowed] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setFeed(await api<Feed>("/admin/notifications?limit=30", { auth: true, cache: "no-store" }));
      setError(false);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.status === 401)) setAllowed(false);
      else setError(true);
    }
  }, []);

  const refreshFeatures = useCallback(async () => {
    try {
      setFeatures(await api<StudioFeatures>("/admin/studio-features", { auth: true, cache: "no-store" }));
    } catch {
      /* the WhatsApp link is optional; the feed still works without it */
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    setAllowed(true);
    setFeed(null);
    void refresh();
    void refreshFeatures();
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const id = window.setInterval(tick, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refresh();
        void refreshFeatures();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, refresh, refreshFeatures]);

  const markRead = useCallback(
    async (id: string) => {
      setFeed((f) => {
        if (!f) return f;
        const target = f.items.find((n) => n.id === id);
        if (!target || target.read) return f;
        return { ...f, unread: Math.max(0, f.unread - 1), items: f.items.map((n) => (n.id === id ? { ...n, read: true } : n)) };
      });
      try {
        await api(`/admin/notifications/${id}/read`, { method: "POST", auth: true });
      } catch {
        void refresh();
      }
    },
    [refresh],
  );

  const markAllRead = useCallback(async () => {
    setFeed((f) => (f ? { ...f, unread: 0, items: f.items.map((n) => ({ ...n, read: true })) } : f));
    try {
      await api("/admin/notifications/read-all", { method: "POST", auth: true });
    } catch {
      void refresh();
    }
  }, [refresh]);

  return { feed, features, allowed: enabled && allowed, error, refresh, refreshFeatures, markRead, markAllRead };
}

export type NotificationsState = ReturnType<typeof useNotifications>;

function BellIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 9.5a6 6 0 0 1 12 0c0 4.2 1.6 5.9 2.3 6.5H3.7C4.4 15.4 6 13.7 6 9.5Z" />
      <path d="M10 19.5a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}

/** The bell button. Render it wherever the chrome needs it; all copies share one `NotificationsState`. */
export function BellButton({ state, open, onToggle, className }: { state: NotificationsState; open: boolean; onToggle: () => void; className?: string }) {
  const unread = state.feed?.unread ?? 0;
  const { a } = useAdminT();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-label={unread ? a.notifications.bellAria({ n: unread }) : a.notifications.title}
      className={clsx(
        "relative grid size-11 shrink-0 place-items-center rounded-full border transition-colors",
        open ? "border-magenta/60 bg-magenta/10 text-pearl" : "border-glass text-ash hover:border-glass-strong hover:text-pearl",
        className,
      )}
    >
      <BellIcon />
      <AnimatePresence>
        {unread > 0 ? (
          <motion.span
            key="count"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={transition.badge}
            className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-gradient-to-br from-magenta to-magenta-deep px-1 text-[11px] leading-none font-semibold text-pearl tabular-nums shadow-[0_4px_12px_-4px_rgb(255_30_138/0.9)]"
          >
            {unread > 99 ? "99+" : unread}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </button>
  );
}

/** The list panel: a popover beside the sidebar on desktop, a sheet under the top bar on phones. */
export function NotificationPanel({ state, open, onClose }: { state: NotificationsState; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { a, t } = useAdminT();
  const m = a.notifications;
  const ref = useRef<HTMLDivElement>(null);
  const { feed, features, refresh, refreshFeatures, markRead, markAllRead } = state;
  const waNumber = features?.whatsapp_mode === "MANUAL" ? features.whatsapp_admin_numbers[0] : undefined;
  const manualNoNumber = features?.whatsapp_mode === "MANUAL" && !features.whatsapp_admin_numbers.length;

  useEffect(() => {
    if (!open) return;
    void refresh();
    void refreshFeatures();
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, refresh, refreshFeatures]);

  const openItem = (n: AdminNotification) => {
    void markRead(n.id);
    onClose();
    if (n.link_path) router.push(n.link_path);
  };

  const items = feed?.items ?? [];

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div key="bg" className="fixed inset-0 z-50 bg-obsidian/60 backdrop-blur-[2px] md:bg-transparent md:backdrop-blur-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            key="panel"
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-label={m.title}
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, transition: transition.exit }}
            transition={transition.petal}
            className="glass petal fixed inset-x-3 top-16 z-50 flex max-h-[calc(100dvh-5rem)] flex-col overflow-hidden shadow-2xl outline-none md:inset-x-auto md:top-4 md:left-[15.5rem] md:w-[26rem] md:max-h-[min(40rem,calc(100dvh-2rem))]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-glass px-5 pt-4 pb-3">
              <div className="min-w-0">
                <h2 className="font-display text-xl">{m.title}</h2>
                <p className="text-micro text-ash">{feed ? (feed.unread ? m.unread({ n: feed.unread }) : m.caughtUp) : t.common.loading}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {feed?.unread ? (
                  <button type="button" onClick={() => void markAllRead()} className="inline-flex min-h-11 items-center px-2 text-small text-magenta hover:text-rose">
                    {m.markAllRead}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={m.closeAria}
                  className="grid size-11 place-items-center rounded-full border border-glass text-ash transition-colors hover:border-glass-strong hover:text-pearl"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            </div>

            {manualNoNumber ? (
              <p className="border-b border-glass px-5 py-2.5 text-micro text-ash">{m.noNumber}</p>
            ) : null}

            <div className="flex-1 overflow-y-auto overscroll-contain">
              {!feed && state.error ? (
                <p className="px-5 py-10 text-center text-small text-ash">{m.loadFailed}</p>
              ) : !feed ? (
                <div className="space-y-3 p-5" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-16 animate-pulse rounded-xl bg-charcoal-2" />
                  ))}
                </div>
              ) : !items.length ? (
                <div className="px-6 py-12 text-center">
                  <p className="font-display text-lg">{m.emptyTitle}</p>
                  <p className="mx-auto mt-1.5 max-w-[32ch] text-small text-ash">{m.emptyBody}</p>
                </div>
              ) : (
                <ul className="divide-y divide-glass">
                  {items.map((n) => {
                    const wa = m.whatsapp[n.whatsapp_status];
                    return (
                      <li key={n.id} className={clsx("relative", !n.read && "bg-magenta/[0.05]")}>
                        <button type="button" onClick={() => openItem(n)} className="block w-full px-5 py-3.5 text-left transition-colors hover:bg-charcoal-2 focus-visible:bg-charcoal-2">
                          <span className="flex items-center gap-2 text-micro text-ash">
                            {!n.read ? <span aria-label={m.unreadDot} className="size-2 shrink-0 rounded-full bg-magenta" /> : null}
                            <span className={clsx(!n.read && "text-rose")}>{m.kind[n.kind] ?? m.kindFallback}</span>
                            <span aria-hidden>·</span>
                            <span className="whitespace-nowrap">{ago(n.created_at_utc, m.ago)}</span>
                            {n.amount_minor ? <span className="ml-auto whitespace-nowrap text-pearl tabular-nums">{fcfa(n.amount_minor)}</span> : null}
                          </span>
                          <span className={clsx("mt-1 block text-small break-words", n.read ? "text-ash" : "text-pearl")}>{n.customer_name ?? n.title}</span>
                          <span className="mt-1 line-clamp-3 text-micro whitespace-pre-line break-words text-ash">{n.body}</span>
                          {wa && features?.whatsapp_mode !== "MANUAL" ? <span className="mt-1.5 block text-micro text-ash/80">{wa}</span> : null}
                        </button>
                        {waNumber ? (
                          <div className="-mt-1 px-5 pb-3">
                            <a
                              href={whatsappLink(waNumber, { title: `${m.kind[n.kind] ?? m.kindFallback}${n.customer_name ? `: ${n.customer_name}` : ""}`, body: n.body })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-glass px-3.5 text-small text-pearl transition-colors hover:border-magenta/60 hover:bg-magenta/10"
                            >
                              <WhatsAppIcon />
                              {m.sendOnWhatsApp}
                            </a>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8.2 19L4 20Z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.2-1.8-.9-.8.8a4 4 0 0 1-2.1-2.1l.8-.8-.9-1.8L9 9.5Z" />
    </svg>
  );
}
