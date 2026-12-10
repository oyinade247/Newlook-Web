"use client";

/**
 * Admin console kit. Every admin screen is built from these so the console stays consistent:
 * same tokens as the site (DESIGN.md) but denser and calmer: no ambient motion, motion only on
 * open/close/confirm. Import from "@/components/admin/kit".
 */

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import { errorText, runtimeLocale } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";

/* ------------------------------------------------------------------------------- layout pieces */

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-display-s">{title}</h1>
        {description ? <p className="mt-2 max-w-[60ch] text-small text-ash">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

/** A titled surface. Use for groups of related controls or a list. */
export function Panel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx("petal border border-glass bg-charcoal p-5 md:p-6", className)}>
      {title || actions ? (
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            {title ? <h2 className="font-display text-xl">{title}</h2> : null}
            {description ? <p className="mt-1 text-small text-ash">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Segmented tabs for sub-views inside one admin page. */
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  const listRef = useRef<HTMLDivElement>(null);
  // On narrow screens the row scrolls sideways: keep the selected tab in view (e.g. after a deep link).
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !tab) return;
    if (tab.offsetLeft < list.scrollLeft || tab.offsetLeft + tab.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
    }
  }, [value]);
  return (
    <div ref={listRef} role="tablist" className="scrollbar-none relative mb-6 flex gap-1 overflow-x-auto">
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          type="button"
          aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={clsx(
            "relative min-h-11 shrink-0 rounded-full px-4 py-2 text-small transition-colors duration-200",
            value === it.value ? "text-pearl" : "text-ash hover:text-pearl",
          )}
        >
          {value === it.value ? (
            <motion.span layoutId={`admin-tab-${items.map((i) => i.value).join("-")}`} transition={transition.petal} className="absolute inset-0 rounded-full border border-magenta/60 bg-magenta/12" />
          ) : null}
          <span className="relative">
            {it.label}
            {typeof it.count === "number" ? <span className="ml-1.5 text-ash tabular-nums">{it.count}</span> : null}
          </span>
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------------------- form controls */

const control =
  "petal-sm w-full border border-glass bg-charcoal-2 px-3.5 py-2.5 text-small text-pearl placeholder:text-ash/60 transition-colors focus:border-magenta focus:outline-none disabled:opacity-50";

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("block", className)}>
      <span className="mb-1.5 block text-small text-ash">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-micro text-magenta">{error}</span> : hint ? <span className="mt-1.5 block text-micro text-ash">{hint}</span> : null}
    </label>
  );
}

export const Input = (props: InputHTMLAttributes<HTMLInputElement>) => <input {...props} className={clsx(control, props.className)} />;
export const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={clsx(control, props.className)} />;
export const Textarea = (props: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={4} {...props} className={clsx(control, "leading-relaxed", props.className)} />;

/** FCFA amount input: shows whole francs, stores minor units (x100) like the API. */
export function MoneyInput({ valueMinor, onChange, ...rest }: { valueMinor: number; onChange: (minor: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <div className="relative">
      <Input
        {...rest}
        inputMode="numeric"
        value={Number.isFinite(valueMinor) ? String(Math.round(valueMinor / 100)) : ""}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value.replace(/\D/g, "") || 0)) * 100)}
        className="pr-16 tabular-nums"
      />
      <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-micro text-ash">FCFA</span>
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className={clsx("flex items-start justify-between gap-4 py-1", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
      <span>
        <span className="block text-small">{label}</span>
        {hint ? <span className="mt-0.5 block text-micro text-ash">{hint}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx("relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 disabled:opacity-40", checked ? "border-magenta bg-magenta" : "border-glass-strong bg-charcoal-2")}
      >
        <motion.span layout transition={transition.badge} className={clsx("absolute top-0.5 size-[18px] rounded-full bg-pearl", checked ? "right-0.5" : "left-0.5")} />
      </button>
    </label>
  );
}

/* ------------------------------------------------------------------------------- buttons */

type BtnVariant = "primary" | "ghost" | "danger" | "quiet";
const btnBase =
  "petal-sm inline-flex h-10 items-center justify-center gap-2 px-4 text-small font-medium transition-[background,border-color,box-shadow,color] duration-200 disabled:cursor-not-allowed disabled:opacity-45";
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-gradient-to-br from-magenta to-magenta-deep text-pearl shadow-[0_8px_24px_-12px_rgb(255_30_138/0.8)] hover:shadow-[0_10px_30px_-10px_rgb(255_30_138/0.95)]",
  ghost: "border border-glass bg-charcoal-2 text-pearl hover:border-glass-strong",
  danger: "border border-magenta/50 text-magenta hover:bg-magenta/10",
  quiet: "text-ash hover:text-pearl",
};

export function Btn({ variant = "ghost", className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  return <button type="button" {...props} className={clsx(btnBase, btnVariants[variant], className)} />;
}

/** Destructive or irreversible actions: first click arms, second click (within 4 s) confirms. */
export function ConfirmButton({ children, confirmLabel, onConfirm, variant = "danger", disabled }: { children: ReactNode; confirmLabel?: string; onConfirm: () => void | Promise<void>; variant?: BtnVariant; disabled?: boolean }) {
  const { t } = useT();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(t);
  }, [armed]);
  return (
    <Btn
      variant={armed ? "primary" : variant}
      disabled={disabled || busy}
      onClick={async () => {
        if (!armed) return setArmed(true);
        setBusy(true);
        try {
          await onConfirm();
        } finally {
          setBusy(false);
          setArmed(false);
        }
      }}
    >
      {busy ? t.common.working : armed ? (confirmLabel ?? t.common.clickAgainToConfirm) : children}
    </Btn>
  );
}

/* ------------------------------------------------------------------------------- status + empty */

export type Tone = "positive" | "attention" | "neutral" | "negative";
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-micro",
        tone === "positive" && "border-rose/40 text-rose",
        tone === "attention" && "border-magenta/60 bg-magenta/10 text-pearl",
        tone === "neutral" && "border-glass text-ash",
        tone === "negative" && "border-ash/30 text-ash line-through decoration-ash/40",
      )}
    >
      <span aria-hidden className={clsx("size-1.5 rounded-full", tone === "positive" && "bg-rose", tone === "attention" && "bg-magenta", tone !== "positive" && tone !== "attention" && "bg-ash/50")} />
      {children}
    </span>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="py-12 text-center">
      <p className="font-display text-xl">{title}</p>
      {body ? <p className="mx-auto mt-2 max-w-[44ch] text-small text-ash">{body}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  const { t } = useT();
  return (
    <div className="space-y-3" aria-busy="true" aria-label={t.common.loading}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-charcoal-2" />
      ))}
    </div>
  );
}

export function InlineError({ error, onRetry }: { error: string; onRetry?: () => void }) {
  const { t } = useT();
  return (
    <div role="alert" className="petal-sm flex items-center justify-between gap-4 border border-magenta/40 bg-magenta/10 px-4 py-3 text-small">
      <span>{error}</span>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="shrink-0 text-magenta hover:text-rose">
          {t.common.retry}
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------------------- data list */

export type Column<T> = { key: string; header: string; cell: (row: T) => ReactNode; className?: string; mobileHidden?: boolean };

/** Table on desktop, stacked cards on mobile. `onRowClick` makes rows open a Sheet. */
export function DataList<T>({ rows, columns, rowKey, onRowClick, empty }: { rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; onRowClick?: (row: T) => void; empty?: ReactNode }) {
  const { t } = useT();
  if (!rows.length) return <>{empty ?? <EmptyState title={t.common.nothingHereYet} />}</>;
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-small">
          <thead>
            <tr className="border-b border-glass text-micro text-ash">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={clsx("px-3 py-2.5 font-normal", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-glass">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={clsx(onRowClick && "cursor-pointer transition-colors hover:bg-charcoal-2")}
              >
                {columns.map((c) => (
                  <td key={c.key} className={clsx("px-3 py-3 align-middle", c.className)}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-glass md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)}>
            <div
              role={onRowClick ? "button" : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (e) => e.key === "Enter" && onRowClick(row) : undefined}
              className="space-y-1.5 py-4"
            >
              {columns
                .filter((c) => !c.mobileHidden)
                .map((c) => (
                  <div key={c.key} className="flex items-baseline justify-between gap-4 text-small">
                    <span className="text-micro text-ash">{c.header}</span>
                    <span className="text-right">{c.cell(row)}</span>
                  </div>
                ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ------------------------------------------------------------------------------- sheet (edit drawer) */

/** Right-side drawer for create/edit forms (full-height sheet on mobile). Escape closes, focus returns. */
export function Sheet({ open, onClose, title, description, children, footer }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode }) {
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus();
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div key="bg" className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={transition.petal} onClick={onClose} />
          <motion.div
            key="sheet"
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="glass fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col outline-none md:rounded-l-[2rem]"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%", transition: transition.exit }}
            transition={transition.drawer}
          >
            <div className="flex items-start justify-between gap-4 border-b border-glass px-6 pt-6 pb-4">
              <div>
                <h2 className="font-display text-2xl">{title}</h2>
                {description ? <p className="mt-1 text-small text-ash">{description}</p> : null}
              </div>
              <button type="button" onClick={onClose} className="pt-1 text-small text-ash hover:text-pearl">
                {t.common.close}
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>
            {footer ? <div className="flex justify-end gap-2 border-t border-glass px-6 py-4">{footer}</div> : null}
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------------------- toasts */

type Toast = { id: number; message: string; tone: "success" | "error" };
const ToastContext = createContext<((message: string, tone?: Toast["tone"]) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, transition: transition.exit }}
              transition={transition.petal}
              className={clsx("petal-sm pointer-events-auto border px-4 py-3 text-small shadow-xl", t.tone === "success" ? "border-rose/40 bg-charcoal text-pearl" : "border-magenta bg-magenta/15 text-pearl")}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

/** `const toast = useToast(); toast("Saved")` or `toast("Couldn't save", "error")`. */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside the admin layout");
  return ctx;
}

/* ------------------------------------------------------------------------------- data hooks */

/** Load data on mount (and when `deps` change). `reload()` refetches; `setData` allows optimistic edits. */
export function useResource<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;
  // Only the newest request may update the screen: when the inputs change quickly (e.g. Today opening on
  // ?date=, or clicking "Next day" twice), an older, slower response must not overwrite the current one.
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const ticket = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await loadRef.current();
      if (ticket === latest.current) setData(result);
    } catch (e) {
      if (ticket === latest.current) setError(errorMessage(e));
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void reload(), deps);
  return useMemo(() => ({ data, setData, error, loading, reload }), [data, error, loading, reload]);
}

/** Run a mutation with a toast on success and a readable toast on failure. Returns the result or null. */
export function useAction() {
  const toast = useToast();
  return useCallback(
    async <R,>(run: () => Promise<R>, success?: string): Promise<R | null> => {
      try {
        const result = await run();
        if (success) toast(success);
        return result;
      } catch (e) {
        toast(errorMessage(e), "error");
        return null;
      }
    },
    [toast],
  );
}

/** A caught error as a readable message in the active language (API errors are mapped by `code`). */
export function errorMessage(e: unknown): string {
  return errorText(e, runtimeLocale());
}
