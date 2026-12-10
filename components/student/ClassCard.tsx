"use client";

import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState, type ReactNode } from "react";

import { Button, ErrorNote, StatusDot } from "@/components/ui";
import { fcfa, type Formatters } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { useBusinessLines } from "@/lib/useBusinessLines";
import { ease, transition } from "@/lib/motion";

import type { StudentEnrollment } from "./types";

const STATUS_TONE: Record<string, "open" | "low" | "closed"> = {
  PENDING_DEPOSIT: "low",
  ENROLLED_BALANCE_DUE: "open",
  ENROLLED_FULLY_PAID: "open",
  COMPLETED_CERTIFIED: "open",
  SUSPENDED_OVERDUE: "low",
  FORFEITED: "closed",
  CANCELLED: "closed",
};

function dateRange(
  fmt: Formatters,
  rangeText: (p: { start: string; end: string }) => string,
  start?: string,
  end?: string,
): string | null {
  if (!start) return null;
  if (!end || fmt.dayMonth(start) === fmt.dayMonth(end)) return fmt.dateLong(start);
  return rangeText({ start: fmt.dayMonth(start), end: fmt.dateLong(end) });
}

function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

export function isBalanceOpen(e: StudentEnrollment): boolean {
  return ["ENROLLED_BALANCE_DUE", "SUSPENDED_OVERDUE"].includes(e.status) && e.balance_remaining_minor > 0;
}

export function isOverdue(e: StudentEnrollment): boolean {
  if (!isBalanceOpen(e)) return false;
  return e.status === "SUSPENDED_OVERDUE" || (e.balance_due_utc ? new Date(e.balance_due_utc).getTime() < Date.now() : false);
}

/** Smallest part payment the API takes: 5 000 FCFA, or what is left if that is less. */
export const MIN_PART_MINOR = 500_000;

/** One enrolled class: programme, dates, status and the payment plan as a progress bar. */
export function ClassCard({
  enrollment: e,
  onPay,
  paying,
  confirming,
  error,
  pendingAmountMinor = null,
  stillWaiting = false,
  onCheckAgain,
  children,
}: {
  enrollment: StudentEnrollment;
  /** `null` pays everything left; a number pays that part (minor units). */
  onPay: (amountMinor: number | null) => void;
  paying: boolean;
  confirming: boolean;
  error: string | null;
  pendingAmountMinor?: number | null;
  stillWaiting?: boolean;
  onCheckAgain?: () => void;
  children?: ReactNode;
}) {
  const reduce = useReducedMotion();
  const { t, fmt } = useT();
  const { label: lineLabel } = useBusinessLines();
  const m = t.student.card;
  const day = fmt.dateLong;
  const status = {
    text: m.status[e.status] ?? e.status.toLowerCase().replace(/_/g, " "),
    tone: STATUS_TONE[e.status] ?? ("closed" as const),
  };
  const pct = e.total_fee_minor > 0 ? Math.min(100, Math.round((e.amount_paid_minor / e.total_fee_minor) * 100)) : 0;
  const open = isBalanceOpen(e);
  const overdue = isOverdue(e);
  const dates = dateRange(fmt, m.dateRange, e.starts_at_utc, e.ends_at_utc);
  const daysLeft = e.balance_due_utc ? daysUntil(e.balance_due_utc) : null;

  let dueLine: string | null = null;
  if (open && e.balance_due_utc) {
    if (overdue) {
      dueLine =
        e.status === "SUSPENDED_OVERDUE"
          ? m.overdueSuspended({ date: day(e.balance_due_utc) })
          : m.overdue({ date: day(e.balance_due_utc) });
    } else {
      dueLine = m.dueBy({ date: day(e.balance_due_utc), days: daysLeft !== null && daysLeft <= 14 ? daysLeft : null });
    }
  } else if (e.status === "PENDING_DEPOSIT") {
    dueLine = m.depositPending;
  }

  return (
    <article className="petal border border-glass bg-charcoal p-5 md:p-7" aria-labelledby={`class-${e.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-micro text-rose">
            {e.discipline ? lineLabel(e.discipline) : m.academy}
            {e.payment_plan_mode === "SPLIT_DEPOSIT" ? m.planSplit : m.planFull}
          </p>
          <h3 id={`class-${e.id}`} className="mt-1 font-display text-2xl leading-tight">
            {e.program_title ?? m.classFallback}
          </h3>
          {dates ? <p className="mt-1 text-small text-ash">{dates}</p> : null}
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <StatusDot tone={status.tone}>{status.text}</StatusDot>
          <p className="text-micro text-ash">{m.ref({ ref: e.enrollment_number })}</p>
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-4 text-small">
          <span className="text-ash">
            <span className="text-pearl tabular-nums">{fcfa(e.amount_paid_minor)}</span> {m.paidOf}{" "}
            <span className="tabular-nums">{fcfa(e.total_fee_minor)}</span>
          </span>
          <span className="tabular-nums text-ash">{pct}%</span>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-glass-strong"
          role="progressbar"
          aria-label={m.paidFor({ title: e.program_title ?? m.thisClass })}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-valuetext={m.paidOfText({ paid: fcfa(e.amount_paid_minor), total: fcfa(e.total_fee_minor) })}
        >
          <motion.div
            className={
              overdue
                ? "h-full origin-left rounded-full bg-gradient-to-r from-magenta-deep to-magenta"
                : "h-full origin-left rounded-full bg-gradient-to-r from-rose to-magenta"
            }
            style={{ width: `${pct}%` }}
            initial={reduce ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.9, ease: ease.petal, delay: 0.15 }}
          />
        </div>
        <p className="mt-2 text-micro text-ash">
          {m.breakdown({ tuition: fcfa(e.tuition_minor), kit: fcfa(e.kit_minor) })}
        </p>
      </div>

      {dueLine || open ? (
        <div
          className={
            overdue
              ? "petal-sm mt-5 border border-magenta/50 bg-magenta/10 p-4"
              : "petal-sm mt-5 border border-glass bg-charcoal-2/60 p-4"
          }
        >
          {open ? (
            <p className="text-small">
              <span className="font-medium">{fcfa(e.balance_remaining_minor)}</span>{" "}
              <span className="text-ash">{m.leftToPay}</span>
            </p>
          ) : null}
          {dueLine ? <p className="mt-1 text-small text-ash">{dueLine}</p> : null}
          {open && confirming ? (
            <PaymentPending
              amountMinor={pendingAmountMinor}
              stillWaiting={stillWaiting}
              onCheckAgain={onCheckAgain}
            />
          ) : open ? (
            <BalanceChooser balanceMinor={e.balance_remaining_minor} paying={paying} onPay={onPay} />
          ) : null}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      ) : null}
      {children}
    </article>
  );
}

/** "Pay my balance": choose the full balance or a part (at least 5 000 FCFA), then start a secure payment. */
function BalanceChooser({
  balanceMinor,
  paying,
  onPay,
}: {
  balanceMinor: number;
  paying: boolean;
  onPay: (amountMinor: number | null) => void;
}) {
  const { t } = useT();
  const m = t.student.card;
  const p = t.students.pay;
  const [choosing, setChoosing] = useState(false);
  const [mode, setMode] = useState<"full" | "part">("full");
  const [francs, setFrancs] = useState("");
  const [touched, setTouched] = useState(false);
  const minMinor = Math.min(MIN_PART_MINOR, balanceMinor);
  // A part payment only makes sense when more than the minimum is left.
  const canSplit = balanceMinor > MIN_PART_MINOR;
  const partMinor = Number(francs.replace(/\D/g, "") || 0) * 100;
  const partError =
    mode !== "part"
      ? null
      : !partMinor
        ? p.enterAmount
        : partMinor < minMinor
          ? p.tooSmall({ min: fcfa(minMinor) })
          : partMinor > balanceMinor
            ? p.tooBig({ max: fcfa(balanceMinor) })
            : null;
  const amountNow = mode === "full" ? balanceMinor : partMinor;

  if (!choosing) {
    return (
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button onClick={() => setChoosing(true)} disabled={paying} className="w-full sm:w-auto">
          {paying ? m.starting : m.pay}
        </Button>
        <p className="text-micro text-ash">{m.methods}</p>
      </div>
    );
  }

  return (
    <form
      className="mt-4"
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        setTouched(true);
        if (partError) return;
        onPay(mode === "full" ? null : partMinor);
      }}
    >
      <fieldset>
        <legend className="mb-3 text-small text-pearl">{p.title}</legend>
        <div className={clsx("grid gap-2", canSplit && "sm:grid-cols-2")}>
          <ChoiceCard checked={mode === "full"} onSelect={() => setMode("full")} name="pay-mode" title={p.full} detail={fcfa(balanceMinor)} />
          {canSplit ? (
            <ChoiceCard
              checked={mode === "part"}
              onSelect={() => setMode("part")}
              name="pay-mode"
              title={p.part}
              detail={p.range({ min: fcfa(minMinor), max: fcfa(balanceMinor) })}
            />
          ) : null}
        </div>
      </fieldset>
      <AnimatePresence initial={false}>
        {mode === "part" ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={transition.petal}
            className="overflow-hidden"
          >
            <label className="mt-4 block">
              <span className="mb-1.5 block text-small text-ash">{p.amountLabel}</span>
              <span className="relative block">
                <input
                  name="part-amount"
                  inputMode="numeric"
                  autoComplete="off"
                  value={francs}
                  onChange={(ev) => setFrancs(ev.target.value.replace(/[^\d\s]/g, ""))}
                  onBlur={() => setTouched(true)}
                  placeholder={String(Math.round(minMinor / 100))}
                  aria-invalid={Boolean(touched && partError)}
                  aria-describedby="part-amount-help"
                  className="petal-sm h-12 w-full border border-glass bg-obsidian/60 pr-16 pl-4 text-base text-pearl tabular-nums placeholder:text-ash/60 focus:border-magenta/70 focus:outline-none"
                />
                <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-micro text-ash">FCFA</span>
              </span>
              <span id="part-amount-help" className={clsx("mt-1.5 block text-micro", touched && partError ? "text-magenta" : "text-ash")} role={touched && partError ? "alert" : undefined}>
                {touched && partError ? partError : p.range({ min: fcfa(minMinor), max: fcfa(balanceMinor) })}
              </span>
            </label>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button type="submit" disabled={paying} className="w-full sm:w-auto">
          {paying ? m.starting : p.submit({ amount: fcfa(amountNow > 0 ? amountNow : balanceMinor) })}
        </Button>
        <button
          type="button"
          onClick={() => {
            setChoosing(false);
            setMode("full");
            setFrancs("");
            setTouched(false);
          }}
          className="inline-flex min-h-11 items-center justify-center px-4 text-small text-ash hover:text-pearl"
        >
          {p.cancel}
        </button>
      </div>
      <p className="mt-2 text-micro text-ash">{m.methods}</p>
    </form>
  );
}

function ChoiceCard({ checked, onSelect, name, title, detail }: { checked: boolean; onSelect: () => void; name: string; title: string; detail: string }) {
  return (
    <label
      className={clsx(
        "petal-sm flex min-h-11 cursor-pointer items-start gap-3 border px-4 py-3 transition-colors",
        checked ? "border-magenta bg-magenta/10" : "border-glass hover:border-glass-strong",
      )}
    >
      <input type="radio" name={name} className="mt-1 accent-magenta" checked={checked} onChange={onSelect} />
      <span className="min-w-0">
        <span className="block text-small text-pearl">{title}</span>
        <span className="mt-0.5 block text-micro text-ash tabular-nums">{detail}</span>
      </span>
    </label>
  );
}

/** Waiting for Paystack to confirm a balance payment: the page polls; the student can check again. */
function PaymentPending({ amountMinor, stillWaiting, onCheckAgain }: { amountMinor: number | null; stillWaiting: boolean; onCheckAgain?: () => void }) {
  const { t } = useT();
  const p = t.students.pay;
  return (
    <div role="status" data-payment-pending className="petal-sm mt-4 border border-rose/40 bg-rose/5 p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden className="animate-spin-slow mt-0.5 size-5 shrink-0 rounded-full border-2 border-magenta/25 border-t-magenta" />
        <div className="min-w-0">
          <p className="text-small font-medium">{amountMinor ? p.waitingTitle({ amount: fcfa(amountMinor) }) : t.student.card.confirming}</p>
          <p className="mt-1 text-micro text-ash">{stillWaiting ? p.stillWaiting : p.waitingBody}</p>
        </div>
      </div>
      {onCheckAgain ? (
        <button
          type="button"
          onClick={onCheckAgain}
          className="petal-sm glass mt-3 inline-flex min-h-11 items-center px-4 text-small text-pearl hover:border-glass-strong"
        >
          {p.checkAgain}
        </button>
      ) : null}
    </div>
  );
}
