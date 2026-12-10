"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { AuthForm } from "@/components/AuthForm";
import { academyDepositMinor, useAuth, useCart } from "@/components/providers";
import type { ClassApplication, StudentDashboard } from "@/components/student/types";
import { Button, ButtonLink, ErrorNote, StatusDot } from "@/components/ui";
import { ApiError, api, getProgram, getPrograms } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { useBusinessLines } from "@/lib/useBusinessLines";
import type { Messages } from "@/lib/i18n";
import { transition } from "@/lib/motion";
import type { Cohort, KitTier } from "@/lib/types";

type Plan = "FULL_UPFRONT" | "SPLIT_DEPOSIT";

function seatTone(c: Cohort, m: Messages["academy"]["cohorts"]): { tone: "open" | "low" | "closed"; text: string } {
  if (c.seats_available <= 0 || c.status === "FULL") return { tone: "closed", text: m.classFull };
  if (c.seats_available <= 2) return { tone: "low", text: m.seatsLeft({ n: c.seats_available }) };
  return { tone: "open", text: m.seatsOpen({ n: c.seats_available, capacity: c.seat_capacity }) };
}

/** The signed-in customer's applications (latest per class) and the classes they already have a place in. */
function useMyAcademy() {
  const { user } = useAuth();
  const [apps, setApps] = useState<Record<string, ClassApplication>>({});
  const [enrolled, setEnrolled] = useState<Set<string>>(new Set());
  const load = useCallback(async () => {
    if (!user || user.role !== "CUSTOMER") {
      setApps({});
      setEnrolled(new Set());
      return;
    }
    const [list, dash] = await Promise.all([
      api<{ items: ClassApplication[] }>("/academy/me/applications", { auth: true, cache: "no-store" }).catch(() => ({ items: [] })),
      api<StudentDashboard>("/academy/me/dashboard", { auth: true, cache: "no-store" }).catch(() => ({ enrollments: [] })),
    ]);
    const byCohort: Record<string, ClassApplication> = {};
    // Oldest first, so the newest application for a class wins.
    for (const a of [...list.items].sort((x, y) => (x.created_at_utc ?? "").localeCompare(y.created_at_utc ?? ""))) byCohort[a.cohort_id] = a;
    setApps(byCohort);
    setEnrolled(new Set((dash.enrollments ?? []).filter((e) => !["FORFEITED", "CANCELLED"].includes(e.status)).map((e) => e.cohort_id)));
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  const setApp = (a: ClassApplication) => setApps((m) => ({ ...m, [a.cohort_id]: a }));
  return { apps, enrolled, setApp };
}

export function CohortList({ cohorts, approvalProgramIds }: { cohorts: Cohort[]; approvalProgramIds?: string[] }) {
  const { t } = useT();
  const [approval, setApproval] = useState<Set<string>>(new Set(approvalProgramIds ?? []));
  // Places without the list from the server (the home page) look it up here.
  useEffect(() => {
    if (approvalProgramIds) return;
    getPrograms()
      .then((p) => setApproval(new Set(p.items.filter((x) => x.requires_approval).map((x) => x.program_id))))
      .catch(() => undefined);
  }, [approvalProgramIds]);
  const mine = useMyAcademy();
  // The approval email links to /academy?apply=<class>: open that class, ready to pay.
  const [deepLink, setDeepLink] = useState<string | null>(null);
  useEffect(() => setDeepLink(new URLSearchParams(window.location.search).get("apply")), []);

  if (!cohorts.length) {
    return <p className="text-ash">{t.academy.cohorts.empty}</p>;
  }
  return (
    <ul className="divide-y divide-glass border-y border-glass">
      {cohorts.map((c) => (
        <CohortRow
          key={c.cohort_id}
          cohort={c}
          needsApproval={approval.has(c.program_id)}
          application={mine.apps[c.cohort_id] ?? null}
          enrolled={mine.enrolled.has(c.cohort_id)}
          onApplication={mine.setApp}
          autoOpen={deepLink === c.cohort_id}
        />
      ))}
    </ul>
  );
}

function CohortRow({
  cohort,
  needsApproval,
  application,
  enrolled,
  onApplication,
  autoOpen,
}: {
  cohort: Cohort;
  needsApproval: boolean;
  application: ClassApplication | null;
  enrolled: boolean;
  onApplication: (a: ClassApplication) => void;
  autoOpen: boolean;
}) {
  const cart = useCart();
  const router = useRouter();
  const { user } = useAuth();
  const { t, fmt, err } = useT();
  const { label: lineLabel } = useBusinessLines();
  const m = t.academy.cohorts;
  const ap = t.students.apply;
  const [open, setOpen] = useState(false);
  const [kits, setKits] = useState<KitTier[] | null>(null);
  const [kitId, setKitId] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan>("SPLIT_DEPOSIT");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rowRef = useRef<HTMLLIElement>(null);
  const seats = seatTone(cohort, m);
  const full = seats.tone === "closed";
  const fillPct = Math.round(((cohort.seat_capacity - cohort.seats_available) / Math.max(cohort.seat_capacity, 1)) * 100);
  const approved = application?.status === "APPROVED";
  // An approved student may still pay when the last seat is held for them; otherwise a full class is closed.
  const closed = full && !approved && !enrolled;

  const loadKits = useCallback(async () => {
    if (kits) return;
    try {
      const program = await getProgram(cohort.program_id);
      setKits(program.kit_tiers);
      setKitId((current) => current ?? program.kit_tiers[0]?.kit_tier_id ?? null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : m.kitsError);
    }
  }, [kits, cohort.program_id, m.kitsError]);

  const toggle = () => {
    setOpen((v) => !v);
    void loadKits();
  };

  // Deep link from the approval email: open this class and bring it into view.
  useEffect(() => {
    if (!autoOpen) return;
    setOpen(true);
    void loadKits();
    window.setTimeout(() => rowRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);

  // An application remembers the kit and plan the student chose.
  useEffect(() => {
    if (application?.kit_tier_id) setKitId(application.kit_tier_id);
    if (application?.payment_plan_mode) setPlan(application.payment_plan_mode);
  }, [application?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const kit = kits?.find((k) => k.kit_tier_id === kitId) ?? null;
  const total = cohort.base_tuition_minor + (kit?.kit_price_minor ?? 0);
  const override = approved && application?.deposit_override_minor ? application.deposit_override_minor : null;
  const deposit = override ? Math.max(1, Math.min(total, override)) : academyDepositMinor(total, cohort);

  const apply = async () => {
    setBusy(true);
    setError(null);
    try {
      const created = await api<ClassApplication>("/academy/applications", {
        method: "POST",
        auth: true,
        body: { cohort_id: cohort.cohort_id, kit_tier_id: kitId ?? undefined, payment_plan_mode: plan, message: message.trim() || undefined },
      });
      onApplication(created);
      setMessage("");
    } catch (e) {
      setError(e instanceof ApiError ? err(e) : ap.error);
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    if (!application) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api<ClassApplication>(`/academy/applications/${application.id}/withdraw`, { method: "POST", auth: true });
      onApplication({ ...application, ...updated, status: updated?.status ?? "WITHDRAWN" });
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  };

  const reserve = (goToCheckout: boolean) => {
    if (!kit) return;
    cart.setAcademy({ cohort, kitTier: kit, plan, depositOverrideMinor: override });
    setOpen(false);
    if (goToCheckout) router.push("/checkout");
    else cart.open();
  };

  const buttonLabel = enrolled
    ? ap.enrolled
    : closed
      ? m.classFull
      : open
        ? m.hideOptions
        : needsApproval
          ? approved
            ? ap.payNow
            : ap.cta
          : m.from({ amount: fcfa(cohort.base_tuition_minor) });

  /** Kit and payment plan choice, shared by "Reserve", "Apply" and "Approved: pay". */
  const choices = (
    <>
      {kits?.length ? (
        <fieldset>
          <legend className="mb-3 text-small text-ash">{m.yourKit}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {kits.map((k) => (
              <label
                key={k.kit_tier_id}
                className={clsx(
                  "petal-sm flex min-h-11 cursor-pointer items-center justify-between border px-4 py-3 transition-colors",
                  kitId === k.kit_tier_id ? "border-magenta bg-magenta/10" : "border-glass hover:border-glass-strong",
                )}
              >
                <span className="flex items-center gap-3">
                  <input type="radio" name={`kit-${cohort.cohort_id}`} className="accent-magenta" checked={kitId === k.kit_tier_id} onChange={() => setKitId(k.kit_tier_id)} />
                  {k.name}
                </span>
                <span className="text-small tabular-nums text-ash">{fcfa(k.kit_price_minor)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {kit ? (
        <fieldset className="mt-5">
          <legend className="mb-3 text-small text-ash">{m.howToPay}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["SPLIT_DEPOSIT", m.depositToday({ amount: fcfa(deposit) }), m.depositHint],
                ["FULL_UPFRONT", m.fullToday({ amount: fcfa(total) }), m.fullHint],
              ] as const
            ).map(([value, title, hint]) => (
              <label
                key={value}
                className={clsx(
                  "petal-sm cursor-pointer border px-4 py-3 transition-colors",
                  plan === value ? "border-magenta bg-magenta/10" : "border-glass hover:border-glass-strong",
                )}
              >
                <span className="flex items-center gap-3">
                  <input type="radio" name={`plan-${cohort.cohort_id}`} className="accent-magenta" checked={plan === value} onChange={() => setPlan(value)} />
                  {title}
                </span>
                <span className="mt-1 block pl-7 text-micro text-ash">{hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
    </>
  );

  let panel: React.ReactNode;
  if (!needsApproval) {
    panel = (
      <>
        {choices}
        {kit ? (
          <Button className="mt-5 w-full sm:w-auto" onClick={() => reserve(false)}>
            {m.reserve}
          </Button>
        ) : null}
      </>
    );
  } else if (!user) {
    panel = (
      <>
        <p className="font-display text-xl">{ap.title}</p>
        <p className="mt-2 max-w-[52ch] text-small text-ash">{ap.intro}</p>
        <p className="mt-4 text-small text-pearl">{ap.signIn}</p>
        <div className="mt-4 max-w-md">
          <AuthForm />
        </div>
      </>
    );
  } else if (application?.status === "PENDING") {
    panel = (
      <div data-application-status="PENDING">
        <p className="font-display text-xl">{ap.pending}</p>
        <p className="mt-2 max-w-[52ch] text-small text-ash">{ap.pendingBody}</p>
        <button
          type="button"
          disabled={busy}
          onClick={withdraw}
          className="petal-sm mt-4 inline-flex min-h-11 items-center border border-glass px-4 text-small text-ash hover:border-glass-strong hover:text-pearl disabled:opacity-45"
        >
          {busy ? ap.withdrawing : ap.withdraw}
        </button>
      </div>
    );
  } else if (approved) {
    panel = (
      <div data-application-status="APPROVED">
        <p className="font-display text-xl">
          {plan === "SPLIT_DEPOSIT" ? ap.approvedDeposit({ amount: fcfa(deposit) }) : ap.approvedFull({ amount: fcfa(total) })}
        </p>
        <p className="mt-2 mb-5 max-w-[52ch] text-small text-ash">{ap.approvedBody}</p>
        {application?.decision_note ? <p className="-mt-3 mb-5 text-small text-pearl/85">{ap.note({ note: application.decision_note })}</p> : null}
        {choices}
        {kit ? (
          <Button className="mt-5 w-full sm:w-auto" onClick={() => reserve(true)}>
            {ap.payNow}
          </Button>
        ) : null}
      </div>
    );
  } else {
    panel = (
      <div data-application-status={application?.status ?? "NONE"}>
        {application?.status === "DECLINED" ? (
          <div className="petal-sm mb-5 border border-glass bg-charcoal-2/60 p-4 text-small">
            <p>{ap.declined}</p>
            {application.decision_note ? <p className="mt-1 text-ash">{ap.note({ note: application.decision_note })}</p> : null}
          </div>
        ) : application?.status === "WITHDRAWN" ? (
          <p className="mb-5 text-small text-ash">{ap.withdrawn}</p>
        ) : null}
        <p className="font-display text-xl">{ap.title}</p>
        <p className="mt-2 mb-5 max-w-[52ch] text-small text-ash">{ap.intro}</p>
        {choices}
        <label className="mt-5 block">
          <span className="mb-1.5 block text-small text-ash">{ap.message}</span>
          <textarea
            name="application-message"
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={ap.messagePlaceholder}
            className="petal-sm w-full border border-glass bg-obsidian/60 px-4 py-3 text-base text-pearl placeholder:text-ash/60 focus:border-magenta/70 focus:outline-none"
          />
        </label>
        <Button className="mt-4 w-full sm:w-auto" onClick={apply} disabled={busy || (kits !== null && kits.length > 0 && !kit)}>
          {busy ? ap.sending : application ? ap.applyAgain : ap.send}
        </Button>
      </div>
    );
  }

  return (
    <li ref={rowRef} className="scroll-mt-24 py-6" data-cohort={cohort.cohort_id}>
      <div className="grid gap-4 md:grid-cols-[1fr_14rem_auto] md:items-center">
        <div>
          <p className="text-micro text-rose">
            {m.disciplineFormat({
              discipline: lineLabel(cohort.discipline),
              format: cohort.cohort_format === "ONE_ON_ONE" ? m.oneToOne : m.smallGroup,
            })}
            {needsApproval ? <span className="ml-2 rounded-full border border-rose/40 px-2 py-0.5 text-micro text-pearl/80">{ap.badge}</span> : null}
          </p>
          <h3 className="mt-1 font-display text-2xl">{cohort.program_title}</h3>
          <p className="mt-1 text-small text-ash">{m.starts({ date: fmt.longDate(cohort.starts_at_utc) })}</p>
          {needsApproval && application && !enrolled ? (
            <p className="mt-1 text-micro text-pearl/80">{t.students.applications.status[application.status] ?? application.status}</p>
          ) : null}
        </div>
        <div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-glass-strong"
            role="meter"
            aria-label={m.seatsTaken}
            aria-valuemin={0}
            aria-valuemax={cohort.seat_capacity}
            aria-valuenow={cohort.seat_capacity - cohort.seats_available}
          >
            <div className="h-full rounded-full bg-gradient-to-r from-rose to-magenta" style={{ width: `${fillPct}%` }} />
          </div>
          <div className="mt-2">
            <StatusDot tone={seats.tone}>{seats.text}</StatusDot>
          </div>
        </div>
        {enrolled ? (
          <ButtonLink href="/academy/me" variant="ghost">
            {ap.seeClasses}
          </ButtonLink>
        ) : (
          <Button variant={closed ? "ghost" : "primary"} disabled={closed} onClick={toggle} aria-expanded={open}>
            {buttonLabel}
          </Button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && !enrolled ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={transition.petal}
            className="overflow-hidden"
          >
            <div className="petal mt-5 border border-glass bg-charcoal p-5 md:p-6">
              {error ? (
                <div className="mb-4">
                  <ErrorNote message={error} />
                </div>
              ) : null}
              {kits === null && !error && (!needsApproval || user) ? <p className="mb-4 text-small text-ash">{m.loadingKits}</p> : null}
              {panel}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}
