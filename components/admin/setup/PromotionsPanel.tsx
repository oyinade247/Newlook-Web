"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";

import { Badge, Btn, ConfirmButton, DataList, EmptyState, Field, InlineError, Input, MoneyInput, Panel, Sheet, Skeleton, Toggle, errorMessage, useResource, useToast, type Column } from "@/components/admin/kit";
import { MultiPick } from "@/components/admin/sell/CatalogSheets";
import { api } from "@/lib/api";
import { STUDIO_TZ, fcfa, type Formatters } from "@/lib/format";
import type { Messages } from "@/lib/i18n";
import type { AdminMessages } from "@/lib/i18n/admin";
import { useLineOptions } from "@/components/admin/sell/BusinessLines";
import { useAdminT } from "@/lib/i18n/admin/client";
import type { Promotion } from "@/lib/types";
import { useBusinessLines } from "@/lib/useBusinessLines";

type Page<T> = { items: T[] };
type ServiceLite = { id: string; name: string; discipline: string; is_active: boolean };
type Scope = "ALL" | "DISCIPLINES" | "SERVICES";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(new Date());
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

const offLabel = (p: Pick<Promotion, "discount_type" | "percent_off" | "amount_off_minor">) =>
  p.discount_type === "PERCENT" ? `${p.percent_off ?? 0}%` : fcfa(p.amount_off_minor ?? 0);

type PromoCopy = AdminMessages["settings"]["promos"];
/** What the copy helpers need: console copy, shared site words and the locale's date formatters. */
type I18n = { m: PromoCopy; t: Messages; fmt: Formatters; line: (code: string) => string };

/** "5 to 8 June", "30 November to 3 December", "5 June" (French: "5 au 8 juin"). */
function dateRange(from: string, to: string, { m, fmt }: I18n): string {
  const dm = (iso: string) => fmt.date(iso, { day: "numeric", month: "long" }, "UTC");
  if (from === to) return dm(from);
  const [a, b] = [dm(from), dm(to)];
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return m.dateRange({ from: sameMonth ? (a.split(" ")[0] ?? a) : a, to: b });
}

function join(xs: string[], and: string): string {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`;
}

/** "nails treatments", "nails and lashes treatments", "Gel manicure and Lash lift", "every treatment". */
function scopeLabel(p: Pick<Promotion, "disciplines" | "service_ids">, serviceName: (id: string) => string | undefined, { m, t, line }: I18n): string {
  const names = p.service_ids.map(serviceName).filter((x): x is string => Boolean(x));
  const kinds = p.disciplines.map((d) => line(d).toLowerCase());
  const parts: string[] = [];
  if (kinds.length) parts.push(m.scopeKinds({ kinds: join(kinds, t.common.and) }));
  if (names.length) parts.push(names.length > 3 ? m.scopeChosen({ n: names.length }) : join(names, t.common.and));
  return parts.length ? join(parts, t.common.and) : m.scopeAll;
}

/** "Tabaski glow takes 20% off nails treatments from 5 to 8 June". */
function preview(
  p: Pick<Promotion, "name" | "discount_type" | "percent_off" | "amount_off_minor" | "starts_on" | "ends_on" | "disciplines" | "service_ids">,
  name: (id: string) => string | undefined,
  i18n: I18n,
) {
  return i18n.m.preview({
    name: p.name.trim() || i18n.m.thisDiscount,
    off: offLabel(p),
    scope: scopeLabel(p, name, i18n),
    single: p.starts_on === p.ends_on,
    dates: dateRange(p.starts_on, p.ends_on, i18n),
  });
}

function phase(p: Promotion, day: string): { key: "past" | "hidden" | "running" | "upcoming"; tone: "positive" | "attention" | "neutral" | "negative"; rank: number } {
  if (p.ends_on < day) return { key: "past", tone: "neutral", rank: 2 };
  if (!p.is_active) return { key: "hidden", tone: "negative", rank: 1 };
  if (p.starts_on <= day) return { key: "running", tone: "positive", rank: 0 };
  return { key: "upcoming", tone: "attention", rank: 1 };
}

export function PromotionsPanel() {
  const toast = useToast();
  const { a, t, fmt } = useAdminT();
  const m = a.settings.promos;
  const { label: line } = useBusinessLines({ scope: "admin" });
  const i18n: I18n = { m, t, fmt, line };
  const promos = useResource(() => api<Page<Promotion>>("/scheduling/promotions?include_past=true", { auth: true, cache: "no-store" }));
  const services = useResource(() => api<Page<ServiceLite>>("/scheduling/services?include_inactive=true&limit=200", { auth: true, cache: "no-store" }));
  const [editing, setEditing] = useState<Promotion | "new" | null>(null);
  const [showPast, setShowPast] = useState(false);
  const day = today();

  const serviceName = useMemo(() => {
    const m = new Map((services.data?.items ?? []).map((s) => [s.id, s.name]));
    return (id: string) => m.get(id);
  }, [services.data]);

  const all = useMemo(
    () => [...(promos.data?.items ?? [])].sort((a, b) => phase(a, day).rank - phase(b, day).rank || a.starts_on.localeCompare(b.starts_on)),
    [promos.data, day],
  );
  const past = all.filter((p) => p.ends_on < day);
  const rows = showPast ? all : all.filter((p) => p.ends_on >= day);

  const remove = async (p: Promotion) => {
    try {
      await api(`/admin/promotions/${p.id}`, { method: "DELETE", auth: true });
      promos.setData((d) => (d ? { ...d, items: d.items.filter((x) => x.id !== p.id) } : d));
      toast(m.deleted);
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  const columns: Column<Promotion>[] = [
    {
      key: "name",
      header: m.colDiscount,
      cell: (p) => (
        <span className="block max-w-[34rem]">
          <span className="font-medium">{p.name}</span>
          <span className="block text-micro text-ash">{preview(p, serviceName, i18n)}.</span>
        </span>
      ),
    },
    { key: "off", header: m.colOff, cell: (p) => <span className="whitespace-nowrap tabular-nums">{offLabel(p)}</span> },
    { key: "when", header: m.colDates, mobileHidden: true, cell: (p) => <span className="whitespace-nowrap">{dateRange(p.starts_on, p.ends_on, i18n)}</span> },
    {
      key: "status",
      header: m.colStatus,
      cell: (p) => {
        const s = phase(p, day);
        return <Badge tone={s.tone}>{m[s.key]}</Badge>;
      },
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (p) => (
        <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <ConfirmButton onConfirm={() => remove(p)} confirmLabel={m.deleteConfirm}>
            {t.common.delete}
          </ConfirmButton>
        </span>
      ),
    },
  ];

  const add = (
    <Btn variant="primary" className="shrink-0 whitespace-nowrap" onClick={() => setEditing("new")}>
      {m.add}
    </Btn>
  );

  return (
    <Panel
      title={m.title}
      description={m.description}
      actions={all.length ? add : undefined}
    >
      {promos.loading && !promos.data ? (
        <Skeleton rows={3} />
      ) : promos.error ? (
        <InlineError error={m.loadError({ detail: promos.error })} onRetry={promos.reload} />
      ) : (
        <>
          <DataList
            rows={rows}
            columns={columns}
            rowKey={(p) => p.id}
            onRowClick={(p) => setEditing(p)}
            empty={
              <EmptyState
                title={past.length ? m.emptyUpcoming : m.emptyNone}
                body={m.emptyBody}
                action={add}
              />
            }
          />
          {past.length ? (
            <div className="mt-4 flex justify-center">
              <Btn variant="quiet" onClick={() => setShowPast((v) => !v)}>
                {showPast ? m.hidePast : m.showPast({ n: past.length })}
              </Btn>
            </div>
          ) : null}
        </>
      )}
      {editing ? (
        <PromotionSheet
          key={editing === "new" ? "new" : editing.id}
          promo={editing === "new" ? null : editing}
          services={services.data?.items ?? []}
          serviceName={serviceName}
          onClose={() => setEditing(null)}
          onSaved={(p, created) => {
            promos.setData((d) => (d ? { ...d, items: created ? [...d.items, p] : d.items.map((x) => (x.id === p.id ? p : x)) } : d));
            setEditing(null);
          }}
          onDelete={async (p) => {
            await remove(p);
            setEditing(null);
          }}
        />
      ) : null}
    </Panel>
  );
}

type Form = {
  name: string;
  description: string;
  discount_type: "PERCENT" | "FIXED";
  percent: string;
  amount_minor: number;
  starts_on: string;
  ends_on: string;
  scope: Scope;
  disciplines: string[];
  service_ids: string[];
  is_active: boolean;
};

const formFrom = (p: Promotion | null): Form => ({
  name: p?.name ?? "",
  description: p?.description ?? "",
  discount_type: p?.discount_type ?? "PERCENT",
  percent: String(p?.percent_off ?? 20),
  amount_minor: p?.amount_off_minor ?? 200_000,
  starts_on: p?.starts_on ?? today(),
  ends_on: p?.ends_on ?? addDays(today(), 4),
  scope: p?.service_ids.length ? "SERVICES" : p?.disciplines.length ? "DISCIPLINES" : "ALL",
  disciplines: p?.disciplines ?? [],
  service_ids: p?.service_ids ?? [],
  is_active: p?.is_active ?? true,
});

function PromotionSheet({
  promo,
  services,
  serviceName,
  onClose,
  onSaved,
  onDelete,
}: {
  promo: Promotion | null;
  services: ServiceLite[];
  serviceName: (id: string) => string | undefined;
  onClose: () => void;
  onSaved: (p: Promotion, created: boolean) => void;
  onDelete: (p: Promotion) => Promise<void>;
}) {
  const toast = useToast();
  const { a, t, fmt } = useAdminT();
  const lineOpts = useLineOptions(promo?.disciplines ?? []);
  const m = a.settings.promos;
  const [f, setF] = useState<Form>(() => formFrom(promo));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const pct = Number(f.percent || 0);
  const errors = {
    name: !f.name.trim() ? m.errName : f.name.length > 80 ? m.err80 : null,
    amount: f.discount_type === "PERCENT" ? (!(pct >= 1 && pct <= 90) ? m.errPercent : null) : f.amount_minor <= 0 ? m.errAmount : null,
    dates: !f.starts_on || !f.ends_on ? m.errDates : f.ends_on < f.starts_on ? m.errOrder : null,
    scope:
      f.scope === "DISCIPLINES" && !f.disciplines.length
        ? m.errKinds
        : f.scope === "SERVICES" && !f.service_ids.length
          ? m.errServices
          : null,
    description: f.description.length > 255 ? m.err255 : null,
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const body = {
    name: f.name.trim(),
    description: f.description.trim() || null,
    discount_type: f.discount_type,
    ...(f.discount_type === "PERCENT" ? { percent_off: pct } : { amount_off_minor: f.amount_minor }),
    starts_on: f.starts_on,
    ends_on: f.ends_on,
    disciplines: f.scope === "DISCIPLINES" ? f.disciplines : [],
    service_ids: f.scope === "SERVICES" ? f.service_ids : [],
    is_active: f.is_active,
  };
  const line = preview(
    { ...body, percent_off: f.discount_type === "PERCENT" ? pct : null, amount_off_minor: f.discount_type === "FIXED" ? f.amount_minor : null },
    serviceName,
    { m, t, fmt, line: lineOpts.label },
  );

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    try {
      const saved = promo
        ? await api<Promotion>(`/admin/promotions/${promo.id}`, { method: "PATCH", auth: true, body })
        : await api<Promotion>("/admin/promotions", { method: "POST", auth: true, body });
      toast(promo ? m.saved : m.added);
      onSaved(saved, !promo);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={promo ? promo.name : m.sheetNew}
      description={m.sheetDescription}
      footer={
        <>
          {promo ? (
            <span className="mr-auto">
              <ConfirmButton onConfirm={() => onDelete(promo)} confirmLabel={m.deleteForGood}>
                {m.deleteDiscount}
              </ConfirmButton>
            </span>
          ) : null}
          <Btn variant="quiet" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={busy}>
            {busy ? t.common.saving : promo ? t.common.saveChanges : m.add}
          </Btn>
        </>
      }
    >
      <p aria-live="polite" className="petal-sm border border-rose/30 bg-rose/[0.06] px-4 py-3 text-small text-pearl">
        {line}.
      </p>
      <Field label={m.name} hint={m.nameHint} error={show("name")}>
        <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={m.namePlaceholder} maxLength={80} />
      </Field>
      <Field label={m.note} hint={m.noteHint} error={show("description")}>
        <Input value={f.description} onChange={(e) => set("description", e.target.value)} />
      </Field>

      <fieldset>
        <legend className="mb-1.5 block text-small text-ash">{m.howMuch}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["PERCENT", m.percentTitle, m.percentSub],
              ["FIXED", m.fixedTitle, m.fixedSub],
            ] as const
          ).map(([v, title, sub]) => (
            <button
              key={v}
              type="button"
              aria-pressed={f.discount_type === v}
              onClick={() => set("discount_type", v)}
              className={clsx(
                "petal-sm border px-3.5 py-3 text-left transition-colors",
                f.discount_type === v ? "border-magenta bg-magenta/12 text-pearl" : "border-glass bg-charcoal-2 text-ash hover:text-pearl",
              )}
            >
              <span className="block text-small">{title}</span>
              <span className="block text-micro text-ash">{sub}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 sm:max-w-[14rem]">
          {f.discount_type === "PERCENT" ? (
            <Field label={m.percentOff} error={show("amount")}>
              <div className="relative">
                <Input inputMode="numeric" value={f.percent} onChange={(e) => set("percent", e.target.value.replace(/\D/g, "").slice(0, 2))} className="pr-10" />
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-micro text-ash">%</span>
              </div>
            </Field>
          ) : (
            <Field label={m.amountOff} error={show("amount")}>
              <MoneyInput valueMinor={f.amount_minor} onChange={(m) => set("amount_minor", m)} />
            </Field>
          )}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={m.firstDay} error={show("dates")}>
          <Input type="date" value={f.starts_on} onChange={(e) => setF((x) => ({ ...x, starts_on: e.target.value, ends_on: x.ends_on < e.target.value ? e.target.value : x.ends_on }))} />
        </Field>
        <Field label={m.lastDay} hint={m.lastDayHint}>
          <Input type="date" value={f.ends_on} min={f.starts_on} onChange={(e) => set("ends_on", e.target.value)} />
        </Field>
      </div>

      <fieldset>
        <legend className="mb-1.5 block text-small text-ash">{m.which}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ["ALL", m.scopeOptions.ALL],
              ["DISCIPLINES", m.scopeOptions.DISCIPLINES],
              ["SERVICES", m.scopeOptions.SERVICES],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={f.scope === v}
              onClick={() => set("scope", v)}
              className={clsx(
                "petal-sm border px-3.5 py-2.5 text-left text-small transition-colors",
                f.scope === v ? "border-magenta bg-magenta/12 text-pearl" : "border-glass bg-charcoal-2 text-ash hover:text-pearl",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-3">
          {f.scope === "DISCIPLINES" ? (
            <MultiPick
              label={m.types}
              options={lineOpts.options.map((o) => ({ id: o.code, name: o.label }))}
              value={f.disciplines}
              onChange={(ids) => set("disciplines", ids)}
            />
          ) : f.scope === "SERVICES" ? (
            <MultiPick
              label={m.treatments}
              options={services.filter((s) => s.is_active || f.service_ids.includes(s.id))}
              value={f.service_ids}
              onChange={(ids) => set("service_ids", ids)}
              meta={(s) => lineOpts.label(s.discipline)}
            />
          ) : null}
          {show("scope") ? <p className="mt-1.5 text-micro text-magenta">{errors.scope}</p> : null}
        </div>
      </fieldset>

      <div className="border-y border-glass py-2">
        <Toggle checked={f.is_active} onChange={(v) => set("is_active", v)} label={m.shown} hint={m.shownHint} />
      </div>
    </Sheet>
  );
}
