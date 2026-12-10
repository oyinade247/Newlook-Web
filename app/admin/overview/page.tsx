"use client";

import clsx from "clsx";
import { motion } from "framer-motion";
import Link from "next/link";
import { type ReactNode } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { EmptyState, InlineError, PageHeader, Panel, useResource } from "@/components/admin/kit";
import { PeriodPicker, usePeriod } from "@/components/admin/PeriodPicker";
import { DailyChart, type DailyPoint } from "@/components/admin/overview/DailyChart";
import { api } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import { riseChild, staggerParent } from "@/lib/motion";

type Overview = {
  from: string;
  to: string;
  currency: string;
  money: {
    received_minor: number;
    by_source_minor: { bookings: number; shop: number; academy: number };
    refunded_to_payment_minor: number;
    store_credit_given_minor: number;
    store_credit_outstanding_minor: number;
  };
  bookings: {
    new: number;
    in_period: number;
    completed: number;
    cancelled: number;
    no_shows: number;
    upcoming_7_days: number;
    booked_value_minor: number;
    top_treatments: { name: string; count: number; value_minor: number }[];
  };
  shop: { orders: number; order_value_minor: number; to_hand_over: number; top_products: { name: string; units: number; value_minor: number }[] };
  academy: { new_enrolments: number; active_students: number; balances_owed_minor: number; pending_applications: number };
  clients: { new: number };
  daily: DailyPoint[];
};

/** Money sources, in fixed order. Colours validated as a categorical set on the charcoal surface. */
const SOURCES = [
  { key: "bookings", color: "#FF1E8A" },
  { key: "shop", color: "#3B8FD9" },
  { key: "academy", color: "#B87A12" },
] as const;

export default function OverviewPage() {
  return (
    <RequireAccess requires="ADMIN">
      <Dashboard />
    </RequireAccess>
  );
}

function Dashboard() {
  const { a } = useAdminT();
  const copy = a.overview;
  const period = usePeriod("last30");
  const { range } = period;

  const report = useResource(
    () => api<Overview>(`/admin/reports/overview?from=${range.from}&to=${range.to}`, { auth: true, cache: "no-store" }),
    [range.from, range.to],
  );

  const data = report.data;
  const stale = report.loading && Boolean(data);

  return (
    <>
      <PageHeader title={copy.title} description={copy.description} />

      {/* period picker: one row above everything it filters */}
      <PeriodPicker period={period} />

      {report.error && !data ? (
        <InlineError error={`${copy.loadError} ${report.error}`} onRetry={report.reload} />
      ) : !data ? (
        <DashboardSkeleton />
      ) : (
        <div className={clsx("space-y-6 transition-opacity", stale && "opacity-60")} aria-busy={stale}>
          {report.error ? <InlineError error={`${copy.loadError} ${report.error}`} onRetry={report.reload} /> : null}
          <Kpis data={data} />
          <Panel title={copy.chart.title}>
            {data.money.received_minor === 0 && data.daily.every((d) => d.bookings === 0) ? (
              <EmptyState title={copy.chart.emptyTitle} body={copy.chart.emptyBody} />
            ) : (
              <DailyChart daily={data.daily} />
            )}
          </Panel>
          <div className="grid gap-6 lg:grid-cols-2">
            <TopList
              title={copy.lists.treatments}
              empty={copy.lists.treatmentsEmpty}
              rows={data.bookings.top_treatments.map((r) => ({ name: r.name, amount: r.count, detail: copy.lists.booked({ n: r.count }), value: r.value_minor }))}
            />
            <TopList
              title={copy.lists.products}
              empty={copy.lists.productsEmpty}
              rows={data.shop.top_products.map((r) => ({ name: r.name, amount: r.units, detail: copy.lists.units({ n: r.units }), value: r.value_minor }))}
            />
          </div>
          <Panel title={copy.refunds.title}>
            <dl className="grid gap-4 sm:grid-cols-3">
              <Stat label={copy.refunds.toPayment} value={fcfa(data.money.refunded_to_payment_minor)} />
              <Stat label={copy.refunds.creditGiven} value={fcfa(data.money.store_credit_given_minor)} />
              <Stat label={copy.refunds.creditOutstanding} value={fcfa(data.money.store_credit_outstanding_minor)} hint={copy.refunds.outstandingHint} />
            </dl>
          </Panel>
        </div>
      )}
    </>
  );
}

/* --------------------------------------------------------------------------- KPI row */

function Tile({ label, href, children, className }: { label: string; href?: string; children: ReactNode; className?: string }) {
  const { a } = useAdminT();
  return (
    <motion.section variants={riseChild} className={clsx("petal relative min-w-0 border border-glass bg-charcoal p-5 transition-colors", href && "hover:border-glass-strong", className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-small text-ash">{label}</h2>
        {href ? (
          <Link href={href} className="text-micro text-ash after:absolute after:inset-0 after:content-[''] hover:text-pearl" aria-label={`${a.overview.kpi.open}: ${label}`}>
            →
          </Link>
        ) : null}
      </div>
      {children}
    </motion.section>
  );
}

const Big = ({ children }: { children: ReactNode }) => <p className="mt-2 break-words text-3xl font-semibold leading-tight text-pearl">{children}</p>;

/** Inner link that sits above the tile's stretched link. */
const SubLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="relative z-10 text-magenta underline-offset-4 hover:text-rose hover:underline">
    {children}
  </Link>
);

function Kpis({ data }: { data: Overview }) {
  const { a, fmt } = useAdminT();
  const k = a.overview.kpi;
  const total = data.money.received_minor;
  const parts = SOURCES.map((s) => ({ ...s, label: k.sources[s.key], value: data.money.by_source_minor[s.key] }));
  const share = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
  const b = data.bookings;

  return (
    <motion.div variants={staggerParent} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <Tile label={k.received} href="/admin/payments" className="sm:col-span-2 xl:col-span-1">
        <p className="mt-2 break-words text-4xl font-semibold leading-tight text-pearl">{fcfa(total)}</p>
        <p className="mt-2 text-micro text-ash">{k.receivedHint}</p>
        {total > 0 ? (
          <div
            role="img"
            aria-label={`${k.splitLabel}: ${parts.map((p) => `${p.label} ${fcfa(p.value)} (${share(p.value)}%)`).join(", ")}`}
            className="mt-5 flex h-2 gap-[2px] overflow-hidden rounded-full"
          >
            {parts.map((p) =>
              p.value > 0 ? <span key={p.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flexGrow: p.value, flexBasis: 0, minWidth: 4, background: p.color }} title={`${p.label}: ${fcfa(p.value)}`} /> : null,
            )}
          </div>
        ) : null}
        <ul className="mt-4 space-y-2 text-small">
          {parts.map((p) => (
            <li key={p.key} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2 text-ash">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden />
                {p.label}
              </span>
              <span className="tabular-nums text-pearl">
                {fcfa(p.value)}
                {total > 0 ? <span className="ml-2 text-micro text-ash">{share(p.value)}%</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </Tile>

      <Tile label={k.bookings} href="/admin/today">
        <Big>{fmt.num(b.in_period)}</Big>
        <p className="mt-2 text-small text-ash">
          {fmt.num(b.completed)} {k.completed} · {fmt.num(b.cancelled)} {k.cancelled} · {fmt.num(b.no_shows)} {k.noShows}
        </p>
        <p className="mt-1 text-micro text-ash">{k.newBookings({ n: b.new })}</p>
      </Tile>

      <Tile label={k.upcoming} href="/admin/today">
        <Big>{fmt.num(b.upcoming_7_days)}</Big>
        <p className="mt-2 text-small text-ash">{k.upcomingHint}</p>
      </Tile>

      <Tile label={k.clients} href="/admin/clients">
        <Big>{fmt.num(data.clients.new)}</Big>
        <p className="mt-2 text-small text-ash">{k.clientsHint}</p>
      </Tile>

      <Tile label={k.shop} href="/admin/orders">
        <Big>{fmt.num(data.shop.orders)}</Big>
        <p className="mt-2 text-small text-ash">{k.shopValue({ amount: fcfa(data.shop.order_value_minor) })}</p>
        <p className="mt-1 text-small">
          {data.shop.to_hand_over > 0 ? <SubLink href="/admin/orders">{k.toHandOver({ n: data.shop.to_hand_over })}</SubLink> : <span className="text-ash">{k.nothingToHandOver}</span>}
        </p>
      </Tile>

      <Tile label={k.academy} href="/admin/academy" className="sm:col-span-2 xl:col-span-1">
        <Big>
          {fmt.num(data.academy.active_students)} <span className="text-base font-normal text-ash">{k.activeStudents}</span>
        </Big>
        <p className="mt-2 text-small text-ash">{k.owed({ amount: fcfa(data.academy.balances_owed_minor) })}</p>
        <p className="mt-1 text-micro text-ash">{k.newEnrolments({ n: data.academy.new_enrolments })}</p>
        <p className="mt-1 text-small">
          {data.academy.pending_applications > 0 ? (
            <SubLink href="/admin/academy?tab=applications">{k.pendingApplications({ n: data.academy.pending_applications })}</SubLink>
          ) : (
            <span className="text-ash">{k.noApplications}</span>
          )}
        </p>
      </Tile>
    </motion.div>
  );
}

/* --------------------------------------------------------------------------- lists, stats, skeleton */

function TopList({ title, empty, rows }: { title: string; empty: string; rows: { name: string; amount: number; detail: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <Panel title={title}>
      {rows.length ? (
        <ol className="space-y-4">
          {rows.map((r) => (
            <li key={r.name} className="min-w-0">
              <div className="flex items-baseline justify-between gap-3 text-small">
                <span className="min-w-0 break-words text-pearl">{r.name}</span>
                <span className="shrink-0 tabular-nums text-pearl">{fcfa(r.value)}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <div className="h-1.5 flex-1 rounded-full bg-charcoal-2" aria-hidden>
                  <div className="h-full rounded-full bg-magenta" style={{ width: `${(r.amount / max) * 100}%` }} />
                </div>
                <span className="shrink-0 text-micro text-ash">{r.detail}</span>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-6 text-center text-small text-ash">{empty}</p>
      )}
    </Panel>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="petal-sm min-w-0 border border-glass bg-charcoal-2/50 p-4">
      <dt className="text-small text-ash">{label}</dt>
      <dd className="mt-1 break-words text-xl font-semibold text-pearl">{value}</dd>
      {hint ? <dd className="mt-1 text-micro text-ash">{hint}</dd> : null}
    </div>
  );
}

function DashboardSkeleton() {
  const { t } = useAdminT();
  return (
    <div className="space-y-6" aria-busy="true" aria-label={t.common.loading}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={clsx("petal h-36 animate-pulse bg-charcoal", (i === 0 || i === 5) && "sm:col-span-2 xl:col-span-1")} />
        ))}
      </div>
      <div className="petal h-72 animate-pulse bg-charcoal" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="petal h-48 animate-pulse bg-charcoal" />
        <div className="petal h-48 animate-pulse bg-charcoal" />
      </div>
    </div>
  );
}
