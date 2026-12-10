"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { CustomerStep } from "@/components/admin/frontdesk/CustomerStep";
import { DoneStep } from "@/components/admin/frontdesk/DoneStep";
import { PaymentStep } from "@/components/admin/frontdesk/PaymentStep";
import { BookingSummary, Stepper } from "@/components/admin/frontdesk/Summary";
import { TimeStep } from "@/components/admin/frontdesk/TimeStep";
import { TreatmentStep } from "@/components/admin/frontdesk/TreatmentStep";
import {
  treatmentDuration,
  treatmentPrice,
  type FdAddon,
  type FdAvailability,
  type FdCheckout,
  type FdCustomer,
  type FdPackage,
  type FdService,
  type FdSlot,
  type FdStaff,
  type PaymentMode,
  type Treatment,
} from "@/components/admin/frontdesk/types";
import { InlineError, PageHeader, Skeleton, useResource } from "@/components/admin/kit";
import { useAuth } from "@/components/providers";
import { useAdminT } from "@/lib/i18n/admin/client";
import { api } from "@/lib/api";
import { STUDIO_TZ } from "@/lib/format";
import { can } from "@/lib/permissions";

type List<T> = { items: T[] };

const studioToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(new Date());

export default function BookForCustomerPage() {
  return (
    <RequireAccess requires="CAN_CREATE_CUSTOMER_BOOKING">
      <FrontDeskBooking />
    </RequireAccess>
  );
}

function FrontDeskBooking() {
  const { user } = useAuth();
  const { a } = useAdminT();
  const canOverrideInfill = can(user, "CAN_OVERRIDE_INFILL_WINDOW");

  const catalog = useResource(async () => {
    const [services, packages, addons, staff] = await Promise.all([
      api<List<FdService>>("/scheduling/services?limit=200", { auth: true, cache: "no-store" }),
      api<List<FdPackage>>("/scheduling/packages?limit=200", { auth: true, cache: "no-store" }).catch(() => ({ items: [] })),
      api<List<FdAddon>>("/scheduling/addons?limit=200", { auth: true, cache: "no-store" }).catch(() => ({ items: [] })),
      api<List<FdStaff>>("/staff/directory?limit=200&bookable_only=true", { auth: true, cache: "no-store" }).catch(() => ({ items: [] })),
    ]);
    return { services: services.items, packages: packages.items, addons: addons.items, staff: staff.items };
  }, []);

  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(0);
  const [customer, setCustomer] = useState<FdCustomer | null>(null);
  const [treatment, setTreatment] = useState<Treatment | null>(null);
  const [addons, setAddons] = useState<FdAddon[]>([]);
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState(studioToday);
  const [slot, setSlot] = useState<FdSlot | null>(null);
  const [quote, setQuote] = useState<FdAvailability | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [booked, setBooked] = useState<{ session: FdCheckout; mode: PaymentMode } | null>(null);

  // Opened from a client's profile ("Book for this client"): start with that client chosen.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("client");
    if (!id) return;
    let live = true;
    api<FdCustomer>(`/admin/clients/${id}`, { auth: true, cache: "no-store" })
      .then((c) => {
        if (!live) return;
        setCustomer({ id: c.id, full_name: c.full_name, email: c.email, phone_e164: c.phone_e164, date_of_birth: c.date_of_birth });
        setStep(1);
        setMaxReached((m) => Math.max(m, 1));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const go = useCallback((i: number) => {
    setStep(i);
    setMaxReached((m) => Math.max(m, i));
    window.scrollTo({ top: 0 });
  }, []);

  const staffName = useMemo(() => new Map((catalog.data?.staff ?? []).map((s) => [s.id, s.full_name])), [catalog.data]);
  const specialist = useCallback(
    (id: string | null) => (id
        ? staffName.get(id) ?? a.frontdesk.page.teamMember
        : staffId
          ? staffName.get(staffId) ?? a.frontdesk.page.teamMember
          : a.frontdesk.page.anyoneAvailable),
    [staffName, staffId, a],
  );

  const addonsTotal = addons.reduce((sum, x) => sum + x.price_minor, 0);
  const totalMinor = treatment ? quote?.quote_summary?.total_price_minor ?? treatmentPrice(treatment) + addonsTotal : null;
  const durationMins = treatment
    ? quote?.quote_summary?.client_duration_mins ?? treatmentDuration(treatment) + addons.reduce((s, x) => s + x.additional_duration_mins, 0)
    : null;

  const reset = () => {
    setCustomer(null);
    setTreatment(null);
    setAddons([]);
    setStaffId("");
    setDate(studioToday());
    setSlot(null);
    setQuote(null);
    setOverrideReason("");
    setBooked(null);
    setStep(0);
    setMaxReached(0);
  };

  const changeTreatment = (t: Treatment) => {
    setTreatment(t);
    setSlot(null);
    setQuote(null);
    setStaffId("");
    setMaxReached(1);
  };

  return (
    <>
      <PageHeader
        title={a.frontdesk.page.title}
        description={a.frontdesk.page.description}
      />
      <Stepper step={step} maxReached={maxReached} locked={Boolean(booked)} onGo={go} />

      {catalog.error ? (
        <InlineError error={a.frontdesk.page.loadError({ error: catalog.error })} onRetry={catalog.reload} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div className="min-w-0">
            {step === 0 ? (
              <CustomerStep
                selected={customer}
                onSelect={(c) => {
                  if (c.id !== customer?.id) {
                    setSlot(null);
                    setOverrideReason("");
                  }
                  setCustomer(c);
                  go(1);
                }}
              />
            ) : step === 1 ? (
              catalog.loading && !catalog.data ? (
                <Skeleton rows={6} />
              ) : (
                <TreatmentStep
                  services={catalog.data?.services ?? []}
                  packages={catalog.data?.packages ?? []}
                  addons={catalog.data?.addons ?? []}
                  treatment={treatment}
                  chosenAddons={addons}
                  onTreatment={changeTreatment}
                  onAddons={(list) => {
                    setAddons(list);
                    setSlot(null);
                  }}
                  onBack={() => go(0)}
                  onNext={() => go(2)}
                />
              )
            ) : step === 2 && customer && treatment ? (
              <TimeStep
                customer={customer}
                treatment={treatment}
                addons={addons}
                staff={catalog.data?.staff ?? []}
                staffId={staffId}
                date={date}
                slot={slot}
                canOverrideInfill={canOverrideInfill}
                overrideReason={overrideReason}
                onStaff={setStaffId}
                onDate={(d) => {
                  setDate(d);
                  setSlot(null);
                }}
                onSlot={setSlot}
                onOverrideReason={setOverrideReason}
                onQuote={setQuote}
                onBack={() => go(1)}
                onNext={() => go(3)}
              />
            ) : step === 3 && customer && treatment && slot ? (
              <PaymentStep
                customer={customer}
                treatment={treatment}
                addons={addons}
                staffId={staffId}
                slot={slot}
                totalMinor={totalMinor ?? 0}
                canOverrideInfill={canOverrideInfill}
                overrideReason={overrideReason}
                onOverrideReason={setOverrideReason}
                onBack={() => go(2)}
                onPickTime={() => {
                  setSlot(null);
                  go(2);
                }}
                onBooked={(session, mode) => {
                  setBooked({ session, mode });
                  go(4);
                }}
              />
            ) : step === 4 && booked && customer && treatment && slot ? (
              <DoneStep
                customer={customer}
                treatment={treatment}
                slot={slot}
                specialist={specialist}
                session={booked.session}
                mode={booked.mode}
                onBookAnother={reset}
              />
            ) : (
              <InlineError error={a.frontdesk.page.missing} onRetry={reset} />
            )}
          </div>

          {step < 4 ? (
            <div className={step === 0 && !customer ? "hidden lg:sticky lg:top-6 lg:block" : "lg:sticky lg:top-6"}>
              <BookingSummary
                customer={customer}
                treatment={treatment}
                addons={addons}
                slot={slot}
                specialist={slot ? (staffId ? staffName.get(staffId) ?? null : null) : null}
                totalMinor={totalMinor}
                durationMins={durationMins}
              />
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
