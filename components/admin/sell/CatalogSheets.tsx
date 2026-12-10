"use client";

import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";

import { Btn, ConfirmButton, Field, Input, MoneyInput, Select, Sheet, Textarea, Toggle, errorMessage, useToast } from "@/components/admin/kit";
import { ApiError, api } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa, minutes } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import {
  ROOM_TYPES as ROOMS,
  SERVICE_CATEGORIES,
  codeFrom,
  type AdminAddon,
  type AdminPackage,
  type AdminService,
  type Discipline,
  type RoomType,
  type ServiceCategory,
} from "./shared";
import { useLineOptions } from "./BusinessLines";
import { ChoicePhoto, ChoiceRulePick, ChoicesOffered, choicesIn, type AdminChoice, type AdminOptionGroup } from "./OptionGroups";

/** Only the fields that differ from `before`, so PATCH bodies stay minimal. */
function diff<T extends Record<string, unknown>>(before: Partial<T> | null, after: T): Partial<T> {
  if (!before) return after;
  const out: Partial<T> = {};
  for (const k of Object.keys(after) as (keyof T)[]) {
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) out[k] = after[k];
  }
  return out;
}

const intInput = (v: string) => v.replace(/\D/g, "");

/* ------------------------------------------------------------------ shared pieces */

export function MultiPick<T extends { id: string; name: string }>({ label, hint, options, value, onChange, meta }: { label: string; hint?: string; options: T[]; value: string[]; onChange: (ids: string[]) => void; meta?: (o: T) => ReactNode }) {
  const { a } = useAdminT();
  return (
    <fieldset>
      <legend className="mb-1.5 block text-small text-ash">{label}</legend>
      {options.length ? (
        <div className="flex flex-wrap gap-2">
          {options.map((o) => {
            const on = value.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])}
                className={clsx("petal-sm border px-3 py-2 text-left text-small transition-colors", on ? "border-magenta bg-magenta/12 text-pearl" : "border-glass bg-charcoal-2 text-ash hover:text-pearl")}
              >
                {o.name}
                {meta ? <span className="block text-micro text-ash">{meta(o)}</span> : null}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-small text-ash">{a.catalog.form.nothingToChoose}</p>
      )}
      {hint ? <p className="mt-1.5 text-micro text-ash">{hint}</p> : null}
    </fieldset>
  );
}

function Footer({ onClose, onSave, busy, label }: { onClose: () => void; onSave: () => void; busy: boolean; label: string }) {
  const { t } = useAdminT();
  return (
    <>
      <Btn variant="quiet" onClick={onClose}>
        {t.common.cancel}
      </Btn>
      <Btn variant="primary" onClick={onSave} disabled={busy}>
        {busy ? t.common.saving : label}
      </Btn>
    </>
  );
}

/** Cancel and save, with an optional destructive action pinned to the left. */
function FooterWithDelete({ onClose, onSave, busy, label, del }: { onClose: () => void; onSave: () => void; busy: boolean; label: string; del?: ReactNode }) {
  return (
    <>
      {del ? <span className="mr-auto">{del}</span> : null}
      <Footer onClose={onClose} onSave={onSave} busy={busy} label={label} />
    </>
  );
}

/**
 * Delete for good, or hide when it was ever booked: the API answers 409 CATALOG_ITEM_IN_USE with a
 * plain-language reason, which we show with a "Hide instead" action.
 */
function useCatalogDelete({ path, noun, onDone }: { path: string | null; noun: "treatment" | "choice" | "extra"; onDone: () => void }) {
  const { a } = useAdminT();
  const d = a.catalog.del;
  const hiddenFromSite = a.catalog.hiddenFromSite;
  const toast = useToast();
  const [inUse, setInUse] = useState<string | null>(null);
  const [hiding, setHiding] = useState(false);
  const remove = async () => {
    if (!path) return;
    try {
      await api(path, { method: "DELETE", auth: true });
      toast(d.deleted[noun]);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setInUse(e.message);
      else toast(errorMessage(e), "error");
    }
  };
  const hide = async () => {
    if (!path) return;
    setHiding(true);
    try {
      await api(path, { method: "PATCH", auth: true, body: { is_active: false } });
      toast(hiddenFromSite);
      onDone();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setHiding(false);
    }
  };
  const notice = inUse ? (
    <div role="alert" className="petal-sm border border-magenta/50 bg-magenta/[0.07] p-4">
      <p className="text-small text-pearl">{d.cantDelete[noun]}</p>
      <p className="mt-1 text-micro text-ash">{inUse}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn variant="primary" onClick={hide} disabled={hiding}>
          {hiding ? d.hiding : d.hideInstead}
        </Btn>
        <Btn variant="quiet" onClick={() => setInUse(null)}>
          {d.keepShown}
        </Btn>
      </div>
    </div>
  ) : null;
  return { remove, notice };
}

/* ------------------------------------------------------------------ treatment */

type ServiceForm = {
  name: string;
  discipline: Discipline;
  service_category: ServiceCategory;
  base_price_minor: number;
  base_duration_mins: string;
  sterilization_buffer_mins: string;
  deposit_percentage: string;
  required_skill_code: string;
  required_resource_type: RoomType | "";
  required_waiver_code: string;
  has_precheckout_safety_gate: boolean;
  requires_id_verification: boolean;
  is_active: boolean;
  allowed_addon_ids: string[];
};

const serviceForm = (s: AdminService | null): ServiceForm => ({
  name: s?.name ?? "",
  discipline: s?.discipline ?? "NAILS",
  service_category: s?.service_category ?? "STANDARD_TREATMENT",
  base_price_minor: s?.base_price_minor ?? 0,
  base_duration_mins: String(s?.base_duration_mins ?? 60),
  sterilization_buffer_mins: String(s?.sterilization_buffer_mins ?? 10),
  deposit_percentage: String(s?.deposit_percentage ?? 100),
  required_skill_code: s?.required_skill_code ?? "",
  required_resource_type: s?.required_resource_type ?? "",
  required_waiver_code: s?.required_waiver_code ?? "",
  has_precheckout_safety_gate: s?.has_precheckout_safety_gate ?? false,
  requires_id_verification: s?.requires_id_verification ?? false,
  is_active: s?.is_active ?? true,
  allowed_addon_ids: s?.allowed_addon_ids ?? [],
});

const servicePayload = (f: ServiceForm) => ({
  name: f.name.trim(),
  discipline: f.discipline,
  service_category: f.service_category,
  base_price_minor: f.base_price_minor,
  base_duration_mins: Number(f.base_duration_mins),
  sterilization_buffer_mins: Number(f.sterilization_buffer_mins || 0),
  deposit_percentage: Number(f.deposit_percentage || 0),
  required_skill_code: f.required_skill_code.trim().toUpperCase(),
  required_resource_type: f.required_resource_type || null,
  required_waiver_code: f.required_waiver_code || null,
  has_precheckout_safety_gate: f.has_precheckout_safety_gate,
  requires_id_verification: f.requires_id_verification,
  is_active: f.is_active,
  allowed_addon_ids: f.allowed_addon_ids,
});

/** New treatments and packages start from the studio's default deposit (Settings, Deposits and no-shows). */
function useDefaultDeposit(isNew: boolean, apply: (pct: string) => void) {
  useEffect(() => {
    if (!isNew) return;
    let live = true;
    api<{ default_deposit_percentage: number }>(`/admin/studio-settings/${STUDIO_LOCATION_ID}`, { auth: true, cache: "no-store" })
      .then((s) => live && apply(String(s.default_deposit_percentage)))
      .catch(() => undefined); // Without the settings permission, keep 100%.
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);
}

/** A treatment with its visit rules (sent by the API when it has them). */
type RuledService = AdminService & { requires_service_ids?: string[]; excludes_service_ids?: string[] };
type VisitRules = { requires: string[]; excludes: string[] };
const rulesOf = (s: RuledService | null): VisitRules => ({ requires: s?.requires_service_ids ?? [], excludes: s?.excludes_service_ids ?? [] });

export function TreatmentSheet({
  open,
  service,
  services = [],
  addons,
  groups = [],
  skills,
  waivers,
  onClose,
  onSaved,
}: {
  open: boolean;
  service: AdminService | null;
  services?: AdminService[];
  addons: AdminChoice[];
  groups?: AdminOptionGroup[];
  skills: string[];
  waivers: { code: string; title: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  return open ? <TreatmentForm key={service?.id ?? "new"} service={service} services={services} addons={addons} groups={groups} skills={skills} waivers={waivers} onClose={onClose} onSaved={onSaved} /> : <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
}

function TreatmentForm({ service, services, addons, groups, skills, waivers, onClose, onSaved }: { service: RuledService | null; services: AdminService[]; addons: AdminChoice[]; groups: AdminOptionGroup[]; skills: string[]; waivers: { code: string; title: string }[]; onClose: () => void; onSaved: () => void }) {
  const { a, t } = useAdminT();
  const m = a.catalog;
  const c = m.treatment;
  const toast = useToast();
  const [f, setF] = useState<ServiceForm>(() => serviceForm(service));
  const lineOpts = useLineOptions([service?.discipline]);
  useDefaultDeposit(!service, (pct) => setF((x) => (x.deposit_percentage === "100" ? { ...x, deposit_percentage: pct } : x)));
  const [rules, setRules] = useState<VisitRules>(() => rulesOf(service));
  const others = services.filter((s) => s.id !== service?.id && (s.is_active || rules.requires.includes(s.id) || rules.excludes.includes(s.id)));
  const del = useCatalogDelete({
    path: service ? `/admin/services/${service.id}` : null,
    noun: "treatment",
    onDone: () => {
      onSaved();
      onClose();
    },
  });
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = <K extends keyof ServiceForm>(k: K, v: ServiceForm[K]) => setF((x) => ({ ...x, [k]: v }));

  const mins = Number(f.base_duration_mins);
  const errors = {
    name: !f.name.trim() ? c.nameRequired : null,
    minutes: !(mins >= 5 && mins <= 600) ? c.minutesRange : null,
    reset: Number(f.sterilization_buffer_mins || 0) > 180 ? c.max180 : null,
    deposit: Number(f.deposit_percentage || 0) > 100 ? m.form.max100pct : null,
    skill: !f.required_skill_code.trim() ? c.skillRequired : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const save = async () => {
    setTried(true);
    if (!valid) return;
    setBusy(true);
    try {
      const payload = servicePayload(f);
      const rulesChanged = JSON.stringify(rules) !== JSON.stringify(rulesOf(service));
      let id = service?.id ?? null;
      if (service) {
        const body = diff(servicePayload(serviceForm(service)), payload);
        if (!Object.keys(body).length && !rulesChanged) return onClose();
        if (Object.keys(body).length) await api(`/admin/services/${service.id}`, { method: "PATCH", auth: true, body });
      } else {
        id = (await api<{ id: string }>("/admin/services", { method: "POST", auth: true, body: { ...payload, sku_code: codeFrom(f.name) } })).id;
      }
      if (rulesChanged && id) {
        await api(`/admin/services/${id}/visit-rules`, {
          method: "PUT",
          auth: true,
          body: { requires_service_ids: rules.requires, excludes_service_ids: rules.excludes },
        });
      }
      toast(service ? m.form.saved : c.added);
      onSaved();
      onClose();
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
      title={service ? service.name : m.add.treatments}
      description={service ? service.sku_code : c.newDescription}
      footer={
        <FooterWithDelete
          onClose={onClose}
          onSave={save}
          busy={busy}
          label={service ? t.common.saveChanges : m.add.treatments}
          del={
            service ? (
              <ConfirmButton onConfirm={del.remove} confirmLabel={m.form.deleteForGood}>
                {c.deleteTreatment}
              </ConfirmButton>
            ) : null
          }
        />
      }
    >
      {del.notice}
      <Field label={m.form.name} error={show("name")}>
        <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={c.namePlaceholder} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={c.type}>
          <Select value={f.discipline} onChange={(e) => set("discipline", e.target.value as Discipline)}>
            {lineOpts.options.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={c.category} hint={f.service_category === "INFILL" ? c.infillHint : undefined}>
          <Select value={f.service_category} onChange={(e) => set("service_category", e.target.value as ServiceCategory)}>
            {SERVICE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {m.category[cat] ?? cat}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={m.form.price}>
          <MoneyInput valueMinor={f.base_price_minor} onChange={(m) => set("base_price_minor", m)} />
        </Field>
        <Field label={m.form.deposit} hint={c.depositHint} error={show("deposit")}>
          <div className="relative">
            <Input inputMode="numeric" value={f.deposit_percentage} onChange={(e) => set("deposit_percentage", intInput(e.target.value))} className="pr-10" />
            <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-micro text-ash">%</span>
          </div>
        </Field>
        <Field label={m.form.minutes} error={show("minutes")}>
          <Input inputMode="numeric" value={f.base_duration_mins} onChange={(e) => set("base_duration_mins", intInput(e.target.value))} />
        </Field>
        <Field label={m.form.reset} hint={c.resetHint} error={show("reset")}>
          <Input inputMode="numeric" value={f.sterilization_buffer_mins} onChange={(e) => set("sterilization_buffer_mins", intInput(e.target.value))} />
        </Field>
        <Field label={m.form.skill} hint={c.skillHint} error={show("skill")}>
          <Input list="nl-skill-codes" value={f.required_skill_code} onChange={(e) => set("required_skill_code", e.target.value.toUpperCase().replace(/\s+/g, "_"))} placeholder="NAIL_TECH" />
          <datalist id="nl-skill-codes">
            {skills.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field label={m.form.room}>
          <Select value={f.required_resource_type} onChange={(e) => set("required_resource_type", e.target.value as RoomType | "")}>
            <option value="">{m.form.anyRoom}</option>
            {ROOMS.map((r) => (
              <option key={r} value={r}>
                {m.room[r] ?? r}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={c.consent} hint={c.consentHint}>
        <Select value={f.required_waiver_code} onChange={(e) => set("required_waiver_code", e.target.value)}>
          <option value="">{c.noConsent}</option>
          {waivers.map((w) => (
            <option key={w.code} value={w.code}>
              {w.title}
            </option>
          ))}
          {f.required_waiver_code && !waivers.some((w) => w.code === f.required_waiver_code) ? <option value={f.required_waiver_code}>{f.required_waiver_code}</option> : null}
        </Select>
      </Field>
      <div className="divide-y divide-glass border-y border-glass">
        <div className="py-2">
          <Toggle checked={f.has_precheckout_safety_gate} onChange={(v) => set("has_precheckout_safety_gate", v)} label={c.health} hint={c.healthHint} />
        </div>
        <div className="py-2">
          <Toggle checked={f.requires_id_verification} onChange={(v) => set("requires_id_verification", v)} label={m.form.photoId} hint={c.photoIdHint} />
        </div>
        <div className="py-2">
          <Toggle checked={f.is_active} onChange={(v) => set("is_active", v)} label={m.form.active} hint={m.form.activeHint} />
        </div>
      </div>
      <ChoicesOffered groups={groups} addons={addons} value={f.allowed_addon_ids} onChange={(ids) => set("allowed_addon_ids", ids)} />
      <section aria-labelledby="visit-rules-title" className="space-y-4 border-t border-glass pt-5">
        <div>
          <h3 id="visit-rules-title" className="text-small text-pearl">
            {c.visitTitle}
          </h3>
          <p className="mt-0.5 text-micro text-ash">{c.visitHint}</p>
        </div>
        <MultiPick
          label={c.mustWith}
          hint={c.mustWithHint}
          options={others}
          value={rules.requires}
          onChange={(ids) => setRules((r) => ({ requires: ids, excludes: r.excludes.filter((x) => !ids.includes(x)) }))}
          meta={(s) => lineOpts.label(s.discipline)}
        />
        <MultiPick
          label={c.cantWith}
          hint={c.cantWithHint}
          options={others}
          value={rules.excludes}
          onChange={(ids) => setRules((r) => ({ excludes: ids, requires: r.requires.filter((x) => !ids.includes(x)) }))}
          meta={(s) => lineOpts.label(s.discipline)}
        />
      </section>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ add-on */

type AddonForm = {
  name: string;
  price_minor: number;
  additional_duration_mins: string;
  additional_buffer_mins: string;
  max_quantity: string;
  requires_id_verification: boolean;
  is_active: boolean;
  group_id: string;
  description: string;
  image_url: string | null;
  display_order: string;
  requires_addon_ids: string[];
  excludes_addon_ids: string[];
};
const addonForm = (a: AdminChoice | null, defaults?: { group_id?: string | null; display_order?: number }): AddonForm => ({
  name: a?.name ?? "",
  group_id: (a ? a.group_id : defaults?.group_id) ?? "",
  description: a?.description ?? "",
  image_url: a?.image_url ?? null,
  display_order: String(a?.display_order ?? defaults?.display_order ?? 1),
  price_minor: a?.price_minor ?? 0,
  additional_duration_mins: String(a?.additional_duration_mins ?? 0),
  additional_buffer_mins: String(a?.additional_buffer_mins ?? 0),
  max_quantity: String(a?.max_quantity ?? 1),
  requires_id_verification: a?.requires_id_verification ?? false,
  is_active: a?.is_active ?? true,
  requires_addon_ids: a?.requires_addon_ids ?? [],
  excludes_addon_ids: a?.excludes_addon_ids ?? [],
});
const addonPayload = (f: AddonForm) => ({
  name: f.name.trim(),
  price_minor: f.price_minor,
  additional_duration_mins: Number(f.additional_duration_mins || 0),
  additional_buffer_mins: Number(f.additional_buffer_mins || 0),
  max_quantity: Math.max(1, Number(f.max_quantity || 1)),
  requires_id_verification: f.requires_id_verification,
  is_active: f.is_active,
  group_id: f.group_id || null,
  description: f.description.trim() || null,
  image_url: f.image_url,
  display_order: Math.max(1, Number(f.display_order || 1)),
  requires_addon_ids: f.requires_addon_ids,
  excludes_addon_ids: f.excludes_addon_ids,
});

/**
 * One sheet for both: a choice inside an option group (shape, length, design...) or an ungrouped extra.
 * `groupId` preselects the group when adding from the Options tab.
 */
export function AddonSheet({
  open,
  addon,
  groups = [],
  addons = [],
  groupId = null,
  onClose,
  onSaved,
}: {
  open: boolean;
  addon: AdminChoice | null;
  groups?: AdminOptionGroup[];
  addons?: AdminChoice[];
  groupId?: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return open ? <AddonFormSheet key={addon?.id ?? `new-${groupId ?? ""}`} addon={addon} groups={groups} addons={addons} groupId={groupId} onClose={onClose} onSaved={onSaved} /> : <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
}

function AddonFormSheet({ addon, groups, addons, groupId, onClose, onSaved }: { addon: AdminChoice | null; groups: AdminOptionGroup[]; addons: AdminChoice[]; groupId: string | null; onClose: () => void; onSaved: () => void }) {
  const { a, t } = useAdminT();
  const m = a.catalog;
  const c = m.addon;
  const toast = useToast();
  const nextOrder = (gid: string | null) => Math.max(0, ...choicesIn(addons, gid).map((a) => a.display_order ?? 0)) + 1;
  const [f, setF] = useState<AddonForm>(() => addonForm(addon, { group_id: groupId, display_order: nextOrder(groupId) }));
  const group = groups.find((g) => g.id === f.group_id) ?? null;
  const isChoice = Boolean(group);
  const noun = isChoice ? ("choice" as const) : ("extra" as const);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = <K extends keyof AddonForm>(k: K, v: AddonForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const del = useCatalogDelete({
    path: addon ? `/admin/addons/${addon.id}` : null,
    noun,
    onDone: () => {
      onSaved();
      onClose();
    },
  });
  const errors = {
    name: !f.name.trim() ? c.nameRequired[noun] : null,
    minutes: Number(f.additional_duration_mins || 0) > 240 ? c.max240 : null,
    buffer: Number(f.additional_buffer_mins || 0) > 60 ? c.max60 : null,
    qty: Number(f.max_quantity || 1) > 10 ? c.max10 : null,
    description: f.description.length > 255 ? m.group.max255 : null,
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    try {
      // A pick-one choice is always booked once.
      const payload = { ...addonPayload(f), ...(group?.selection_mode === "SINGLE" ? { max_quantity: 1 } : {}) };
      if (addon) {
        const body = diff(addonPayload(addonForm(addon)), payload);
        if (!Object.keys(body).length) return onClose();
        await api(`/admin/addons/${addon.id}`, { method: "PATCH", auth: true, body });
        toast(m.form.saved);
      } else {
        await api("/admin/addons", { method: "POST", auth: true, body: { ...payload, code: codeFrom(f.name) } });
        toast(isChoice ? c.choiceAdded : c.extraAdded);
      }
      onSaved();
      onClose();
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
      title={addon ? addon.name : isChoice ? c.addChoiceTo({ group: group!.name }) : c.addExtra}
      description={isChoice ? c.choiceDescription({ group: group!.name, mode: group!.selection_mode, required: group!.is_required }) : c.extraDescription}
      footer={
        <FooterWithDelete
          onClose={onClose}
          onSave={save}
          busy={busy}
          label={addon ? t.common.saveChanges : isChoice ? c.addChoiceBtn : c.addExtraBtn}
          del={
            addon ? (
              <ConfirmButton onConfirm={del.remove} confirmLabel={m.form.deleteForGood}>
                {isChoice ? c.deleteChoice : c.deleteExtra}
              </ConfirmButton>
            ) : null
          }
        />
      }
    >
      {del.notice}
      <Field label={m.form.name} error={show("name")}>
        <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={isChoice ? c.placeholderChoice : c.placeholderExtra} />
      </Field>
      <Field label={c.group} hint={c.groupHint}>
        <Select
          value={f.group_id}
          onChange={(e) => {
            const gid = e.target.value;
            setF((x) => ({ ...x, group_id: gid, display_order: addon ? x.display_order : String(nextOrder(gid || null)) }));
          }}
        >
          <option value="">{c.noGroup}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={c.shortDescription} hint={c.shortDescriptionHint} error={show("description")}>
        <Input value={f.description} onChange={(e) => set("description", e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={isChoice ? c.priceOnTop : m.form.price} hint={isChoice ? c.priceOnTopHint : undefined}>
          <MoneyInput valueMinor={f.price_minor} onChange={(m) => set("price_minor", m)} />
        </Field>
        <Field label={c.extraMinutes} error={show("minutes")}>
          <Input inputMode="numeric" value={f.additional_duration_mins} onChange={(e) => set("additional_duration_mins", intInput(e.target.value))} />
        </Field>
        {group?.selection_mode !== "SINGLE" ? (
          <Field label={c.mostPerBooking} hint={c.mostHint} error={show("qty")}>
            <Input inputMode="numeric" value={f.max_quantity} onChange={(e) => set("max_quantity", intInput(e.target.value))} />
          </Field>
        ) : null}
        <Field label={m.form.order} hint={m.form.orderHint}>
          <Input inputMode="numeric" value={f.display_order} onChange={(e) => set("display_order", intInput(e.target.value))} />
        </Field>
        <Field label={c.extraReset} error={show("buffer")}>
          <Input inputMode="numeric" value={f.additional_buffer_mins} onChange={(e) => set("additional_buffer_mins", intInput(e.target.value))} />
        </Field>
      </div>
      <ChoicePhoto value={f.image_url} onChange={(url) => set("image_url", url)} />
      <section aria-labelledby="choice-rules-title" className="space-y-4 border-t border-glass pt-5">
        <div>
          <h3 id="choice-rules-title" className="text-small text-pearl">
            {c.goesWith}
          </h3>
          <p className="mt-0.5 text-micro text-ash">{c.goesWithHint}</p>
        </div>
        <ChoiceRulePick
          label={c.needsOne}
          hint={c.needsOneHint}
          groups={groups}
          addons={addons}
          exclude={addon ? [addon.id] : []}
          value={f.requires_addon_ids}
          onChange={(ids) => setF((x) => ({ ...x, requires_addon_ids: ids, excludes_addon_ids: x.excludes_addon_ids.filter((i) => !ids.includes(i)) }))}
        />
        <ChoiceRulePick
          label={c.cantCombine}
          hint={c.cantCombineHint}
          groups={groups}
          addons={addons}
          exclude={addon ? [addon.id] : []}
          value={f.excludes_addon_ids}
          onChange={(ids) => setF((x) => ({ ...x, excludes_addon_ids: ids, requires_addon_ids: x.requires_addon_ids.filter((i) => !ids.includes(i)) }))}
        />
      </section>
      <div className="divide-y divide-glass border-y border-glass">
        <div className="py-2">
          <Toggle checked={f.requires_id_verification} onChange={(v) => set("requires_id_verification", v)} label={m.form.photoId} />
        </div>
        <div className="py-2">
          <Toggle checked={f.is_active} onChange={(v) => set("is_active", v)} label={m.form.shownOnSite} hint={c.shownHint} />
        </div>
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ package */

type PackageForm = {
  name: string;
  description: string;
  primary_discipline: Discipline;
  included_service_ids: string[];
  package_price_minor: number;
  package_duration_mins: string;
  sterilization_buffer_mins: string;
  deposit_percentage: string;
  required_skill_code: string;
  required_resource_type: RoomType | "";
  allowed_addon_ids: string[];
  is_active: boolean;
};
const packageForm = (p: AdminPackage | null): PackageForm => ({
  name: p?.name ?? "",
  description: p?.description ?? "",
  primary_discipline: p?.primary_discipline ?? "NAILS",
  included_service_ids: p?.included_service_ids ?? [],
  package_price_minor: p?.package_price_minor ?? 0,
  package_duration_mins: String(p?.package_duration_mins ?? 90),
  sterilization_buffer_mins: String(p?.sterilization_buffer_mins ?? 15),
  deposit_percentage: String(p?.deposit_percentage ?? 100),
  required_skill_code: p?.required_skill_code ?? "",
  required_resource_type: p?.required_resource_type ?? "",
  allowed_addon_ids: p?.allowed_addon_ids ?? [],
  is_active: p?.is_active ?? true,
});

export function PackageSheet({ open, pkg, services, addons, skills, onClose, onSaved }: { open: boolean; pkg: AdminPackage | null; services: AdminService[]; addons: AdminAddon[]; skills: string[]; onClose: () => void; onSaved: () => void }) {
  return open ? <PackageFormSheet key={pkg?.id ?? "new"} pkg={pkg} services={services} addons={addons} skills={skills} onClose={onClose} onSaved={onSaved} /> : <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
}

function PackageFormSheet({ pkg, services, addons, skills, onClose, onSaved }: { pkg: AdminPackage | null; services: AdminService[]; addons: AdminAddon[]; skills: string[]; onClose: () => void; onSaved: () => void }) {
  const { a, t } = useAdminT();
  const m = a.catalog;
  const c = m.package;
  const toast = useToast();
  const [f, setF] = useState<PackageForm>(() => packageForm(pkg));
  const lineOpts = useLineOptions([pkg?.primary_discipline]);
  useDefaultDeposit(!pkg, (pct) => setF((x) => (x.deposit_percentage === "100" ? { ...x, deposit_percentage: pct } : x)));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = <K extends keyof PackageForm>(k: K, v: PackageForm[K]) => setF((x) => ({ ...x, [k]: v }));

  const included = services.filter((s) => f.included_service_ids.includes(s.id));
  const separatePrice = included.reduce((n, s) => n + s.base_price_minor, 0);
  const separateMins = included.reduce((n, s) => n + s.base_duration_mins, 0);
  const mins = Number(f.package_duration_mins);

  const pickServices = (ids: string[]) => {
    setF((x) => {
      const next = { ...x, included_service_ids: ids };
      const first = services.find((s) => s.id === ids[0]);
      if (first && !x.required_skill_code) {
        next.required_skill_code = first.required_skill_code;
        next.primary_discipline = first.discipline;
        next.required_resource_type = first.required_resource_type ?? "";
      }
      return next;
    });
  };

  const errors = {
    name: !f.name.trim() ? c.nameRequired : null,
    services: !f.included_service_ids.length ? c.servicesRequired : null,
    minutes: !(mins >= 10 && mins <= 720) ? c.minutesRange : null,
    skill: !f.required_skill_code.trim() ? c.skillRequired : null,
    deposit: Number(f.deposit_percentage || 0) > 100 ? m.form.max100pct : null,
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    try {
      const body = {
        package_code: pkg?.package_code ?? codeFrom(f.name),
        name: f.name.trim(),
        description: f.description.trim(),
        primary_discipline: f.primary_discipline,
        required_skill_code: f.required_skill_code.trim().toUpperCase(),
        required_resource_type: f.required_resource_type || null,
        included_service_ids: f.included_service_ids,
        package_price_minor: f.package_price_minor,
        min_deposit_minor: pkg?.min_deposit_minor ?? 0,
        deposit_percentage: Number(f.deposit_percentage || 0),
        package_duration_mins: mins,
        sterilization_buffer_mins: Number(f.sterilization_buffer_mins || 0),
        allowed_addon_ids: f.allowed_addon_ids,
        is_active: f.is_active,
      };
      if (pkg) {
        await api(`/admin/packages/${pkg.id}`, { method: "PUT", auth: true, body });
        toast(m.form.saved);
      } else {
        await api("/admin/packages", { method: "POST", auth: true, body });
        toast(c.added);
      }
      onSaved();
      onClose();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={pkg ? pkg.name : m.add.packages} description={pkg ? pkg.package_code : c.newDescription} footer={<Footer onClose={onClose} onSave={save} busy={busy} label={pkg ? t.common.saveChanges : m.add.packages} />}>
      <Field label={m.form.name} error={show("name")}>
        <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={c.namePlaceholder} />
      </Field>
      <Field label={m.form.description}>
        <Textarea rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} />
      </Field>
      <div>
        <MultiPick
          label={c.included}
          options={services.filter((s) => s.is_active || f.included_service_ids.includes(s.id))}
          value={f.included_service_ids}
          onChange={pickServices}
          meta={(s) => `${fcfa(s.base_price_minor)}, ${minutes(s.base_duration_mins)}`}
        />
        {show("services") ? <p className="mt-1.5 text-micro text-magenta">{errors.services}</p> : null}
        {included.length ? (
          <p className="mt-2 text-micro text-ash">
            {c.separately({ price: fcfa(separatePrice), time: minutes(separateMins) })}
          </p>
        ) : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={c.price}>
          <MoneyInput valueMinor={f.package_price_minor} onChange={(m) => set("package_price_minor", m)} />
        </Field>
        <Field label={m.form.deposit} error={show("deposit")}>
          <div className="relative">
            <Input inputMode="numeric" value={f.deposit_percentage} onChange={(e) => set("deposit_percentage", intInput(e.target.value))} className="pr-10" />
            <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-micro text-ash">%</span>
          </div>
        </Field>
        <Field label={m.form.minutes} error={show("minutes")}>
          <Input inputMode="numeric" value={f.package_duration_mins} onChange={(e) => set("package_duration_mins", intInput(e.target.value))} />
        </Field>
        <Field label={m.form.reset}>
          <Input inputMode="numeric" value={f.sterilization_buffer_mins} onChange={(e) => set("sterilization_buffer_mins", intInput(e.target.value))} />
        </Field>
        <Field label={c.mainType}>
          <Select value={f.primary_discipline} onChange={(e) => set("primary_discipline", e.target.value as Discipline)}>
            {lineOpts.options.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={m.form.room}>
          <Select value={f.required_resource_type} onChange={(e) => set("required_resource_type", e.target.value as RoomType | "")}>
            <option value="">{m.form.anyRoom}</option>
            {ROOMS.map((r) => (
              <option key={r} value={r}>
                {m.room[r] ?? r}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={m.form.skill} error={show("skill")}>
        <Input list="nl-skill-codes-pkg" value={f.required_skill_code} onChange={(e) => set("required_skill_code", e.target.value.toUpperCase().replace(/\s+/g, "_"))} placeholder="NAIL_TECH" />
        <datalist id="nl-skill-codes-pkg">
          {skills.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </Field>
      <MultiPick label={c.addons} options={addons.filter((a) => a.is_active || f.allowed_addon_ids.includes(a.id))} value={f.allowed_addon_ids} onChange={(ids) => set("allowed_addon_ids", ids)} meta={(a) => fcfa(a.price_minor)} />
      <div className="border-y border-glass py-2">
        <Toggle checked={f.is_active} onChange={(v) => set("is_active", v)} label={c.active} hint={c.activeHint} />
      </div>
    </Sheet>
  );
}
