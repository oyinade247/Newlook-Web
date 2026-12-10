"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { PeriodPicker, usePeriod } from "@/components/admin/PeriodPicker";
import { paymentFor, paymentMethod, paymentStatus, paymentTone, type PaymentRow } from "@/components/admin/clients/shared";
import { Badge, Btn, DataList, EmptyState, InlineError, PageHeader, Panel, Select, Skeleton, useResource } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

type Provider = "" | "PAYSTACK" | "IN_STUDIO";
type Status = "" | "SUCCESS" | "REFUNDED" | "REFUND_PENDING";
type Payments = {
  items: PaymentRow[];
  total: number;
  totals: { received_minor: number; online_minor: number; desk_minor: number; refunded_minor: number };
  limit: number;
  offset: number;
};

const PAGE_SIZE = 50;
const PROVIDERS: Exclude<Provider, "">[] = ["PAYSTACK", "IN_STUDIO"];
const STATUSES: Exclude<Status, "">[] = ["SUCCESS", "REFUNDED", "REFUND_PENDING"];

export default function PaymentsPage() {
  return (
    <RequireAccess requires="ADMIN">
      <PaymentsList />
    </RequireAccess>
  );
}

function PaymentsList() {
  const { a, fmt } = useAdminT();
  const m = a.payments;
  const period = usePeriod("last30");
  const { range } = period;
  const [provider, setProvider] = useState<Provider>("");
  const [status, setStatus] = useState<Status>("");
  const [offset, setOffset] = useState(0);

  // A new period or filter starts again from the first page.
  useEffect(() => setOffset(0), [range.from, range.to, provider, status]);

  const list = useResource(() => {
    const qs = new URLSearchParams({ from: range.from, to: range.to, limit: String(PAGE_SIZE), offset: String(offset) });
    if (provider) qs.set("provider", provider);
    if (status) qs.set("status", status);
    return api<Payments>(`/admin/payments?${qs}`, { auth: true, cache: "no-store" });
  }, [range.from, range.to, provider, status, offset]);

  const data = list.data;
  const stale = list.loading && Boolean(data);
  const total = data?.total ?? 0;

  return (
    <>
      <PageHeader title={m.title} description={m.description} />
      <PeriodPicker period={period} />

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div role="group" aria-label={m.filters.provider} className="flex flex-wrap gap-2">
          {(["", ...PROVIDERS] as Provider[]).map((p) => (
            <button
              key={p || "any"}
              type="button"
              aria-pressed={provider === p}
              onClick={() => setProvider(p)}
              className={clsx(
                "petal-sm border px-3.5 py-2 text-small transition-colors",
                provider === p ? "border-magenta/50 bg-magenta/15 text-pearl" : "border-glass text-ash hover:border-glass-strong hover:text-pearl",
              )}
            >
              {p ? m.provider[p] : m.filters.any}
            </button>
          ))}
        </div>
        <label className="block min-w-0">
          <span className="sr-only">{m.filters.status}</span>
          <Select value={status} onChange={(e) => setStatus(e.target.value as Status)} className="w-auto min-w-44">
            <option value="">{m.filters.anyStatus}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {m.status[s]}
              </option>
            ))}
          </Select>
        </label>
      </div>

      {list.error && !data ? (
        <InlineError error={m.loadError({ error: list.error })} onRetry={list.reload} />
      ) : !data ? (
        <Skeleton rows={6} />
      ) : (
        <div className={clsx("space-y-6 transition-opacity", stale && "opacity-60")} aria-busy={stale}>
          {list.error ? <InlineError error={m.loadError({ error: list.error })} onRetry={list.reload} /> : null}
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Total label={m.totals.received} value={data.totals.received_minor} strong />
            <Total label={m.totals.online} value={data.totals.online_minor} />
            <Total label={m.totals.desk} value={data.totals.desk_minor} />
            <Total label={m.totals.refunded} value={data.totals.refunded_minor} />
          </dl>

          <Panel>
            <DataList
              rows={data.items}
              rowKey={(p) => p.id}
              empty={<EmptyState title={m.emptyTitle} body={m.emptyBody} />}
              columns={[
                { key: "when", header: m.cols.when, cell: (p) => <span className="whitespace-nowrap">{fmt.dateTimeShort(p.at_utc)}</span> },
                {
                  key: "client",
                  header: m.cols.client,
                  cell: (p) =>
                    p.customer_id ? (
                      <Link href={`/admin/clients/${p.customer_id}`} className="text-pearl underline-offset-4 hover:text-rose hover:underline">
                        {p.customer_name || m.noClient}
                      </Link>
                    ) : (
                      <span className="text-ash">{p.customer_name || m.noClient}</span>
                    ),
                },
                { key: "for", header: m.cols.for, cell: (p) => paymentFor(p.for, m) },
                { key: "method", header: m.cols.method, cell: (p) => <span className="text-ash">{paymentMethod(p, m)}</span> },
                { key: "amount", header: m.cols.amount, cell: (p) => <span className="font-medium tabular-nums">{fcfa(p.amount_minor)}</span>, className: "md:text-right" },
                { key: "status", header: m.cols.status, cell: (p) => <Badge tone={paymentTone(p.status)}>{paymentStatus(p.status, m)}</Badge> },
                {
                  key: "ref",
                  header: m.cols.reference,
                  cell: (p) => <span className="block max-w-[14rem] truncate text-micro text-ash" title={p.reference ?? undefined}>{p.reference ?? "–"}</span>,
                  mobileHidden: true,
                },
              ]}
            />
            {total > PAGE_SIZE ? (
              <nav aria-label={m.pagination} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-glass pt-4">
                <p className="text-small text-ash tabular-nums">{m.range({ from: offset + 1, to: Math.min(offset + data.items.length, total), total })}</p>
                <div className="flex gap-2">
                  <Btn onClick={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))} disabled={offset === 0 || list.loading}>
                    {m.prev}
                  </Btn>
                  <Btn onClick={() => setOffset((o) => o + PAGE_SIZE)} disabled={offset + PAGE_SIZE >= total || list.loading}>
                    {m.next}
                  </Btn>
                </div>
              </nav>
            ) : null}
          </Panel>
        </div>
      )}
    </>
  );
}

function Total({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={clsx("petal-sm min-w-0 border bg-charcoal p-4", strong ? "border-magenta/40" : "border-glass")}>
      <dt className="text-small text-ash">{label}</dt>
      <dd className={clsx("mt-1 break-words font-semibold tabular-nums text-pearl", strong ? "text-2xl" : "text-xl")}>{fcfa(value)}</dd>
    </div>
  );
}
