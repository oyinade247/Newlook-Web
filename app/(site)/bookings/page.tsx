"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthForm } from "@/components/AuthForm";
import { useAuth, useStudentStatus } from "@/components/providers";
import { PENDING_BALANCE_KEY, type PendingBalance } from "@/components/student/types";
import { ButtonLink, ErrorNote, StatusDot } from "@/components/ui";
import { ReschedulePanel } from "@/components/booking/ReschedulePanel";
import { ApiError, api, getBranding, getServices, getWallet, myAppointments } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa } from "@/lib/format";
import { isStaff } from "@/lib/permissions";
import { useT } from "@/lib/i18n/client";
import type { Appointment } from "@/lib/types";

/** The studio's online change cutoff, learnt from the API's RESCHEDULE_TOO_LATE answer (there's no public setting to read). */
const CUTOFF_KEY = "newlook.rescheduleCutoffH";
const CUTOFF_TTL_MS = 12 * 3_600_000; // the studio can change it, so only trust it for a while
const readCutoff = (): number | null => {
  try {
    const v = JSON.parse(window.localStorage.getItem(CUTOFF_KEY) ?? "null") as { h: number; at: number } | null;
    return v && Number.isFinite(v.h) && Date.now() - v.at < CUTOFF_TTL_MS ? v.h : null;
  } catch {
    return null;
  }
};

const STATUS_TONE: Record<string, "open" | "low" | "closed"> = {
  PENDING_PAYMENT: "low",
  CONFIRMED: "open",
  CHECKED_IN: "open",
  IN_PROGRESS: "open",
  COMPLETED: "closed",
  CANCELLED: "closed",
  EXPIRED: "closed",
  NO_SHOW: "closed",
};

export default function BookingsPage() {
  const { user, loading, signOut } = useAuth();
  const { t, fmt } = useT();
  const m = t.account.bookings;
  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  // Bookings the API said are too close to move online: id -> the cutoff hours it named (null if it didn't).
  const [tooLate, setTooLate] = useState<Record<string, number | null>>({});
  const [cutoffH, setCutoffH] = useState<number | null>(null);
  const [credit, setCredit] = useState<number>(0);
  const { isStudent } = useStudentStatus();
  const router = useRouter();

  // Paystack sends a paid invoice back here (?paid_invoice=…). An academy balance payment belongs to My
  // classes, which waits for the confirmation and shows the new balance, so hand it over.
  useEffect(() => {
    const invoice = new URLSearchParams(window.location.search).get("paid_invoice");
    if (!invoice) return;
    let pending: PendingBalance | null = null;
    try {
      pending = JSON.parse(window.sessionStorage.getItem(PENDING_BALANCE_KEY) ?? "null") as PendingBalance | null;
    } catch {
      pending = null;
    }
    if (pending?.invoiceId === invoice || isStudent) router.replace(`/academy/me?paid_invoice=${encodeURIComponent(invoice)}`);
  }, [isStudent, router]);

  useEffect(() => {
    getBranding()
      .then((b) => setWhatsapp(b.whatsapp_e164 ? b.whatsapp_e164.replace(/\D/g, "") : null))
      .catch(() => setWhatsapp(null));
  }, []);

  // The studio's rules (public): the reschedule cutoff up front, and each booking's refund terms on cancel.
  const [policy, setPolicy] = useState<{
    cancellation_refund_mode: "NONE" | "STORE_CREDIT" | "ORIGINAL_PAYMENT";
    cancellation_refund_cutoff_hours: number;
    cancellation_refund_percent: number;
    reschedule_cutoff_hours: number;
  } | null>(null);
  useEffect(() => {
    setCutoffH(readCutoff());
    api<NonNullable<typeof policy>>(`/scheduling/booking-policy/${STUDIO_LOCATION_ID}`)
      .then((p) => {
        setPolicy(p);
        setCutoffH(p.reschedule_cutoff_hours);
      })
      .catch(() => undefined);
  }, []);
  const refundLine = (start: string): string | null => {
    if (!policy) return null;
    if (policy.cancellation_refund_mode === "NONE" || policy.cancellation_refund_percent === 0) return m.refundNone;
    const hoursBefore = (new Date(start).getTime() - Date.now()) / 3_600_000;
    if (hoursBefore < policy.cancellation_refund_cutoff_hours) return m.refundLate({ hours: policy.cancellation_refund_cutoff_hours });
    return m.refundYes({ percent: policy.cancellation_refund_percent, method: policy.cancellation_refund_mode === "STORE_CREDIT" ? "credit" : "original" });
  };

  const loadWallet = () =>
    getWallet()
      .then((w) => setCredit(w.balance_minor ?? 0))
      .catch(() => undefined);

  useEffect(() => {
    if (user) void loadWallet();
  }, [user]);

  const cancel = async (a: Appointment) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await api<Appointment>(`/scheduling/appointments/${a.id}/cancel`, {
        method: "POST",
        auth: true,
        body: { reason: "CLIENT_CANCELLED" },
      });
      setAppointments((list) => (list ?? []).map((x) => (x.id === a.id ? { ...x, ...updated, status: updated.status ?? "CANCELLED" } : x)));
      setNotice(m.cancelled);
      setConfirming(null);
      // A refund to store credit lands with the cancellation; look again shortly in case it's queued.
      void loadWallet();
      window.setTimeout(() => void loadWallet(), 2500);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : m.loadError);
    } finally {
      setBusy(false);
    }
  };

  // "My bookings" is the client's own list. The studio team's bookings are their clients' and live in the
  // dashboard (the API returns every studio booking to staff, which here would look like their own).
  const staffUser = isStaff(user);
  useEffect(() => {
    if (staffUser) router.replace("/admin/today");
  }, [staffUser, router]);

  useEffect(() => {
    if (!user || isStaff(user)) return;
    Promise.all([myAppointments(), getServices()])
      .then(([appts, services]) => {
        // A checkout started but never paid isn't a booking: don't list its expired hold.
        setAppointments(appts.items.filter((a) => !["EXPIRED", "PENDING_PAYMENT"].includes(String(a.status))));
        setNames(Object.fromEntries(services.items.map((s) => [s.id, s.name])));
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : m.loadError));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload on user only, not on language change
  }, [user]);

  if (loading || staffUser) return <p className="mx-auto max-w-3xl px-5 pt-16 text-ash">{m.loadingAccount}</p>;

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

  const now = Date.now();
  const upcoming = (appointments ?? []).filter((a) => new Date(a.service_start_utc).getTime() >= now);
  const past = (appointments ?? []).filter((a) => new Date(a.service_start_utc).getTime() < now);

  return (
    <div className="mx-auto max-w-3xl px-5 pt-12 md:pt-16">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-display-m">{m.hello({ name: user.full_name.split(" ")[0] ?? "" })}</h1>
          <p className="mt-2 text-ash">{m.subtitle}</p>
        </div>
        <button type="button" onClick={signOut} className="inline-flex min-h-11 items-center text-small text-ash hover:text-pearl">
          {m.signOut}
        </button>
      </div>

      {error ? (
        <div className="mt-8">
          <ErrorNote message={error} />
        </div>
      ) : null}
      {notice ? (
        <p role="status" className="petal-sm mt-8 border border-glass bg-charcoal px-4 py-3 text-small">
          {notice}
        </p>
      ) : null}
      {credit > 0 ? (
        <div data-store-credit className="petal-sm mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-rose/25 bg-magenta/8 px-4 py-3 text-small">
          <p className="min-w-0 text-pearl/90">{m.credit({ amount: fcfa(credit) })}</p>
          <Link href="/services" className="inline-flex min-h-11 shrink-0 items-center text-magenta hover:text-rose">
            {m.useCredit}
          </Link>
        </div>
      ) : null}
      {appointments === null && !error ? <p className="mt-10 text-ash">{m.loading}</p> : null}

      {appointments && !appointments.length ? (
        <div className="petal mt-10 border border-glass bg-charcoal p-8">
          <p className="font-display text-2xl">{m.emptyTitle}</p>
          <p className="mt-2 text-ash">{m.emptyText}</p>
          {isStudent ? (
            <ButtonLink href="/academy/me" className="mt-6">
              {t.students.nav.myClasses}
            </ButtonLink>
          ) : (
            <ButtonLink href="/services" className="mt-6">
              {m.bookCta}
            </ButtonLink>
          )}
        </div>
      ) : null}

      {[
        [m.upcoming, upcoming],
        [m.past, past],
      ].map(([title, list]) =>
        (list as Appointment[]).length ? (
          <section key={title as string} className="mt-12">
            <h2 className="text-2xl">{title as string}</h2>
            <ul className="mt-4 divide-y divide-glass border-y border-glass">
              {(list as Appointment[]).map((a) => {
                const status = { text: m.status[a.status] ?? a.status, tone: STATUS_TONE[a.status] ?? ("closed" as const) };
                const needsConsent =
                  a.requires_compliance && !a.compliance_cleared && ["CONFIRMED", "PENDING_PAYMENT"].includes(a.status);
                return (
                  <li key={a.id} data-booking={a.booking_reference} className="py-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-display text-xl">{names[a.service_id] ?? m.treatmentFallback}</p>
                        <p className="mt-1 text-small text-ash">{fmt.longDate(a.service_start_utc)}</p>
                        <div className="mt-2">
                          <StatusDot tone={status.tone}>{status.text}</StatusDot>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-small tabular-nums">{fcfa(a.total_price_minor)}</p>
                        <p className="mt-1 text-micro text-ash">{m.ref({ ref: a.booking_reference })}</p>
                      </div>
                    </div>
                    {["CONFIRMED", "PENDING_PAYMENT"].includes(a.status) && new Date(a.service_start_utc).getTime() > now ? (
                      confirming === a.id ? (
                        <div className="petal-sm mt-4 border border-glass bg-charcoal-2/60 p-4 text-small">
                          <p className="font-medium">{m.cancelConfirmTitle}</p>
                          <p className="mt-1 text-ash">{m.cancelConfirmBody}</p>
                          {refundLine(a.service_start_utc) ? (
                            <p className="mt-2 font-medium text-pearl">{refundLine(a.service_start_utc)}</p>
                          ) : null}
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" onClick={() => setConfirming(null)} disabled={busy} className="petal-sm inline-flex min-h-11 items-center border border-glass px-4 hover:border-glass-strong">
                              {m.cancelKeep}
                            </button>
                            <button type="button" data-cancel-yes onClick={() => cancel(a)} disabled={busy} className="petal-sm inline-flex min-h-11 items-center border border-magenta/60 px-4 text-magenta hover:bg-magenta/10">
                              {busy ? m.cancelling : m.cancelYes}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {moving === a.id ? null : (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                data-change-time
                                onClick={() => {
                                  setNotice(null);
                                  setError(null);
                                  setConfirming(null);
                                  setMoving(a.id);
                                }}
                                className="petal-sm inline-flex min-h-11 items-center border border-glass px-4 text-small hover:border-glass-strong"
                              >
                                {m.changeTime}
                              </button>
                              <button type="button" data-cancel onClick={() => { setNotice(null); setMoving(null); setConfirming(a.id); }} className="petal-sm inline-flex min-h-11 items-center px-4 text-small text-ash hover:text-pearl">
                                {m.cancel}
                              </button>
                            </div>
                          )}
                          {moving === a.id ? (
                            <ReschedulePanel
                              appointment={a}
                              ownBookings={(appointments ?? []).filter(
                                (x) => x.id !== a.id && ["CONFIRMED", "PENDING_PAYMENT", "CHECKED_IN", "IN_PROGRESS"].includes(x.status),
                              )}
                              serviceName={names[a.service_id] ?? m.treatmentFallback}
                              whatsappHref={
                                whatsapp
                                  ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(m.changeTimeMessage({ ref: a.booking_reference, when: fmt.longDate(a.service_start_utc) }))}`
                                  : null
                              }
                              tooLateHours={
                                a.id in tooLate
                                  ? tooLate[a.id]
                                  : cutoffH !== null && cutoffH > 0 && new Date(a.service_start_utc).getTime() - now < cutoffH * 3_600_000
                                    ? cutoffH
                                    : undefined
                              }
                              onTooLate={(h) => {
                                setTooLate((x) => ({ ...x, [a.id]: h }));
                                if (h !== null) {
                                  setCutoffH(h);
                                  try {
                                    window.localStorage.setItem(CUTOFF_KEY, JSON.stringify({ h, at: Date.now() }));
                                  } catch {
                                    /* private mode: fine, the API still answers */
                                  }
                                }
                              }}
                              onMoved={(updated) => {
                                setAppointments((list) =>
                                  (list ?? [])
                                    .map((x) => (x.id === a.id ? updated : x))
                                    .sort((p, q) => Date.parse(q.service_start_utc) - Date.parse(p.service_start_utc)),
                                );
                                setMoving(null);
                                setNotice(m.reschedule.moved({ when: fmt.longDate(updated.service_start_utc) }));
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              onClose={() => setMoving(null)}
                            />
                          ) : null}
                        </>
                      )
                    ) : null}
                    {needsConsent ? (
                      <Link
                        href={`/bookings/${a.id}/waiver`}
                        className="petal-sm mt-4 flex items-center justify-between gap-3 border border-magenta/50 bg-magenta/10 px-4 py-3 text-small transition-colors hover:bg-magenta/20"
                      >
                        <span>{m.consentPrompt}</span>
                        <span className="shrink-0 text-magenta">{m.signNow}</span>
                      </Link>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}
