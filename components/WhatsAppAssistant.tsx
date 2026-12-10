"use client";

import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { LotusMark } from "@/components/LotusMark";
import { useAuth, useCart } from "@/components/providers";
import { api, getBranding } from "@/lib/api";
import { messages, runtimeLocale, type Locale } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import { ease, transition } from "@/lib/motion";

/* =============================================================================================
   WhatsApp assistant: a floating button on every customer page that opens a small sheet of quick
   topics. Each topic is a plain wa.me link with a prefilled, page-aware message. The studio number
   comes from the admin's branding settings; with no number set, nothing renders.
   ============================================================================================= */

type TopicKey = "booking" | "order" | "academy" | "prices" | "other";

type PageContext = { kind: "product"; productName: string | null } | { kind: "academy" } | { kind: "other" };

/** Topic order in the sheet; labels and hints live in `t.whatsapp.topics`. */
const TOPICS: Exclude<TopicKey, "other">[] = ["booking", "order", "academy", "prices"];

/**
 * Builds the prefilled message: greeting, topic, and a line about what the customer is looking at.
 * Written in `locale` (defaults to the visitor's active language on the client).
 */
export function buildWhatsAppMessage(
  topic: TopicKey,
  ctx: PageContext,
  firstName: string | null,
  freeText = "",
  locale: Locale = runtimeLocale(),
): string {
  const m = messages[locale].whatsapp.msg;
  const hello = m.hello({ name: firstName });
  const product = ctx.kind === "product" ? ctx.productName : null;
  const onAcademy = ctx.kind === "academy";
  const parts: string[] = [];
  switch (topic) {
    case "booking":
      parts.push(m.booking);
      if (product) parts.push(m.wasLookingAt({ product }));
      if (onAcademy) parts.push(m.wasOnAcademy);
      break;
    case "order":
      parts.push(product ? m.orderProduct({ product }) : m.order);
      if (onAcademy) parts.push(m.orderStarterKit);
      break;
    case "academy":
      parts.push(m.academy);
      if (product) parts.push(m.alsoLookingAt({ product }));
      break;
    case "prices":
      parts.push(product ? m.priceProduct({ product }) : onAcademy ? m.priceAcademy : m.prices);
      break;
    case "other": {
      const text = freeText.trim();
      if (product) parts.push(m.lookingAtProduct({ product }));
      else if (onAcademy) parts.push(m.lookingAtAcademy);
      if (text) parts.push(text);
      if (!parts.length) parts.push(m.question);
      break;
    }
  }
  return `${hello} ${parts.join(" ")}`;
}

export function waHref(e164: string, message: string): string {
  return `https://wa.me/${e164.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

/* ------------------------------------------------------------------ data hooks */

function useStudioWhatsApp(): string | null {
  const [number, setNumber] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    getBranding()
      .then((b) => live && setNumber(b.whatsapp_e164 && /\d{8,}/.test(b.whatsapp_e164.replace(/\D/g, "")) ? b.whatsapp_e164 : null))
      .catch(() => live && setNumber(null));
    return () => {
      live = false;
    };
  }, []);
  return number;
}

function usePageContext(pathname: string): PageContext {
  const productId = /^\/shop\/([^/?#]+)/.exec(pathname)?.[1] ?? null;
  const [productName, setProductName] = useState<string | null>(null);

  useEffect(() => {
    setProductName(null);
    if (!productId) return;
    let live = true;
    api<{ name?: string }>(`/commerce/products/${encodeURIComponent(productId)}`)
      .then((p) => live && setProductName(p.name ?? null))
      .catch(() => {
        // The id may be a slug the API doesn't resolve: fall back to the page's own heading.
        const h1 = document.querySelector("main h1")?.textContent?.trim();
        if (live && h1) setProductName(h1);
      });
    return () => {
      live = false;
    };
  }, [productId]);

  if (productId) return { kind: "product", productName };
  if (pathname.startsWith("/academy")) return { kind: "academy" };
  return { kind: "other" };
}

/* ------------------------------------------------------------------ component */

const sheet: Variants = {
  hidden: { opacity: 0, scale: 0.86, y: 18, clipPath: "circle(12% at 92% 100%)" },
  show: {
    opacity: 1,
    scale: 1,
    y: 0,
    clipPath: "circle(150% at 92% 100%)",
    transition: { duration: 0.62, ease: ease.petal, when: "beforeChildren", staggerChildren: 0.045 },
  },
  exit: { opacity: 0, scale: 0.94, y: 10, transition: { duration: 0.2, ease: ease.exit } },
};
const sheetReduced: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};
const petalItem: Variants = {
  hidden: { opacity: 0, y: 10, rotate: -1.5 },
  show: { opacity: 1, y: 0, rotate: 0, transition: transition.petal },
};

export function WhatsAppAssistant() {
  const number = useStudioWhatsApp();
  const pathname = usePathname() ?? "/";
  const ctx = usePageContext(pathname);
  const { user } = useAuth();
  const cart = useCart();
  const reduce = useReducedMotion();
  const { t, locale } = useT();
  const W = t.whatsapp;
  const [open, setOpen] = useState(false);
  const [writing, setWriting] = useState(false);
  const [freeText, setFreeText] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const firstName = user?.full_name?.trim().split(/\s+/)[0] || null;
  // Mirrors CartPill's visibility so the button lifts above the pill instead of colliding with it.
  const pillVisible = cart.count > 0 && !cart.isOpen && !pathname.startsWith("/checkout");

  const close = useCallback(() => {
    setOpen(false);
    setWriting(false);
  }, []);

  // Close when the route changes (a link inside the page, Back/Home).
  useEffect(() => close(), [pathname, close]);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const first = panelRef.current?.querySelector<HTMLElement>("a[href], button, textarea");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), textarea")];
      if (!items.length) return;
      const [head, tail] = [items[0]!, items[items.length - 1]!];
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [open, close]);

  useEffect(() => {
    if (writing) panelRef.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
  }, [writing]);

  if (!number) return null;

  const contextLine =
    ctx.kind === "product" && ctx.productName
      ? W.context.product({ product: ctx.productName })
      : ctx.kind === "academy"
        ? W.context.academy
        : W.context.other;

  return (
    <>
      <AnimatePresence>
        {!cart.isOpen ? (
          <motion.div
            key="wa-trigger"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8, transition: transition.exit }}
            transition={transition.petal}
            className={clsx(
              "fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 transition-transform duration-700 ease-petal motion-reduce:transition-none md:right-8 md:bottom-8",
              pillVisible && "-translate-y-16 md:-translate-y-[4.5rem]",
            )}
          >
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label={W.trigger}
              className="group grid size-14 place-items-center rounded-full border border-glass-strong bg-charcoal/90 text-pearl shadow-[0_14px_40px_-14px_rgb(0_0_0/0.9),0_0_0_1px_rgb(255_30_138/0.25)] backdrop-blur-xl transition-[box-shadow,background] duration-300 ease-petal hover:bg-charcoal-2 hover:shadow-[0_14px_40px_-12px_rgb(255_30_138/0.6),0_0_0_1px_rgb(255_133_192/0.5)]"
            >
              <WhatsAppGlyph className="size-6 text-rose transition-colors group-hover:text-magenta" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {open ? (
          <>
            <motion.div
              key="wa-backdrop"
              className="fixed inset-0 z-50 bg-obsidian/60 backdrop-blur-[2px] md:bg-obsidian/25 md:backdrop-blur-none"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.petal}
              onClick={close}
              aria-hidden
            />
            <motion.div
              key="wa-panel"
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              variants={reduce ? sheetReduced : sheet}
              initial="hidden"
              animate="show"
              exit="exit"
              style={{ transformOrigin: "92% 100%" }}
              className="glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[1.75rem] p-5 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9)] md:inset-x-auto md:right-8 md:bottom-8 md:w-[23rem]"
            >
              <motion.div variants={petalItem} className="flex items-start gap-3">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-obsidian/60">
                  <LotusMark size={32} bloom={!reduce} title="" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 id={titleId} className="font-display text-xl leading-tight">
                    {W.greeting({ name: firstName })}
                  </h2>
                  <p className="mt-1 text-small text-ash">{W.answers}</p>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label={W.close}
                  className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-ash transition-colors hover:bg-charcoal-2 hover:text-pearl"
                >
                  <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
                    <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </button>
              </motion.div>

              <motion.p variants={petalItem} className="mt-4 text-micro text-ash">
                {contextLine}
              </motion.p>

              {!writing ? (
                <ul className="mt-3 space-y-2" aria-label={W.topicsLabel}>
                  {TOPICS.map((key) => (
                    <motion.li key={key} variants={petalItem}>
                      <a
                        href={waHref(number, buildWhatsAppMessage(key, ctx, firstName, "", locale))}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-topic={key}
                        aria-label={W.opensNewTab({ label: W.topics[key].label })}
                        onClick={() => window.setTimeout(close, 150)}
                        className="petal-sm group flex items-center justify-between gap-3 border border-glass bg-charcoal-2/60 px-4 py-3 transition-colors hover:border-magenta/60 hover:bg-magenta/10"
                      >
                        <span className="min-w-0">
                          <span className="block text-small text-pearl">{W.topics[key].label}</span>
                          <span className="block text-micro text-ash">{W.topics[key].hint}</span>
                        </span>
                        <WhatsAppGlyph className="size-4 shrink-0 text-ash transition-colors group-hover:text-magenta" />
                      </a>
                    </motion.li>
                  ))}
                  <motion.li variants={petalItem}>
                    <button
                      type="button"
                      onClick={() => setWriting(true)}
                      data-topic="other"
                      className="petal-sm flex w-full items-center justify-between gap-3 border border-dashed border-glass-strong px-4 py-3 text-left transition-colors hover:border-magenta/60"
                    >
                      <span>
                        <span className="block text-small text-pearl">{W.other.label}</span>
                        <span className="block text-micro text-ash">{W.other.hint}</span>
                      </span>
                    </button>
                  </motion.li>
                </ul>
              ) : (
                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={transition.petal}
                  className="mt-3"
                >
                  <label htmlFor={`${titleId}-text`} className="text-small text-ash">
                    {W.yourQuestion}
                  </label>
                  <textarea
                    id={`${titleId}-text`}
                    value={freeText}
                    onChange={(e) => setFreeText(e.target.value)}
                    rows={4}
                    maxLength={600}
                    placeholder={W.placeholder}
                    className="petal-sm mt-2 w-full resize-none border border-glass bg-charcoal-2 px-4 py-3 text-small text-pearl placeholder:text-ash/60 focus:border-magenta focus:outline-none"
                  />
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <button type="button" onClick={() => setWriting(false)} className="text-small text-ash hover:text-pearl">
                      {W.backToTopics}
                    </button>
                    <a
                      href={waHref(number, buildWhatsAppMessage("other", ctx, firstName, freeText, locale))}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-topic="other-send"
                      aria-disabled={!freeText.trim()}
                      onClick={(e) => {
                        if (!freeText.trim()) {
                          e.preventDefault();
                          return;
                        }
                        window.setTimeout(close, 150);
                      }}
                      className={clsx(
                        "petal-sm inline-flex h-11 items-center gap-2 bg-gradient-to-br from-magenta to-magenta-deep px-5 text-small font-medium text-pearl transition-opacity",
                        !freeText.trim() && "opacity-45",
                      )}
                    >
                      <WhatsAppGlyph className="size-4" />
                      {W.send}
                    </a>
                  </div>
                </motion.div>
              )}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91A9.85 9.85 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.23 8.23 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.24 8.24 0 0 1 8.24 8.25c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.15.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.29Z" />
    </svg>
  );
}
