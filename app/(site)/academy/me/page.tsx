"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { AuthForm } from "@/components/AuthForm";
import { LotusMark } from "@/components/LotusMark";
import { useAuth, useStudentStatus } from "@/components/providers";
import { ApplicationList } from "@/components/student/ApplicationList";
import { CertificateList } from "@/components/student/CertificateList";
import { ClassCard, isBalanceOpen } from "@/components/student/ClassCard";
import { SupplyList } from "@/components/student/SupplyList";
import {
  CONFIRMED_STATUSES,
  PENDING_BALANCE_KEY,
  type BalancePayment,
  type ClassApplication,
  type PendingBalance,
  type StudentCertificate,
  type StudentDashboard,
  type StudentEnrollment,
} from "@/components/student/types";
import { ButtonLink, ErrorNote } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { riseChild, staggerParent } from "@/lib/motion";
import type { Paginated, Product } from "@/lib/types";

const loadDashboard = () => api<StudentDashboard>("/academy/me/dashboard", { auth: true, cache: "no-store" });
const loadCertificates = () =>
  api<{ items?: StudentCertificate[]; certificates?: StudentCertificate[] }>("/academy/me/certificates?limit=50", {
    auth: true,
    cache: "no-store",
  });
const loadApplications = () => api<{ items: ClassApplication[] }>("/academy/me/applications", { auth: true, cache: "no-store" });
const loadSupplies = () =>
  api<Paginated<Product>>(`/commerce/products?brand_line=ACADEMY_SUPPLY&limit=200&location_id=${STUDIO_LOCATION_ID}`, { cache: "no-store" });

/** Paystack returns here (or to /bookings, then here) after a balance payment; the details live in this tab. */
function readPending(): PendingBalance | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_BALANCE_KEY);
    const p = raw ? (JSON.parse(raw) as PendingBalance) : null;
    return p && Date.now() - p.startedAt < 30 * 60_000 ? p : null;
  } catch {
    return null;
  }
}

const POLL_ATTEMPTS = 20;

export default function MyClassesPage() {
  const { user, loading, signOut } = useAuth();
  const student = useStudentStatus();
  const reduce = useReducedMotion();
  const { t } = useT();
  const m = t.student.me;
  // The poll and load callbacks outlive a render; read the current language through a ref.
  const tRef = useRef(t);
  tRef.current = t;
  const studentRef = useRef(student);
  studentRef.current = student;
  const [enrollments, setEnrollments] = useState<StudentEnrollment[] | null>(null);
  const [certificates, setCertificates] = useState<StudentCertificate[]>([]);
  const [applications, setApplications] = useState<ClassApplication[]>([]);
  const [supplies, setSupplies] = useState<{ items: Product[] | null; failed: boolean }>({ items: null, failed: false });
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingBalance | null>(null);
  const [stillWaiting, setStillWaiting] = useState(false);
  const [payError, setPayError] = useState<{ id: string; message: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pollRef = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    const [dash, certs, apps] = await Promise.all([
      loadDashboard(),
      loadCertificates().catch(() => null),
      loadApplications().catch(() => null),
    ]);
    setEnrollments(dash.enrollments ?? []);
    setCertificates(certs?.items ?? certs?.certificates ?? dash.certificates ?? []);
    if (apps) setApplications(apps.items ?? []);
    return dash.enrollments ?? [];
  }, []);

  /** Has the pending payment landed? Yes once the paid total grows (part payments too) or nothing is left. */
  const settle = useCallback((list: StudentEnrollment[], p: PendingBalance): boolean => {
    const e = list.find((x) => x.id === p.enrollmentId);
    const landed = !e || !isBalanceOpen(e) || (typeof p.paidBefore === "number" && e.amount_paid_minor > p.paidBefore);
    if (!landed) return false;
    window.sessionStorage.removeItem(PENDING_BALANCE_KEY);
    if (pollRef.current) window.clearTimeout(pollRef.current);
    setPending(null);
    setStillWaiting(false);
    if (e) {
      const tt = tRef.current;
      const paid = typeof p.paidBefore === "number" ? e.amount_paid_minor - p.paidBefore : (p.amountMinor ?? 0);
      setNotice(
        isBalanceOpen(e)
          ? tt.students.pay.received({ amount: fcfa(paid), left: fcfa(e.balance_remaining_minor) })
          : tt.students.pay.receivedAll({ title: e.program_title ?? tt.student.me.yourClass }),
      );
    }
    void studentRef.current.refresh();
    return true;
  }, []);

  /** After a balance payment starts, poll until the class shows the money (the Paystack webhook settles it). */
  const watch = useCallback(
    (p: PendingBalance) => {
      if (pollRef.current) window.clearTimeout(pollRef.current);
      setPending(p);
      setStillWaiting(false);
      let attempts = 0;
      const tick = async () => {
        try {
          if (settle(await refresh(), p)) return;
        } catch {
          /* keep trying quietly; the page still shows the last known state */
        }
        if (attempts++ < POLL_ATTEMPTS) pollRef.current = window.setTimeout(tick, 3000);
        else setStillWaiting(true); // stop polling; "Check again" stays available
      };
      pollRef.current = window.setTimeout(tick, 1500);
    },
    [refresh, settle],
  );

  const checkAgain = async () => {
    if (!pending) return;
    setStillWaiting(false);
    try {
      if (!settle(await refresh(), pending)) setStillWaiting(true);
    } catch {
      setStillWaiting(true);
    }
  };

  useEffect(() => {
    if (!user) return;
    refresh()
      .then((list) => {
        // Back from Paystack (?paid_invoice=… or ?reference=…): tidy the address, then pick up the payment.
        const url = new URL(window.location.href);
        if (["paid_invoice", "reference", "trxref"].some((k) => url.searchParams.has(k))) {
          ["paid_invoice", "reference", "trxref"].forEach((k) => url.searchParams.delete(k));
          window.history.replaceState(window.history.state, "", url);
        }
        const p = readPending();
        if (p && !settle(list, p)) watch(p);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : tRef.current.student.me.loadError));
    return () => {
      if (pollRef.current) window.clearTimeout(pollRef.current);
    };
  }, [user, refresh, watch, settle]);

  // The academy-supply catalogue, for the "What to buy" lists of confirmed classes.
  const needsSupplies = (enrollments ?? []).some((e) => CONFIRMED_STATUSES.includes(e.status) && e.supply_product_ids?.length);
  useEffect(() => {
    if (!needsSupplies) return;
    loadSupplies()
      .then((page) => setSupplies({ items: page.items, failed: false }))
      .catch(() => setSupplies({ items: null, failed: true }));
  }, [needsSupplies]);

  const payBalance = async (e: StudentEnrollment, amountMinor: number | null) => {
    setPaying(e.id);
    setPayError(null);
    setNotice(null);
    try {
      const res = await api<BalancePayment>(`/academy/enrollments/${e.id}/balance`, {
        method: "POST",
        auth: true,
        body: amountMinor ? { channel: "mobile_money", amount_minor: amountMinor } : { channel: "mobile_money" },
      });
      const p: PendingBalance = {
        enrollmentId: e.id,
        invoiceId: res.invoice_id,
        startedAt: Date.now(),
        amountMinor: res.payable_now_minor || amountMinor || e.balance_remaining_minor,
        paidBefore: e.amount_paid_minor,
      };
      window.sessionStorage.setItem(PENDING_BALANCE_KEY, JSON.stringify(p));
      const url = res.paystack?.authorization_url;
      // Same rule as checkout: a real Paystack page opens; the local test gateway (.local) has no page, so go
      // straight to "waiting for confirmation" and let the (signed) webhook settle it.
      if (url && !new URL(url).hostname.endsWith(".local")) {
        window.location.assign(url);
        return;
      }
      setPaying(null);
      watch(p);
    } catch (err) {
      setPaying(null);
      const message =
        err instanceof ApiError
          ? err.code === "ENROLLMENT_ALREADY_PAID" || err.code === "NO_BALANCE_DUE"
            ? m.nothingToPay
            : err.message
          : m.payStartError;
      setPayError({ id: e.id, message });
    }
  };

  if (loading) return <p className="mx-auto max-w-3xl px-5 pt-16 text-ash">{m.loadingAccount}</p>;

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-5 pt-14">
        <h1 className="text-display-s">{m.title}</h1>
        <p className="mt-2 text-ash">{m.signInPrompt}</p>
        <div className="mt-8">
          <AuthForm />
        </div>
      </div>
    );
  }

  const firstName = user.full_name.split(" ")[0];
  const active = (enrollments ?? []).filter((e) => !["FORFEITED", "CANCELLED"].includes(e.status));
  const ended = (enrollments ?? []).filter((e) => ["FORFEITED", "CANCELLED"].includes(e.status));
  // An approved application that already became a place shows as the class, not twice.
  const enrolledCohorts = new Set(active.map((e) => e.cohort_id));
  const openApplications = applications.filter((a) => !(a.status === "APPROVED" && enrolledCohorts.has(a.cohort_id)));

  return (
    <div className="mx-auto max-w-3xl px-5 pt-12 md:pt-16">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <LotusMark size={52} bloom={!reduce} title="" className="shrink-0" />
          <div className="min-w-0">
            <h1 className="text-display-m">{m.title}</h1>
            <p className="mt-1 text-ash">{m.hello({ name: firstName ?? "" })}</p>
          </div>
        </div>
        <button type="button" onClick={signOut} className="inline-flex min-h-11 shrink-0 items-center text-small text-ash hover:text-pearl">
          {t.students.account.signOut}
        </button>
      </div>

      {error ? (
        <div className="mt-8">
          <ErrorNote message={error} />
        </div>
      ) : null}
      {notice ? (
        <p role="status" data-pay-notice className="petal-sm mt-8 border border-rose/40 bg-rose/10 px-4 py-3 text-small">
          {notice}
        </p>
      ) : null}
      {enrollments === null && !error ? <p className="mt-10 text-ash">{m.loading}</p> : null}

      {enrollments && !enrollments.length && !openApplications.length ? (
        <div className="petal mt-10 border border-glass bg-charcoal p-8">
          <p className="font-display text-2xl">{m.emptyTitle}</p>
          <p className="mt-2 text-ash">{m.emptyText}</p>
          <ButtonLink href="/academy" className="mt-6">
            {m.seeUpcoming}
          </ButtonLink>
        </div>
      ) : null}

      {active.length ? (
        <section className="mt-10" aria-labelledby="classes-heading">
          <h2 id="classes-heading" className="sr-only">
            {m.yourClasses}
          </h2>
          <motion.ul variants={staggerParent} initial="hidden" animate="show" className="space-y-4">
            {active.map((e) => (
              <motion.li key={e.id} variants={riseChild}>
                <ClassCard
                  enrollment={e}
                  onPay={(amount) => payBalance(e, amount)}
                  paying={paying === e.id}
                  confirming={pending?.enrollmentId === e.id}
                  pendingAmountMinor={pending?.enrollmentId === e.id ? (pending.amountMinor ?? null) : null}
                  stillWaiting={stillWaiting}
                  onCheckAgain={checkAgain}
                  error={payError?.id === e.id ? payError.message : null}
                >
                  {CONFIRMED_STATUSES.includes(e.status) && e.supply_product_ids?.length ? (
                    <SupplyList productIds={e.supply_product_ids} catalog={supplies.items} failed={supplies.failed} />
                  ) : null}
                </ClassCard>
              </motion.li>
            ))}
          </motion.ul>
        </section>
      ) : null}

      {openApplications.length ? (
        <section className="mt-14" aria-labelledby="applications-heading">
          <h2 id="applications-heading" className="text-2xl">
            {t.students.applications.title}
          </h2>
          <div className="mt-4">
            <ApplicationList applications={openApplications} />
          </div>
        </section>
      ) : null}

      {enrollments?.length ? (
        <section className="mt-14" aria-labelledby="certs-heading">
          <h2 id="certs-heading" className="text-2xl">
            {m.certificates}
          </h2>
          <div className="mt-4">
            <CertificateList certificates={certificates} />
          </div>
        </section>
      ) : null}

      {ended.length ? (
        <section className="mt-14" aria-labelledby="ended-heading">
          <h2 id="ended-heading" className="text-2xl">
            {m.earlier}
          </h2>
          <ul className="mt-4 space-y-4">
            {ended.map((e) => (
              <li key={e.id}>
                <ClassCard enrollment={e} onPay={() => undefined} paying={false} confirming={false} error={null} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {enrollments?.length ? (
        <p className="mt-12 text-small text-ash">
          {m.another}{" "}
          <Link href="/academy" className="inline-flex min-h-11 items-center text-magenta hover:text-rose">
            {m.seeDates}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
