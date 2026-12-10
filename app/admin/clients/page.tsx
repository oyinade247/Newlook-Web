"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { type ClientRow, type Page } from "@/components/admin/clients/shared";
import { Badge, Btn, DataList, EmptyState, InlineError, Input, PageHeader, Panel, Skeleton, useResource } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

const PAGE_SIZE = 50;

const query = (q: string, limit: number, offset = 0) => `/admin/clients?limit=${limit}&offset=${offset}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

export default function ClientsPage() {
  return (
    <RequireAccess requires="CAN_CREATE_CUSTOMER_BOOKING">
      <Clients />
    </RequireAccess>
  );
}

function Clients() {
  const { a, t, fmt } = useAdminT();
  const m = a.clients;
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [extra, setExtra] = useState<ClientRow[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);

  // Search as the desk types, without a request per keystroke.
  useEffect(() => {
    const id = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);

  const list = useResource(() => {
    setExtra([]);
    return api<Page<ClientRow>>(query(q, PAGE_SIZE), { auth: true, cache: "no-store" });
  }, [q]);

  const rows = [...(list.data?.items ?? []), ...extra];
  const total = list.data?.total ?? 0;

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = await api<Page<ClientRow>>(query(q, PAGE_SIZE, rows.length), { auth: true, cache: "no-store" });
      setExtra((x) => [...x, ...next.items]);
    } finally {
      setLoadingMore(false);
    }
  };

  const open = (c: ClientRow) => router.push(`/admin/clients/${c.id}`);

  return (
    <>
      <PageHeader title={m.title} description={m.description} />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="block w-full sm:max-w-sm">
          <span className="sr-only">{m.searchLabel}</span>
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={m.searchPlaceholder} autoComplete="off" />
        </label>
        {list.data ? (
          <p className="text-small text-ash" aria-live="polite">
            {m.count({ n: total })}
          </p>
        ) : null}
      </div>
      <Panel>
        {list.loading && !list.data ? (
          <Skeleton rows={6} />
        ) : list.error && !list.data ? (
          <InlineError error={m.loadError({ error: list.error })} onRetry={list.reload} />
        ) : (
          <div className={list.loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={list.loading}>
            {list.error ? <InlineError error={m.loadError({ error: list.error })} onRetry={list.reload} /> : null}
            <DataList
              rows={rows}
              rowKey={(c) => c.id}
              onRowClick={open}
              empty={q ? <EmptyState title={m.noMatchTitle} body={m.noMatchBody({ q })} /> : <EmptyState title={m.emptyTitle} body={m.emptyBody} />}
              columns={[
                {
                  key: "client",
                  header: m.cols.client,
                  cell: (c) => (
                    <span className="block min-w-0">
                      <span className="block font-medium text-pearl">{c.full_name}</span>
                      <span className="block break-all text-micro text-ash">{[c.phone_e164, c.email].filter(Boolean).join(" · ")}</span>
                    </span>
                  ),
                },
                { key: "bookings", header: m.cols.bookings, cell: (c) => <span className="tabular-nums">{fmt.num(c.bookings)}</span> },
                {
                  key: "last",
                  header: m.cols.lastVisit,
                  cell: (c) => (c.last_visit_utc ? fmt.dateShort(c.last_visit_utc) : <span className="text-ash">{m.never}</span>),
                  mobileHidden: true,
                },
                {
                  key: "next",
                  header: m.cols.nextVisit,
                  cell: (c) => (c.next_visit_utc ? fmt.dateTimeShort(c.next_visit_utc) : <span className="text-ash">{m.none}</span>),
                },
                { key: "spent", header: m.cols.spent, cell: (c) => <span className="tabular-nums">{fcfa(c.spent_minor)}</span> },
                {
                  key: "credit",
                  header: m.cols.credit,
                  cell: (c) => (c.store_credit_minor > 0 ? <span className="tabular-nums">{fcfa(c.store_credit_minor)}</span> : <span className="text-ash">–</span>),
                  mobileHidden: true,
                },
                {
                  key: "tags",
                  header: m.cols.tags,
                  cell: (c) =>
                    c.is_student || c.id_status ? (
                      <span className="inline-flex flex-wrap justify-end gap-1.5 md:justify-start">
                        {c.is_student ? <Badge tone="positive">{m.student}</Badge> : null}
                        {c.id_status ? <Badge tone={c.id_status === "PENDING_REVIEW" ? "attention" : "neutral"}>{m.idStatus[c.id_status] ?? c.id_status}</Badge> : null}
                      </span>
                    ) : (
                      <span className="text-ash">–</span>
                    ),
                },
                { key: "joined", header: m.cols.joined, cell: (c) => <span className="text-ash">{fmt.dateShort(c.joined_at_utc)}</span>, mobileHidden: true },
              ]}
            />
            {rows.length < total ? (
              <div className="mt-4 flex justify-center">
                <Btn onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? t.common.loading : m.showMore({ n: total - rows.length })}
                </Btn>
              </div>
            ) : null}
          </div>
        )}
      </Panel>
    </>
  );
}
