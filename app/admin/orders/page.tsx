"use client";

import { useCallback, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { Badge, DataList, EmptyState, InlineError, PageHeader, Panel, Skeleton, Tabs, useResource, Btn } from "@/components/admin/kit";
import { OrderSheet } from "@/components/admin/sell/OrderSheet";
import { isMissingRoute, shortDate, statusTone, type OrderStatus, type Page, type RetailOrder } from "@/components/admin/sell/shared";
import { api } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

type TabKey = "prepare" | "ready" | "appointment" | "shipped" | "completed" | "all";
const TAB_STATUS: Record<TabKey, OrderStatus | null> = {
  prepare: "PAID_PROCESSING",
  ready: "READY_FOR_PICKUP",
  appointment: "AWAITING_APPOINTMENT_PICKUP",
  shipped: "SHIPPED",
  completed: "FULFILLED",
  all: null,
};
const PAGE_SIZE = 50;

const query = (status: OrderStatus | null, limit: number, offset = 0) =>
  `/admin/commerce/orders?limit=${limit}&offset=${offset}${status ? `&status=${status}` : ""}`;

export default function OrdersPage() {
  return (
    <RequireAccess requires="CAN_MANAGE_INVENTORY_POOLS">
      <Orders />
    </RequireAccess>
  );
}

function Orders() {
  const { a, t, locale } = useAdminT();
  const m = a.orders;
  const [tab, setTab] = useState<TabKey>("prepare");
  const [open, setOpen] = useState<RetailOrder | null>(null);
  const [extra, setExtra] = useState<RetailOrder[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);

  const list = useResource(async () => {
    setExtra([]);
    try {
      return { unavailable: false, page: await api<Page<RetailOrder>>(query(TAB_STATUS[tab], PAGE_SIZE), { auth: true, cache: "no-store" }) };
    } catch (e) {
      if (isMissingRoute(e)) return { unavailable: true, page: null };
      throw e;
    }
  }, [tab]);

  const counts = useResource(async () => {
    const keys = Object.keys(TAB_STATUS) as TabKey[];
    const totals = await Promise.all(
      keys.map((k) =>
        api<Page<RetailOrder>>(query(TAB_STATUS[k], 1), { auth: true, cache: "no-store" })
          .then((p) => p.total)
          .catch(() => undefined),
      ),
    );
    return Object.fromEntries(keys.map((k, i) => [k, totals[i]])) as Record<TabKey, number | undefined>;
  }, []);

  const rows = [...(list.data?.page?.items ?? []), ...extra];
  const total = list.data?.page?.total ?? 0;

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = await api<Page<RetailOrder>>(query(TAB_STATUS[tab], PAGE_SIZE, rows.length), { auth: true, cache: "no-store" });
      setExtra((x) => [...x, ...next.items]);
    } finally {
      setLoadingMore(false);
    }
  };

  const closeSheet = useCallback(() => setOpen(null), []);
  const refresh = () => {
    void list.reload();
    void counts.reload();
  };

  return (
    <>
      <PageHeader title={m.title} description={m.intro} />
      <Tabs
        value={tab}
        onChange={setTab}
        items={(Object.keys(TAB_STATUS) as TabKey[]).map((k) => ({ value: k, label: m.tabs[k], count: counts.data?.[k] }))}
      />
      <Panel>
        {list.loading && !list.data ? (
          <Skeleton rows={5} />
        ) : list.error ? (
          <InlineError error={m.loadError({ error: list.error })} onRetry={list.reload} />
        ) : list.data?.unavailable ? (
          <InlineError error={m.unavailable} onRetry={list.reload} />
        ) : (
          <>
            <DataList
              rows={rows}
              rowKey={(o) => o.id}
              onRowClick={setOpen}
              empty={<EmptyState title={m.emptyTitle} body={m.empty[tab]} />}
              columns={[
                { key: "num", header: m.cols.order, cell: (o) => <span className="font-medium tabular-nums">{o.order_number}</span> },
                {
                  key: "customer",
                  header: m.cols.customer,
                  cell: (o) => (
                    <span>
                      {o.customer_full_name ?? m.customerFallback}
                      {o.customer_phone_e164 ? <span className="block text-micro text-ash">{o.customer_phone_e164}</span> : null}
                    </span>
                  ),
                },
                { key: "items", header: m.cols.items, cell: (o) => <span className="tabular-nums">{o.items.reduce((n, i) => n + i.quantity, 0)}</span>, mobileHidden: true },
                { key: "mode", header: m.cols.mode, cell: (o) => m.mode[o.fulfillment_mode] ?? o.fulfillment_mode },
                { key: "total", header: m.cols.total, cell: (o) => <span className="tabular-nums">{fcfa(o.total_minor)}</span>, className: "text-right md:text-left" },
                { key: "status", header: m.cols.status, cell: (o) => <Badge tone={statusTone(o.status)}>{m.status[o.status] ?? o.status}</Badge> },
                { key: "created", header: m.cols.placed, cell: (o) => <span className="text-ash">{shortDate(o.created_at_utc, locale)}</span>, mobileHidden: true },
              ]}
            />
            {rows.length < total ? (
              <div className="mt-4 flex justify-center">
                <Btn onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? t.common.loading : m.showMore({ n: total - rows.length })}
                </Btn>
              </div>
            ) : null}
          </>
        )}
      </Panel>
      <OrderSheet order={open} onClose={closeSheet} onChanged={refresh} />
    </>
  );
}
