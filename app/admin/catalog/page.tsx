"use client";

import { useCallback, useMemo, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { Badge, Btn, DataList, EmptyState, InlineError, PageHeader, Panel, Skeleton, Tabs, Toggle, errorMessage, useResource, useToast } from "@/components/admin/kit";
import { BusinessLineSheet, BusinessLinesBoard } from "@/components/admin/sell/BusinessLines";
import { AddonSheet, PackageSheet, TreatmentSheet } from "@/components/admin/sell/CatalogSheets";
import { GroupSheet, OptionsBoard, choicesIn, type AdminChoice, type AdminOptionGroup } from "@/components/admin/sell/OptionGroups";
import { type AdminPackage, type AdminService, type Page } from "@/components/admin/sell/shared";
import { api } from "@/lib/api";
import { makeLineLabel, type BusinessLine } from "@/lib/businessLines";
import { fcfa, minutes } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

type TabKey = "treatments" | "packages" | "options" | "addons" | "lines";
/** "addons" opens the choice/extra sheet (groupId preselects a group); "options" opens the group sheet. */
type Open = { kind: TabKey; id: string | null; groupId?: string | null } | null;

export default function CatalogPage() {
  return (
    <RequireAccess requires="CAN_MANAGE_PACKAGES_AND_CATALOG">
      <Catalog />
    </RequireAccess>
  );
}

const opts = { auth: true, cache: "no-store" as const };

function Catalog() {
  const { a, t, locale } = useAdminT();
  const m = a.catalog;
  const toast = useToast();
  const [tab, setTab] = useState<TabKey>("treatments");
  const linesRes = useResource(() => api<{ items: BusinessLine[] }>("/admin/business-lines", opts).then((r) => [...r.items].sort((x, y) => x.display_order - y.display_order)), []);
  const lines = useMemo(() => linesRes.data ?? [], [linesRes.data]);
  const lineLabel = useMemo(() => makeLineLabel(linesRes.data, locale, t.common.disciplines), [linesRes.data, locale, t]);
  const [open, setOpen] = useState<Open>(null);

  const data = useResource(async () => {
    const [services, addons, packages, waivers, groups] = await Promise.all([
      api<Page<AdminService>>("/scheduling/services?include_inactive=true&limit=200", opts),
      api<Page<AdminChoice>>("/scheduling/addons?include_inactive=true&limit=200", opts),
      api<Page<AdminPackage>>("/scheduling/packages?include_inactive=true&limit=200", opts),
      api<Page<{ code: string; title: string; is_active: boolean }>>("/compliance/waivers/templates?limit=100", opts).catch(() => ({ items: [] })),
      api<Page<AdminOptionGroup> | AdminOptionGroup[]>("/scheduling/addon-groups?include_inactive=true&limit=200", opts),
    ]);
    return {
      services: services.items,
      addons: addons.items,
      packages: packages.items,
      waivers: waivers.items.filter((w) => w.is_active),
      groups: Array.isArray(groups) ? groups : groups.items,
    };
  }, []);

  const services = useMemo(() => data.data?.services ?? [], [data.data]);
  const addons = useMemo(() => data.data?.addons ?? [], [data.data]);
  const packages = data.data?.packages ?? [];
  const groups = useMemo(() => data.data?.groups ?? [], [data.data]);
  const extras = useMemo(() => choicesIn(addons, null), [addons]);
  const skills = useMemo(() => [...new Set([...services.map((s) => s.required_skill_code), ...packages.map((p) => p.required_skill_code)])].sort(), [services, packages]);
  const serviceName = (id: string) => services.find((s) => s.id === id)?.name ?? m.removedTreatment;

  const close = useCallback(() => setOpen(null), []);
  const reload = data.reload;

  /** Show or hide on the site straight from the list. */
  const setActive = async (kind: "treatments" | "addons", id: string, is_active: boolean) => {
    const key = kind === "treatments" ? "services" : "addons";
    const path = kind === "treatments" ? `/admin/services/${id}` : `/admin/addons/${id}`;
    const flip = (v: boolean) =>
      data.setData((d) => (d ? { ...d, [key]: (d[key] as { id: string; is_active: boolean }[]).map((x) => (x.id === id ? { ...x, is_active: v } : x)) } : d));
    flip(is_active);
    try {
      await api(path, { method: "PATCH", auth: true, body: { is_active } });
      toast(is_active ? m.shownOnSite : m.hiddenFromSite);
    } catch (e) {
      flip(!is_active);
      toast(errorMessage(e), "error");
    }
  };

  const activeSwitch = (kind: "treatments" | "addons", row: { id: string; is_active: boolean }) => (
    <span className="inline-block min-w-28" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Toggle checked={row.is_active} onChange={(v) => setActive(kind, row.id, v)} label={row.is_active ? m.shown : m.hidden} />
    </span>
  );

  const addLabel = m.add[tab];

  return (
    <>
      <PageHeader
        title={m.title}
        description={m.intro}
        actions={
          <Btn variant="primary" onClick={() => setOpen({ kind: tab, id: null })}>
            {addLabel}
          </Btn>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "treatments", label: m.tabs.treatments, count: data.data ? services.length : undefined },
          { value: "packages", label: m.tabs.packages, count: data.data ? packages.length : undefined },
          { value: "options", label: m.tabs.options, count: data.data ? groups.length : undefined },
          { value: "addons", label: m.tabs.addons, count: data.data ? extras.length : undefined },
          { value: "lines", label: m.tabs.lines, count: linesRes.data ? lines.length : undefined },
        ]}
      />
      <Panel>
        {tab === "lines" ? (
          linesRes.loading && !linesRes.data ? (
            <Skeleton rows={5} />
          ) : linesRes.error ? (
            <InlineError error={m.lines.loadError({ error: linesRes.error })} onRetry={linesRes.reload} />
          ) : (
            <BusinessLinesBoard
              lines={lines}
              setLines={(fn) => linesRes.setData((d) => fn(d ?? []))}
              onAdd={() => setOpen({ kind: "lines", id: null })}
              onEdit={(code) => setOpen({ kind: "lines", id: code })}
            />
          )
        ) : data.loading && !data.data ? (
          <Skeleton rows={6} />
        ) : data.error ? (
          <InlineError error={m.loadError({ error: data.error })} onRetry={reload} />
        ) : tab === "treatments" ? (
          <DataList
            rows={services}
            rowKey={(s) => s.id}
            onRowClick={(s) => setOpen({ kind: "treatments", id: s.id })}
            empty={<EmptyState title={m.treatmentsEmptyTitle} body={m.treatmentsEmptyBody} action={<Btn variant="primary" onClick={() => setOpen({ kind: "treatments", id: null })}>{m.add.treatments}</Btn>} />}
            columns={[
              {
                key: "name",
                header: m.cols.treatment,
                cell: (s) => (
                  <span>
                    <span className="font-medium">{s.name}</span>
                    <span className="block text-micro text-ash">{m.category[s.service_category] ?? s.service_category}</span>
                  </span>
                ),
              },
              { key: "type", header: m.cols.type, cell: (s) => lineLabel(s.discipline), mobileHidden: true },
              { key: "price", header: m.cols.price, cell: (s) => <span className="whitespace-nowrap tabular-nums">{fcfa(s.base_price_minor)}</span> },
              {
                key: "time",
                header: m.cols.time,
                cell: (s) => (
                  <span className="tabular-nums">
                    {minutes(s.base_duration_mins)}
                    {s.sterilization_buffer_mins ? <span className="block text-micro text-ash">{m.plusReset({ n: s.sterilization_buffer_mins })}</span> : null}
                  </span>
                ),
              },
              { key: "deposit", header: m.cols.deposit, cell: (s) => <span className="tabular-nums">{s.deposit_percentage}%</span>, mobileHidden: true },
              {
                key: "checks",
                header: m.cols.checks,
                mobileHidden: true,
                cell: (s) => (
                  <span className="flex flex-wrap gap-1.5">
                    {s.has_precheckout_safety_gate ? <Badge>{m.checks.health}</Badge> : null}
                    {s.requires_id_verification ? <Badge>{m.checks.photoId}</Badge> : null}
                    {s.required_waiver_code ? <Badge>{m.checks.consent}</Badge> : null}
                    {!s.has_precheckout_safety_gate && !s.requires_id_verification && !s.required_waiver_code ? <span className="text-ash">{m.none}</span> : null}
                  </span>
                ),
              },
              { key: "active", header: m.cols.onSite, cell: (s) => activeSwitch("treatments", s) },
            ]}
          />
        ) : tab === "packages" ? (
          <DataList
            rows={packages}
            rowKey={(p) => p.id}
            onRowClick={(p) => setOpen({ kind: "packages", id: p.id })}
            empty={<EmptyState title={m.packagesEmptyTitle} body={m.packagesEmptyBody} action={<Btn variant="primary" onClick={() => setOpen({ kind: "packages", id: null })}>{m.add.packages}</Btn>} />}
            columns={[
              {
                key: "name",
                header: m.cols.package,
                cell: (p) => (
                  <span>
                    <span className="font-medium">{p.name}</span>
                    <span className="block text-micro text-ash">{p.included_service_ids.map(serviceName).join(", ")}</span>
                  </span>
                ),
              },
              { key: "price", header: m.cols.price, cell: (p) => <span className="tabular-nums">{fcfa(p.package_price_minor)}</span> },
              { key: "time", header: m.cols.time, cell: (p) => <span className="tabular-nums">{minutes(p.package_duration_mins)}</span> },
              { key: "status", header: m.cols.onSite, cell: (p) => (p.is_active ? <Badge tone="positive">{m.shown}</Badge> : <Badge tone="negative">{m.hidden}</Badge>) },
            ]}
          />
        ) : tab === "options" ? (
          <OptionsBoard
            groups={groups}
            addons={addons}
            services={services}
            onAddGroup={() => setOpen({ kind: "options", id: null })}
            onEditGroup={(id) => setOpen({ kind: "options", id })}
            onAddChoice={(groupId) => setOpen({ kind: "addons", id: null, groupId })}
            onEditChoice={(id) => setOpen({ kind: "addons", id })}
            onToggleChoice={(id, v) => setActive("addons", id, v)}
          />
        ) : (
          <DataList
            rows={extras}
            rowKey={(a) => a.id}
            onRowClick={(a) => setOpen({ kind: "addons", id: a.id })}
            empty={<EmptyState title={m.extrasEmptyTitle} body={m.extrasEmptyBody} action={<Btn variant="primary" onClick={() => setOpen({ kind: "addons", id: null })}>{m.add.addons}</Btn>} />}
            columns={[
              { key: "name", header: m.cols.extra, cell: (a) => <span className="font-medium">{a.name}</span> },
              { key: "price", header: m.cols.price, cell: (a) => <span className="tabular-nums">{fcfa(a.price_minor)}</span> },
              { key: "time", header: m.cols.extraTime, cell: (a) => <span className="tabular-nums">{a.additional_duration_mins ? `${a.additional_duration_mins} min` : m.none}</span> },
              { key: "used", header: m.cols.offeredWith, mobileHidden: true, cell: (a) => <span className="text-ash">{m.treatmentsCount({ n: services.filter((s) => s.allowed_addon_ids.includes(a.id)).length })}</span> },
              { key: "active", header: m.cols.onSite, cell: (a) => activeSwitch("addons", a) },
            ]}
          />
        )}
      </Panel>

      <TreatmentSheet
        open={open?.kind === "treatments"}
        service={open?.kind === "treatments" && open.id ? (services.find((s) => s.id === open.id) ?? null) : null}
        services={services}
        addons={addons}
        groups={groups}
        skills={skills}
        waivers={data.data?.waivers ?? []}
        onClose={close}
        onSaved={reload}
      />
      <BusinessLineSheet
        open={open?.kind === "lines"}
        line={open?.kind === "lines" && open.id ? (lines.find((l) => l.code === open.id) ?? null) : null}
        nextOrder={Math.max(0, ...lines.map((l) => l.display_order)) + 1}
        onClose={close}
        onSaved={() => {
          linesRes.reload();
          reload();
        }}
      />
      <PackageSheet
        open={open?.kind === "packages"}
        pkg={open?.kind === "packages" && open.id ? (packages.find((p) => p.id === open.id) ?? null) : null}
        services={services}
        addons={addons}
        skills={skills}
        onClose={close}
        onSaved={reload}
      />
      <AddonSheet
        open={open?.kind === "addons"}
        addon={open?.kind === "addons" && open.id ? (addons.find((a) => a.id === open.id) ?? null) : null}
        groupId={open?.kind === "addons" ? (open.groupId ?? null) : null}
        groups={groups}
        addons={addons}
        onClose={close}
        onSaved={reload}
      />
      <GroupSheet
        open={open?.kind === "options"}
        group={open?.kind === "options" && open.id ? (groups.find((g) => g.id === open.id) ?? null) : null}
        nextOrder={Math.max(0, ...groups.map((g) => g.display_order)) + 1}
        choiceCount={open?.kind === "options" && open.id ? choicesIn(addons, open.id).length : 0}
        onClose={close}
        onSaved={reload}
      />
    </>
  );
}
