"use client";

import clsx from "clsx";
import { useRef, useState } from "react";

import { Badge, Btn, ConfirmButton, DataList, EmptyState, Field, Input, Sheet, Textarea, Toggle, errorMessage, useToast } from "@/components/admin/kit";
import { ApiError, api, mediaUrl, putPresigned } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import { codeFrom, type AdminAddon, type AdminService } from "./shared";

/* ------------------------------------------------------------------ types (local to the treatments screen) */

/** An add-on with the option fields: a "choice" inside a group, or an ungrouped extra. */
export type AdminChoice = AdminAddon & {
  group_id?: string | null;
  image_url?: string | null;
  description?: string | null;
  display_order?: number;
  /** Choice rules: needs at least one of these; can't be combined with these (checked both ways). */
  requires_addon_ids?: string[];
  excludes_addon_ids?: string[];
};

export type AdminOptionGroup = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  selection_mode: "SINGLE" | "MULTI";
  is_required: boolean;
  display_order: number;
  is_active: boolean;
};

const byOrder = <T extends { display_order?: number; name: string }>(a: T, b: T) => (a.display_order ?? 0) - (b.display_order ?? 0) || a.name.localeCompare(b.name);

export const sortGroups = (groups: AdminOptionGroup[]) => [...groups].sort(byOrder);
export const choicesIn = (addons: AdminChoice[], groupId: string | null) => addons.filter((a) => (a.group_id ?? null) === groupId).sort(byOrder);

/* ------------------------------------------------------------------ the Options tab */

export function OptionsBoard({
  groups,
  addons,
  services,
  onEditGroup,
  onAddGroup,
  onEditChoice,
  onAddChoice,
  onToggleChoice,
}: {
  groups: AdminOptionGroup[];
  addons: AdminChoice[];
  services: AdminService[];
  onEditGroup: (id: string) => void;
  onAddGroup: () => void;
  onEditChoice: (id: string) => void;
  onAddChoice: (groupId: string) => void;
  onToggleChoice: (id: string, active: boolean) => void;
}) {
  const m = useAdminT().a.catalog;
  if (!groups.length) {
    return (
      <EmptyState
        title={m.board.emptyTitle}
        body={m.board.emptyBody}
        action={
          <Btn variant="primary" onClick={onAddGroup}>
            {m.add.options}
          </Btn>
        }
      />
    );
  }
  return (
    <div className="space-y-8">
      {sortGroups(groups).map((g) => {
        const choices = choicesIn(addons, g.id);
        const offeredWith = services.filter((s) => choices.some((c) => s.allowed_addon_ids.includes(c.id))).length;
        return (
          <section key={g.id} aria-labelledby={`grp-${g.id}`} className={clsx("border-b border-glass pb-8 last:border-b-0 last:pb-0", !g.is_active && "opacity-70")}>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 id={`grp-${g.id}`} className="font-display text-xl">
                    {g.name}
                  </h3>
                  <Badge>{m.selection[g.selection_mode]}</Badge>
                  {g.is_required ? <Badge tone="attention">{m.board.mustChoose}</Badge> : null}
                  {!g.is_active ? <Badge tone="negative">{m.hidden}</Badge> : null}
                </div>
                {g.description ? <p className="mt-1 text-small text-ash">{g.description}</p> : null}
                <p className="mt-1 text-micro text-ash">
                  {offeredWith ? m.board.offeredWith({ n: offeredWith }) : m.board.notOffered}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Btn onClick={() => onEditGroup(g.id)}>{m.board.editGroup}</Btn>
                <Btn onClick={() => onAddChoice(g.id)}>{m.board.addChoice}</Btn>
              </div>
            </div>
            <DataList
              rows={choices}
              rowKey={(a) => a.id}
              onRowClick={(a) => onEditChoice(a.id)}
              empty={<p className="petal-sm border border-dashed border-glass px-4 py-5 text-small text-ash">{m.board.noChoices}</p>}
              columns={[
                {
                  key: "name",
                  header: m.cols.choice,
                  cell: (a) => (
                    <span className="flex items-center gap-3">
                      <Thumb src={a.image_url} name={a.name} />
                      <span>
                        <span className="font-medium">{a.name}</span>
                        {a.description ? <span className="block text-micro text-ash">{a.description}</span> : null}
                      </span>
                    </span>
                  ),
                },
                { key: "price", header: m.cols.price, cell: (a) => <span className="whitespace-nowrap tabular-nums">{a.price_minor ? `+${fcfa(a.price_minor)}` : m.included}</span> },
                { key: "time", header: m.cols.extraTime, cell: (a) => <span className="tabular-nums">{a.additional_duration_mins ? `+${a.additional_duration_mins} min` : m.none}</span> },
                ...(g.selection_mode === "MULTI" ? [{ key: "qty", header: m.cols.mostPerBooking, mobileHidden: true, cell: (a: AdminChoice) => <span className="tabular-nums">{a.max_quantity}</span> }] : []),
                {
                  key: "active",
                  header: m.cols.onSite,
                  cell: (a) => (
                    <span className="inline-block min-w-28" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <Toggle checked={a.is_active} onChange={(v) => onToggleChoice(a.id, v)} label={a.is_active ? m.shown : m.hidden} />
                    </span>
                  ),
                },
              ]}
            />
          </section>
        );
      })}
    </div>
  );
}

function Thumb({ src, name }: { src?: string | null; name: string }) {
  const url = mediaUrl(src);
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className="petal-sm size-10 shrink-0 object-cover" />
  ) : (
    <span aria-hidden className="petal-sm flex size-10 shrink-0 items-center justify-center bg-charcoal-2 font-display text-rose/70">
      {name.slice(0, 1)}
    </span>
  );
}

/* ------------------------------------------------------------------ group sheet */

type GroupForm = { name: string; description: string; selection_mode: "SINGLE" | "MULTI"; is_required: boolean; display_order: string; is_active: boolean };

export function GroupSheet({ open, group, nextOrder, choiceCount, onClose, onSaved }: { open: boolean; group: AdminOptionGroup | null; nextOrder: number; choiceCount: number; onClose: () => void; onSaved: () => void }) {
  return open ? <GroupFormSheet key={group?.id ?? "new"} group={group} nextOrder={nextOrder} choiceCount={choiceCount} onClose={onClose} onSaved={onSaved} /> : <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
}

function GroupFormSheet({ group, nextOrder, choiceCount, onClose, onSaved }: { group: AdminOptionGroup | null; nextOrder: number; choiceCount: number; onClose: () => void; onSaved: () => void }) {
  const { a, t } = useAdminT();
  const m = a.catalog;
  const g = m.group;
  const toast = useToast();
  const [f, setF] = useState<GroupForm>(() => ({
    name: group?.name ?? "",
    description: group?.description ?? "",
    selection_mode: group?.selection_mode ?? "SINGLE",
    is_required: group?.is_required ?? false,
    display_order: String(group?.display_order ?? nextOrder),
    is_active: group?.is_active ?? true,
  }));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = <K extends keyof GroupForm>(k: K, v: GroupForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const order = Number(f.display_order || 0);
  const errors = {
    name: !f.name.trim() ? g.nameRequired : f.name.trim().length > 80 ? g.max80 : null,
    order: !(order >= 1 && order <= 999) ? g.orderRange : null,
    description: f.description.length > 255 ? g.max255 : null,
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    const body = {
      name: f.name.trim(),
      description: f.description.trim() || null,
      selection_mode: f.selection_mode,
      is_required: f.is_required,
      display_order: order,
      is_active: f.is_active,
    };
    try {
      if (group) {
        await api(`/admin/addon-groups/${group.id}`, { method: "PATCH", auth: true, body });
        toast(g.saved);
      } else {
        await api("/admin/addon-groups", { method: "POST", auth: true, body: { ...body, code: codeFrom(f.name) } });
        toast(g.added);
      }
      onSaved();
      onClose();
    } catch (e) {
      toast(e instanceof ApiError && e.status === 409 ? g.duplicate : errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!group) return;
    try {
      await api(`/admin/addon-groups/${group.id}`, { method: "DELETE", auth: true });
      toast(g.deleted);
      onSaved();
      onClose();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={group ? group.name : m.add.options}
      description={group ? g.editDescription : g.newDescription}
      footer={
        <>
          {group ? (
            <span className="mr-auto">
              <ConfirmButton onConfirm={remove} confirmLabel={m.form.deleteForGood}>
                {g.deleteGroup}
              </ConfirmButton>
            </span>
          ) : null}
          <Btn variant="quiet" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={busy}>
            {busy ? t.common.saving : group ? t.common.saveChanges : g.addGroup}
          </Btn>
        </>
      }
    >
      <Field label={m.form.name} hint={g.nameHint} error={show("name")}>
        <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={g.namePlaceholder} />
      </Field>
      <Field label={g.note} hint={g.noteHint} error={show("description")}>
        <Textarea rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 block text-small text-ash">{g.howChoose}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["SINGLE", "MULTI"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={f.selection_mode === mode}
              onClick={() => set("selection_mode", mode)}
              className={clsx("petal-sm border px-3.5 py-3 text-left transition-colors", f.selection_mode === mode ? "border-magenta bg-magenta/12 text-pearl" : "border-glass bg-charcoal-2 text-ash hover:text-pearl")}
            >
              <span className="block text-small">{m.selection[mode]}</span>
              <span className="block text-micro text-ash">{mode === "SINGLE" ? g.singleHint : g.multiHint}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <Field label={g.order} hint={m.form.orderHint} error={show("order")}>
        <Input inputMode="numeric" value={f.display_order} onChange={(e) => set("display_order", e.target.value.replace(/\D/g, ""))} className="max-w-32" />
      </Field>
      <div className="divide-y divide-glass border-y border-glass">
        <div className="py-2">
          <Toggle checked={f.is_required} onChange={(v) => set("is_required", v)} label={g.requiredLabel} hint={g.requiredHint} />
        </div>
        <div className="py-2">
          <Toggle checked={f.is_active} onChange={(v) => set("is_active", v)} label={m.form.shownOnSite} hint={g.activeHint} />
        </div>
      </div>
      {group && choiceCount ? (
        <p className="text-micro text-ash">
          {g.deleteKeeps({ n: choiceCount })}
        </p>
      ) : null}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ design photo for a choice */

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_BYTES = 8 * 1024 * 1024;

/** Upload a design photo: upload-url, PUT to storage, then hand back the media_url to save on the choice. */
export function ChoicePhoto({ value, onChange, label, hint }: { value: string | null; onChange: (url: string | null) => void; label?: string; hint?: string }) {
  const { a, t } = useAdminT();
  const p = a.catalog.photo;
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const shown = preview ?? mediaUrl(value);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    if (!PHOTO_TYPES.includes(file.type)) return setProblem(p.badType);
    if (file.size > MAX_BYTES) return setProblem(p.tooBig({ mb: (file.size / 1024 / 1024).toFixed(1) }));
    const local = URL.createObjectURL(file);
    setPreview(local);
    setBusy(true);
    try {
      const up = await api<{ upload_url: string; media_url: string }>("/admin/addons/image-upload-url", { method: "POST", auth: true, body: { filename: file.name.slice(-200) || "design", content_type: file.type } });
      await putPresigned(up.upload_url, file, file.type);
      onChange(up.media_url);
    } catch (e) {
      setPreview(null);
      toast(p.uploadFailed({ error: errorMessage(e) }), "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-small text-ash">{label ?? p.label}</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="petal-sm relative flex aspect-[4/5] w-24 shrink-0 items-center justify-center overflow-hidden border border-dashed border-glass-strong bg-charcoal-2 text-micro text-ash hover:border-magenta"
          aria-label={shown ? p.replaceAria : p.uploadAria}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="" className={clsx("absolute inset-0 size-full object-cover", busy && "opacity-50")} />
          ) : (
            <span>{p.addPhoto}</span>
          )}
          {busy ? <span className="relative rounded-full bg-obsidian/80 px-2 py-0.5 text-micro text-pearl">{p.uploading}</span> : null}
        </button>
        <div className="space-y-2">
          <p className="text-micro text-ash">{hint ?? p.hint}</p>
          <div className="flex gap-2">
            <Btn onClick={() => input.current?.click()} disabled={busy}>
              {shown ? p.replacePhoto : p.uploadPhoto}
            </Btn>
            {shown && !busy ? (
              <Btn
                variant="quiet"
                onClick={() => {
                  setPreview(null);
                  onChange(null);
                }}
              >
                {t.common.remove}
              </Btn>
            ) : null}
          </div>
        </div>
      </div>
      {problem ? <p className="mt-1.5 text-micro text-magenta">{problem}</p> : null}
      <input ref={input} type="file" accept={PHOTO_TYPES.join(",")} className="sr-only" tabIndex={-1} onChange={(e) => upload(e.target.files?.[0])} />
    </div>
  );
}

/* ------------------------------------------------------------------ "Choices offered" in the treatment sheet */

export function ChoicesOffered({ groups, addons, value, onChange }: { groups: AdminOptionGroup[]; addons: AdminChoice[]; value: string[]; onChange: (ids: string[]) => void }) {
  const { a: copy } = useAdminT();
  const o = copy.catalog.offered;
  const included = copy.catalog.included;
  const visible = (a: AdminChoice) => a.is_active || value.includes(a.id);
  const sections = [
    ...sortGroups(groups).map((g) => ({ key: g.id, title: g.name, meta: o.groupMeta({ mode: g.selection_mode, required: g.is_required, hidden: !g.is_active }), items: choicesIn(addons, g.id).filter(visible) })),
    { key: "extras", title: o.extras, meta: o.extrasMeta, items: choicesIn(addons, null).filter(visible) },
  ].filter((s) => s.items.length);
  const toggle = (id: string, on: boolean) => onChange(on ? [...value, id] : value.filter((x) => x !== id));

  return (
    <fieldset>
      <legend className="mb-1 block text-small text-ash">{o.legend}</legend>
      <p className="mb-3 text-micro text-ash">{o.hint}</p>
      {sections.length ? (
        <div className="space-y-4">
          {sections.map((s) => {
            const ids = s.items.map((a) => a.id);
            const all = ids.every((id) => value.includes(id));
            return (
              <div key={s.key} className="petal-sm border border-glass bg-charcoal-2/50 p-3.5">
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <p className="text-small text-pearl">
                    {s.title} <span className="text-micro text-ash">{s.meta}</span>
                  </p>
                  <button
                    type="button"
                    className="shrink-0 text-micro text-magenta hover:text-rose"
                    onClick={() => onChange(all ? value.filter((x) => !ids.includes(x)) : [...new Set([...value, ...ids])])}
                  >
                    {all ? o.clearAll : o.tickAll}
                  </button>
                </div>
                <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                  {s.items.map((a) => (
                    <label key={a.id} className="flex cursor-pointer items-center gap-2.5 py-1 text-small">
                      <input type="checkbox" className="size-4 accent-magenta" checked={value.includes(a.id)} onChange={(e) => toggle(a.id, e.target.checked)} />
                      <span className="min-w-0 flex-1 truncate">{a.name}</span>
                      <span className="shrink-0 text-micro text-ash tabular-nums">{a.price_minor ? `+${fcfa(a.price_minor)}` : included}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-small text-ash">{o.none}</p>
      )}
    </fieldset>
  );
}

/* ------------------------------------------------------------------ choice rules in the choice sheet */

/**
 * Pick other choices, grouped the way clients see them ("Length: Long, Extra long"). Used for
 * "Needs one of" and "Can't be combined with".
 */
export function ChoiceRulePick({
  label,
  hint,
  groups,
  addons,
  value,
  onChange,
  exclude = [],
}: {
  label: string;
  hint?: string;
  groups: AdminOptionGroup[];
  addons: AdminChoice[];
  value: string[];
  onChange: (ids: string[]) => void;
  exclude?: string[];
}) {
  const o = useAdminT().a.catalog.offered;
  const visible = (a: AdminChoice) => !exclude.includes(a.id) && (a.is_active || value.includes(a.id));
  const sections = [
    ...sortGroups(groups).map((g) => ({ key: g.id, title: g.name, items: choicesIn(addons, g.id).filter(visible) })),
    { key: "extras", title: o.extras, items: choicesIn(addons, null).filter(visible) },
  ].filter((x) => x.items.length);
  const chosen = addons.filter((a) => value.includes(a.id));

  return (
    <fieldset>
      <legend className="mb-1 block text-small text-ash">{label}</legend>
      {hint ? <p className="mb-2.5 text-micro text-ash">{hint}</p> : null}
      {sections.length ? (
        <div className="petal-sm space-y-3 border border-glass bg-charcoal-2/50 p-3.5">
          {sections.map((sec) => (
            <div key={sec.key}>
              <p className="mb-1.5 text-micro text-ash">{sec.title}</p>
              <div className="flex flex-wrap gap-1.5">
                {sec.items.map((a) => {
                  const on = value.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onChange(on ? value.filter((x) => x !== a.id) : [...value, a.id])}
                      className={clsx(
                        "rounded-full border px-3 py-1 text-small transition-colors",
                        on ? "border-magenta bg-magenta/12 text-pearl" : "border-glass text-ash hover:text-pearl",
                      )}
                    >
                      {a.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-small text-ash">{o.noOthers}</p>
      )}
      {chosen.length ? <p className="mt-1.5 text-micro text-pearl/80">{chosen.map((a) => a.name).join(", ")}</p> : null}
    </fieldset>
  );
}
