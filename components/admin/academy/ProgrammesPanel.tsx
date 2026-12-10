"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Badge, Btn, DataList, EmptyState, Field, Input, InlineError, MoneyInput, Select, Sheet, Skeleton, Toggle, useAction, useResource, type Column } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa } from "@/lib/format";
import { useLineOptions } from "@/components/admin/sell/BusinessLines";
import { useAdminT } from "@/lib/i18n/admin/client";
import { useBusinessLines } from "@/lib/useBusinessLines";

import { slugCode, type AdminProgram, type CertificateTemplate, type Paged, type Product } from "./shared";
import { FormGroup, Note, PillGroup } from "./ui";


export function ProgrammesPanel({
  programs,
  templates,
  onChanged,
  createOpen,
  setCreateOpen,
}: {
  programs: AdminProgram[];
  templates: CertificateTemplate[];
  onChanged: () => void;
  createOpen: boolean;
  setCreateOpen: (v: boolean) => void;
}) {
  const { a } = useAdminT();
  const { label: lineLabel } = useBusinessLines({ scope: "admin" });
  const m = a.academy.programmes;
  const [openId, setOpenId] = useState<string | null>(null);
  const open = programs.find((p) => p.id === openId) ?? null;
  const defaultTemplate = templates.find((x) => x.is_default);
  const templateName = (id: string | null) => (id ? (templates.find((x) => x.id === id)?.name ?? m.designGone) : null);

  const columns: Column<AdminProgram>[] = [
    {
      key: "title",
      header: m.colProgramme,
      cell: (p) => (
        <span className="block">
          <span className="block font-medium">{p.title}</span>
          <span className="block text-micro text-ash">{p.code}</span>
        </span>
      ),
    },
    { key: "discipline", header: m.colDiscipline, cell: (p) => lineLabel(p.discipline), mobileHidden: true },
    { key: "format", header: m.colFormat, cell: (p) => a.academy.format[p.format] ?? p.format },
    { key: "tuition", header: m.colTuition, cell: (p) => <span className="tabular-nums">{fcfa(p.base_tuition_minor)}</span> },
    {
      key: "deposit",
      header: m.colDeposit,
      cell: (p) => (
        <span className="tabular-nums">
          {p.min_deposit_bps / 100}%{p.min_deposit_minor > 0 ? `, min ${fcfa(p.min_deposit_minor)}` : ""}
        </span>
      ),
      mobileHidden: true,
    },
    {
      key: "kits",
      header: m.colKits,
      cell: (p) => (p.kit_tiers?.length ? <span className="tabular-nums">{p.kit_tiers.length}</span> : <Badge tone="attention">{m.noneYet}</Badge>),
    },
    {
      key: "cert",
      header: m.colCertificate,
      cell: (p) => <span className={p.certificate_template_id ? "" : "text-ash"}>{templateName(p.certificate_template_id) ?? `${m.studioDefault}${defaultTemplate ? ` (${defaultTemplate.name})` : ""}`}</span>,
      mobileHidden: true,
    },
  ];

  return (
    <>
      <DataList
        rows={programs}
        columns={columns}
        rowKey={(p) => p.id}
        onRowClick={(p) => setOpenId(p.id)}
        empty={
          <EmptyState
            title={m.emptyTitle}
            body={m.emptyBody}
            action={
              <Btn variant="primary" onClick={() => setCreateOpen(true)}>
                {a.academy.page.addProgramme}
              </Btn>
            }
          />
        }
      />
      <CreateProgrammeSheet open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(id) => { onChanged(); setOpenId(id); }} />
      <ProgrammeSheet program={open} templates={templates} onClose={() => setOpenId(null)} onChanged={onChanged} />
    </>
  );
}

/* ------------------------------------------------------------------------------- create */

const emptyProgramme = { title: "", code: "", codeTouched: false, discipline: "LASHES" as string, format: "GROUP_COHORT" as "ONE_ON_ONE" | "GROUP_COHORT", tuition: 0, depositPct: 40, dueDays: 7 };

function CreateProgrammeSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { a, t } = useAdminT();
  const m = a.academy.programmeForm;
  const [f, setF] = useState(emptyProgramme);
  const lineOpts = useLineOptions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = useAction();
  useEffect(() => {
    if (open) {
      setF(emptyProgramme);
      setError(null);
    }
  }, [open]);
  const code = f.codeTouched ? f.code : slugCode(`ACAD-${f.title.split(/\s+/).slice(0, 3).join(" ")}`, 28);
  const depositValid = f.depositPct >= 10 && f.depositPct <= 100;
  const valid = f.title.trim() && code && f.tuition > 0 && depositValid && f.dueDays >= 0 && f.dueDays <= 365;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const created = await act(
      () =>
        api<AdminProgram>("/admin/academy/programs", {
          method: "POST",
          auth: true,
          body: {
            code,
            title: f.title.trim(),
            discipline: f.discipline,
            format: f.format,
            base_tuition_minor: f.tuition,
            min_deposit_bps: Math.round(f.depositPct * 100),
            balance_due_days_before: f.dueDays,
          },
        }).catch((e) => {
          setError((e as Error).message);
          throw e;
        }),
      m.added,
    );
    setBusy(false);
    if (created) {
      onClose();
      onCreated(created.id);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={m.title}
      description={m.description}
      footer={
        <>
          <Btn variant="quiet" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" disabled={!valid || busy} onClick={submit}>
            {busy ? m.adding : m.submit}
          </Btn>
        </>
      }
    >
      {error ? <InlineError error={error} /> : null}
      <Field label={m.name}>
        <Input value={f.title} maxLength={180} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={m.namePlaceholder} autoFocus />
      </Field>
      <Field label={m.code} hint={m.codeHint}>
        <Input value={code} maxLength={48} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase(), codeTouched: true })} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={m.discipline}>
          <Select value={f.discipline} onChange={(e) => setF({ ...f, discipline: e.target.value as typeof f.discipline })}>
            {lineOpts.options.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <div>
          <span className="mb-1.5 block text-small text-ash">{m.format}</span>
          <PillGroup
            label={m.format}
            value={f.format}
            onChange={(v) => setF({ ...f, format: v })}
            options={[
              { value: "GROUP_COHORT", label: a.academy.format.GROUP_COHORT },
              { value: "ONE_ON_ONE", label: a.academy.format.ONE_ON_ONE },
            ]}
          />
        </div>
      </div>
      <Field label={m.tuition} hint={m.tuitionHint}>
        <MoneyInput valueMinor={f.tuition} onChange={(v) => setF({ ...f, tuition: v })} placeholder="250 000" />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={m.deposit}
          error={depositValid ? null : m.depositRange}
          hint={f.tuition > 0 ? m.depositOf({ amount: fcfa(Math.round((f.tuition * f.depositPct) / 100)) }) : m.depositPct}
        >
          <div className="relative">
            <Input type="number" min={10} max={100} step={5} value={f.depositPct} onChange={(e) => setF({ ...f, depositPct: Number(e.target.value) })} className="pr-10 tabular-nums" />
            <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-micro text-ash">%</span>
          </div>
        </Field>
        <Field label={m.balanceDue} hint={m.balanceDueHint}>
          <Input type="number" min={0} max={365} value={f.dueDays} onChange={(e) => setF({ ...f, dueDays: Number(e.target.value) })} className="tabular-nums" />
        </Field>
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------------------- detail */

function ProgrammeSheet({ program: current, templates, onClose, onChanged }: { program: AdminProgram | null; templates: CertificateTemplate[]; onClose: () => void; onChanged: () => void }) {
  // Keep the last programme so the sheet can animate closed after `current` becomes null.
  const { a, t } = useAdminT();
  const { label: lineLabel } = useBusinessLines({ scope: "admin" });
  const m = a.academy.programmeSheet;
  const last = useRef(current);
  if (current) last.current = current;
  const program = last.current;
  const [kitOpen, setKitOpen] = useState(false);
  const [templateId, setTemplateId] = useState("");
  const [saving, setSaving] = useState(false);
  const act = useAction();
  // Kit items can be shop products or academy supplies; the public list hides academy supplies, so ask for both.
  const products = useResource(async () => {
    const [shop, supplies] = await Promise.all([
      api<Paged<Product>>(`/commerce/products?limit=100&location_id=${STUDIO_LOCATION_ID}`),
      api<Paged<Product>>(`/commerce/products?limit=100&location_id=${STUDIO_LOCATION_ID}&brand_line=ACADEMY_SUPPLY`).catch(() => ({ items: [] as Product[] })),
    ]);
    return { ...shop, items: [...shop.items, ...supplies.items] };
  }, []);
  const variantName = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of products.data?.items ?? []) for (const v of p.variants) m.set(v.id, `${p.name}${v.variant_name ? `, ${v.variant_name}` : ""}`);
    return m;
  }, [products.data]);

  useEffect(() => setTemplateId(program?.certificate_template_id ?? ""), [program?.id, program?.certificate_template_id]);

  if (!program) return null;
  const active = templates.filter((x) => x.status === "ACTIVE" || x.id === program.certificate_template_id);
  const def = templates.find((x) => x.is_default);
  const certChanged = templateId !== (program.certificate_template_id ?? "");

  const saveTemplate = async () => {
    setSaving(true);
    const ok = await act(
      () =>
        templateId
          ? api(`/admin/academy/programs/${program.id}/certificate-template`, { method: "PUT", auth: true, body: { template_id: templateId } })
          : api(`/admin/academy/programs/${program.id}/certificate-template`, { method: "DELETE", auth: true }),
      templateId ? m.designAssigned : m.nowDefault,
    );
    setSaving(false);
    if (ok !== null) onChanged();
  };

  return (
    <>
      <Sheet open={Boolean(current) && !kitOpen} onClose={onClose} title={program.title} description={`${program.code}, ${lineLabel(program.discipline)}, ${(a.academy.format[program.format] ?? "").toLowerCase()}`}>
        <dl className="grid grid-cols-2 gap-4 text-small sm:grid-cols-4">
          <Stat label={m.tuition} value={fcfa(program.base_tuition_minor)} />
          <Stat label={m.deposit} value={`${program.min_deposit_bps / 100}%${program.min_deposit_minor > 0 ? `, min ${fcfa(program.min_deposit_minor)}` : ""}`} />
          <Stat label={m.balanceDue} value={m.daysBefore({ n: program.balance_due_days_before })} />
          <Stat label={m.onSite} value={program.is_active ? t.common.yes : m.hidden} />
        </dl>

        <ApprovalToggle program={program} onChanged={onChanged} />

        <DepositForm program={program} onChanged={onChanged} />

        <SupplyPicker program={program} onChanged={onChanged} />

        <FormGroup
          title={m.kits}
          description={m.kitsDescription}
          actions={
            <Btn onClick={() => setKitOpen(true)} className="shrink-0">
              {m.addKit}
            </Btn>
          }
        >
          {program.kit_tiers?.length ? (
            <ul className="space-y-3">
              {program.kit_tiers.map((k) => (
                <li key={k.id} className="petal-sm border border-glass bg-charcoal-2 p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{k.name}</p>
                    <p className="font-display tabular-nums">{fcfa(k.kit_price_minor)}</p>
                  </div>
                  <p className="text-micro text-ash">{k.tier_code}</p>
                  <ul className="mt-2 space-y-0.5 text-micro text-ash">
                    {k.bom_items.map((b) => (
                      <li key={b.variant_id}>
                        {b.quantity} x {variantName.get(b.variant_id) ?? (products.loading ? t.common.loading : m.productGone)}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <Note tone="attention">{m.noKit}</Note>
          )}
        </FormGroup>

        <FormGroup title={m.certTitle} description={m.certDescription}>
          <Field label={m.design}>
            <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">
                {m.studioDefault}
                {def ? ` (${def.name})` : ""}
              </option>
              {active.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                  {x.status === "ARCHIVED" ? m.archived : ""}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/admin/certificates" className="text-small text-magenta hover:text-rose">
              {m.editDesigns}
            </Link>
            <Btn variant="primary" disabled={!certChanged || saving} onClick={saveTemplate}>
              {saving ? t.common.saving : m.useDesign}
            </Btn>
          </div>
        </FormGroup>
        <ProgrammeDetailsForm program={program} onChanged={onChanged} />
      </Sheet>
      <KitSheet open={kitOpen} program={program} products={products.data?.items ?? null} productsError={products.error} onClose={() => setKitOpen(false)} onCreated={onChanged} />
    </>
  );
}

/** Edit name, pricing and visibility (PATCH /admin/academy/programs/{id}). Code, discipline and format stay fixed. */
function ProgrammeDetailsForm({ program, onChanged }: { program: AdminProgram; onChanged: () => void }) {
  const { a, t } = useAdminT();
  const m = a.academy.programmeForm;
  const d = a.academy.details;
  const initial = () => ({
    title: program.title,
    tuition: program.base_tuition_minor,
    dueDays: program.balance_due_days_before,
    active: program.is_active,
  });
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const act = useAction();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setF(initial()), [program.id, program.title, program.base_tuition_minor, program.balance_due_days_before, program.is_active]);

  const changes: Record<string, unknown> = {};
  if (f.title.trim() !== program.title) changes.title = f.title.trim();
  if (f.tuition !== program.base_tuition_minor) changes.base_tuition_minor = f.tuition;
  if (f.dueDays !== program.balance_due_days_before) changes.balance_due_days_before = f.dueDays;
  if (f.active !== program.is_active) changes.is_active = f.active;
  const valid = f.title.trim().length > 0 && f.tuition > 0 && Number.isInteger(f.dueDays) && f.dueDays >= 0 && f.dueDays <= 365;
  const dirty = Object.keys(changes).length > 0;

  const save = async () => {
    setBusy(true);
    const ok = await act(() => api(`/admin/academy/programs/${program.id}`, { method: "PATCH", auth: true, body: changes }), d.saved);
    setBusy(false);
    if (ok !== null) onChanged();
  };

  return (
    <FormGroup title={d.title} description={d.description}>
      <Field label={m.name}>
        <Input value={f.title} maxLength={180} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </Field>
      <Field label={m.tuition} hint={m.tuitionHint}>
        <MoneyInput valueMinor={f.tuition} onChange={(v) => setF({ ...f, tuition: v })} />
      </Field>
      <Field label={m.balanceDue} hint={m.balanceDueHint}>
        <Input type="number" min={0} max={365} value={f.dueDays} onChange={(e) => setF({ ...f, dueDays: Number(e.target.value) })} className="tabular-nums" />
      </Field>
      <div>
        <span className="mb-1.5 block text-small text-ash">{d.onPage}</span>
        <PillGroup
          label={d.onPage}
          value={f.active ? "show" : "hide"}
          onChange={(v) => setF({ ...f, active: v === "show" })}
          options={[
            { value: "show", label: d.shown },
            { value: "hide", label: d.hidden },
          ]}
        />
      </div>
      <div className="flex justify-end gap-2">
        {dirty ? (
          <Btn variant="quiet" onClick={() => setF(initial())} disabled={busy}>
            {d.undo}
          </Btn>
        ) : null}
        <Btn variant="primary" disabled={!dirty || !valid || busy} onClick={save}>
          {busy ? t.common.saving : d.save}
        </Btn>
      </div>
    </FormGroup>
  );
}

/** "Students apply and you approve them before they can pay" (saved as soon as it is switched). */
function ApprovalToggle({ program, onChanged }: { program: AdminProgram; onChanged: () => void }) {
  const { a } = useAdminT();
  const m = a.academy.approval;
  const [busy, setBusy] = useState(false);
  const act = useAction();
  const on = Boolean(program.requires_approval);
  return (
    <div data-approval-toggle className="petal-sm border border-glass bg-charcoal-2/60 px-4 py-3">
      <Toggle
        checked={on}
        disabled={busy}
        label={m.label}
        hint={m.hint}
        onChange={async (v) => {
          setBusy(true);
          const ok = await act(() => api(`/admin/academy/programs/${program.id}`, { method: "PATCH", auth: true, body: { requires_approval: v } }), v ? m.on : m.off);
          setBusy(false);
          if (ok !== null) onChanged();
        }}
      />
    </div>
  );
}

/** Deposit to confirm a place: a fixed minimum and a percentage of the class price, with a live example. */
function DepositForm({ program, onChanged }: { program: AdminProgram; onChanged: () => void }) {
  const { a, t } = useAdminT();
  const m = a.academy.deposit;
  const [minMinor, setMinMinor] = useState(program.min_deposit_minor);
  const [pct, setPct] = useState(program.min_deposit_bps / 100);
  const [busy, setBusy] = useState(false);
  const act = useAction();
  useEffect(() => {
    setMinMinor(program.min_deposit_minor);
    setPct(program.min_deposit_bps / 100);
  }, [program.id, program.min_deposit_minor, program.min_deposit_bps]);

  const pctValid = Number.isFinite(pct) && pct >= 10 && pct <= 100;
  const minValid = Number.isFinite(minMinor) && minMinor >= 0;
  const bps = Math.round(pct * 100);
  const changes: Record<string, number> = {};
  if (minMinor !== program.min_deposit_minor) changes.min_deposit_minor = minMinor;
  if (bps !== program.min_deposit_bps) changes.min_deposit_bps = bps;
  const dirty = Object.keys(changes).length > 0;

  // The example uses the cheapest starter kit, as the API prices tuition plus kit.
  const kitMinor = program.kit_tiers?.length ? Math.min(...program.kit_tiers.map((k) => k.kit_price_minor)) : 0;
  const price = program.base_tuition_minor + kitMinor;
  const deposit = Math.min(price, Math.max(minMinor, Math.ceil((price * (pctValid ? bps : 0)) / 10_000)));

  const save = async () => {
    setBusy(true);
    const ok = await act(() => api(`/admin/academy/programs/${program.id}`, { method: "PATCH", auth: true, body: changes }), m.saved);
    setBusy(false);
    if (ok !== null) onChanged();
  };

  return (
    <FormGroup title={m.title} description={m.description}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={m.minAmount} hint={m.minAmountHint} error={minValid ? null : m.minAmountHint}>
          <MoneyInput valueMinor={minMinor} onChange={setMinMinor} placeholder="0" name="deposit-min" />
        </Field>
        <Field label={m.percent} hint={m.percentHint} error={pctValid ? null : m.percentRange}>
          <div className="relative">
            <Input
              name="deposit-pct"
              type="number"
              min={10}
              max={100}
              step={5}
              value={Number.isFinite(pct) ? pct : ""}
              onChange={(e) => setPct(e.target.value === "" ? NaN : Number(e.target.value))}
              className="pr-10 tabular-nums"
            />
            <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-micro text-ash">%</span>
          </div>
        </Field>
      </div>
      {price > 0 && pctValid && minValid ? (
        <div data-deposit-preview className="petal-sm border border-magenta/30 bg-magenta/5 px-4 py-3" aria-live="polite">
          <p className="text-small">{m.preview({ price: fcfa(price), deposit: fcfa(deposit) })}</p>
          <p className="mt-1 text-micro text-ash">
            {kitMinor ? m.previewBreakdown({ tuition: fcfa(program.base_tuition_minor), kit: fcfa(kitMinor) }) : m.previewNoKit}
          </p>
        </div>
      ) : null}
      <div className="flex justify-end gap-2">
        {dirty ? (
          <Btn
            variant="quiet"
            disabled={busy}
            onClick={() => {
              setMinMinor(program.min_deposit_minor);
              setPct(program.min_deposit_bps / 100);
            }}
          >
            {m.undo}
          </Btn>
        ) : null}
        <Btn variant="primary" disabled={!dirty || !pctValid || !minValid || busy} onClick={save}>
          {busy ? t.common.saving : m.save}
        </Btn>
      </div>
    </FormGroup>
  );
}

/** "What students buy for this training": an ordered pick from the academy-supply products. */
function SupplyPicker({ program, onChanged }: { program: AdminProgram; onChanged: () => void }) {
  const { a, t } = useAdminT();
  const m = a.academy.supplies;
  const saved = useMemo(() => program.supply_product_ids ?? [], [program.supply_product_ids]);
  const [ids, setIds] = useState<string[]>(saved);
  const [busy, setBusy] = useState(false);
  const act = useAction();
  useEffect(() => setIds(saved), [program.id, saved]);
  // Staff catalogue (includes hidden ones) filtered to academy supplies; the public list is the fallback.
  const supplies = useResource(
    () =>
      api<Paged<Product>>("/admin/commerce/products?brand_line=ACADEMY_SUPPLY&limit=200", { auth: true, cache: "no-store" }).catch(() =>
        api<Paged<Product>>(`/commerce/products?brand_line=ACADEMY_SUPPLY&limit=200&location_id=${STUDIO_LOCATION_ID}`, { cache: "no-store" }),
      ),
    [],
  );
  const byId = useMemo(() => new Map((supplies.data?.items ?? []).map((p) => [p.id, p])), [supplies.data]);
  const remaining = (supplies.data?.items ?? []).filter((p) => !ids.includes(p.id));
  const dirty = ids.join(",") !== saved.join(",");
  const name = (id: string) => byId.get(id)?.name ?? m.gone;
  const move = (i: number, by: number) => {
    const next = [...ids];
    const [x] = next.splice(i, 1);
    next.splice(i + by, 0, x!);
    setIds(next);
  };

  const save = async () => {
    setBusy(true);
    const ok = await act(() => api(`/admin/academy/programs/${program.id}`, { method: "PATCH", auth: true, body: { supply_product_ids: ids } }), m.saved);
    setBusy(false);
    if (ok !== null) onChanged();
  };

  return (
    <FormGroup title={m.title} description={m.description}>
      {supplies.error && !supplies.data ? <InlineError error={supplies.error} onRetry={supplies.reload} /> : null}
      {!supplies.data && !supplies.error ? <Skeleton rows={2} /> : null}
      {supplies.data ? (
        <>
          {ids.length ? (
            <ol data-supply-list className="divide-y divide-glass border-y border-glass">
              {ids.map((id, i) => {
                const p = byId.get(id);
                const price = p?.variants[0]?.price_minor;
                return (
                  <li key={id} className="flex items-center gap-2 py-2">
                    <span className="w-6 shrink-0 text-micro text-ash tabular-nums">{i + 1}.</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-small">{name(id)}</span>
                      {p ? (
                        <span className="block text-micro text-ash tabular-nums">
                          {price !== undefined ? fcfa(price) : ""}
                          {!p.is_active ? ` · ${m.hidden}` : ""}
                        </span>
                      ) : null}
                    </span>
                    <Btn variant="quiet" className="size-11 shrink-0 px-0" aria-label={m.up({ name: name(id) })} disabled={i === 0} onClick={() => move(i, -1)}>
                      ↑
                    </Btn>
                    <Btn variant="quiet" className="size-11 shrink-0 px-0" aria-label={m.down({ name: name(id) })} disabled={i === ids.length - 1} onClick={() => move(i, 1)}>
                      ↓
                    </Btn>
                    <Btn variant="quiet" className="shrink-0 px-2" aria-label={m.remove({ name: name(id) })} onClick={() => setIds(ids.filter((x) => x !== id))}>
                      {t.common.remove}
                    </Btn>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-small text-ash">{supplies.data.items.length ? m.empty : m.none}</p>
          )}
          {remaining.length ? (
            <Field label={m.add}>
              <Select
                name="supply-add"
                value=""
                onChange={(e) => {
                  if (e.target.value) setIds([...ids, e.target.value]);
                }}
              >
                <option value="">{m.choose}</option>
                {remaining.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.variants[0] ? ` (${fcfa(p.variants[0].price_minor)})` : ""}
                    {!p.is_active ? ` · ${m.hidden}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/admin/products" className="inline-flex min-h-11 items-center text-small text-magenta hover:text-rose">
              {m.manage}
            </Link>
            <div className="flex gap-2">
              {dirty ? (
                <Btn variant="quiet" disabled={busy} onClick={() => setIds(saved)}>
                  {m.undo}
                </Btn>
              ) : null}
              <Btn variant="primary" disabled={!dirty || busy} onClick={save}>
                {busy ? t.common.saving : m.save}
              </Btn>
            </div>
          </div>
        </>
      ) : null}
    </FormGroup>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-micro text-ash">{label}</dt>
      <dd className="mt-0.5 tabular-nums">{value}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------------------- kit */

type BomRow = { key: number; variant_id: string; quantity: number };

function KitSheet({ open, program, products, productsError, onClose, onCreated }: { open: boolean; program: AdminProgram; products: Product[] | null; productsError: string | null; onClose: () => void; onCreated: () => void }) {
  const { a, t } = useAdminT();
  const m = a.academy.kit;
  const [name, setName] = useState("");
  const [tierCode, setTierCode] = useState("");
  const [codeTouched, setCodeTouched] = useState(false);
  const [price, setPrice] = useState(0);
  const [rows, setRows] = useState<BomRow[]>([{ key: 1, variant_id: "", quantity: 1 }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = useAction();

  useEffect(() => {
    if (!open) return;
    setName("");
    setTierCode("");
    setCodeTouched(false);
    setPrice(0);
    setRows([{ key: 1, variant_id: "", quantity: 1 }]);
    setError(null);
  }, [open]);

  const code = codeTouched ? tierCode : `${slugCode(program.code, 24)}-KIT${program.kit_tiers?.length ? `-${program.kit_tiers.length + 1}` : ""}`;
  const variantPrice = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products ?? []) for (const v of p.variants) m.set(v.id, v.price_minor);
    return m;
  }, [products]);
  const retailValue = rows.reduce((sum, r) => sum + (variantPrice.get(r.variant_id) ?? 0) * r.quantity, 0);
  const picked = rows.filter((r) => r.variant_id);
  const dupes = new Set(picked.map((r) => r.variant_id)).size !== picked.length;
  const valid = name.trim() && code && picked.length > 0 && !dupes && picked.every((r) => r.quantity > 0);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const created = await act(
      () =>
        api(`/admin/academy/programs/${program.id}/kit-tiers`, {
          method: "POST",
          auth: true,
          body: { name: name.trim(), tier_code: code, kit_price_minor: price, bom_items: picked.map((r) => ({ variant_id: r.variant_id, quantity: r.quantity })) },
        }).catch((e) => {
          setError((e as Error).message);
          throw e;
        }),
      m.added,
    );
    setBusy(false);
    if (created) {
      onCreated();
      onClose();
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={m.title}
      description={m.forProgramme({ title: program.title })}
      footer={
        <>
          <Btn variant="quiet" onClick={onClose}>
            {t.common.back}
          </Btn>
          <Btn variant="primary" disabled={!valid || busy} onClick={submit}>
            {busy ? m.adding : m.submit}
          </Btn>
        </>
      }
    >
      {error ? <InlineError error={error} /> : null}
      <Field label={m.name}>
        <Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder={m.namePlaceholder} autoFocus />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={m.code} hint={m.codeHint}>
          <Input
            value={code}
            maxLength={32}
            onChange={(e) => {
              setTierCode(e.target.value.toUpperCase());
              setCodeTouched(true);
            }}
          />
        </Field>
        <Field label={m.price} hint={retailValue ? m.shopValue({ amount: fcfa(retailValue) }) : undefined}>
          <MoneyInput valueMinor={price} onChange={setPrice} placeholder="75 000" />
        </Field>
      </div>

      <FormGroup title={m.contents} description={m.contentsDescription}>
        {productsError ? <InlineError error={productsError} /> : null}
        {!products && !productsError ? <Skeleton rows={2} /> : null}
        {products ? (
          <ul className="space-y-3">
            {rows.map((r, i) => (
              <li key={r.key} className="flex items-end gap-2">
                <Field label={m.item({ n: i + 1 })} className="min-w-0 flex-1">
                  <Select value={r.variant_id} onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, variant_id: e.target.value } : x)))}>
                    <option value="">{m.chooseProduct}</option>
                    {products.map((p) => (
                      <optgroup key={p.id} label={p.name}>
                        {p.variants.map((v) => (
                          <option key={v.id} value={v.id}>
                            {p.name}
                            {v.variant_name ? `, ${v.variant_name}` : ""} ({fcfa(v.price_minor)})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </Select>
                </Field>
                <Field label={m.qty} className="w-20 shrink-0">
                  <Input type="number" min={1} max={10000} value={r.quantity} onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x)))} className="tabular-nums" />
                </Field>
                <Btn variant="quiet" aria-label={m.removeItem({ n: i + 1 })} disabled={rows.length === 1} onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="shrink-0 px-2">
                  {t.common.remove}
                </Btn>
              </li>
            ))}
          </ul>
        ) : null}
        {dupes ? <p className="text-micro text-magenta">{m.dupes}</p> : null}
        <Btn onClick={() => setRows([...rows, { key: Date.now(), variant_id: "", quantity: 1 }])} disabled={rows.length >= 100}>
          {a.academy.kit.addItem}
        </Btn>
      </FormGroup>
    </Sheet>
  );
}
