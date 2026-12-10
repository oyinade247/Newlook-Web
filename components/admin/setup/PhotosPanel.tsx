"use client";

import { useEffect, useRef, useState } from "react";

import { Badge, Btn, ConfirmButton, EmptyState, Field, InlineError, Input, Panel, Select, Sheet, Skeleton, Textarea, Toggle, useAction, useResource } from "@/components/admin/kit";
import { CmsImage } from "@/components/CmsImage";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";
import { useBusinessLines } from "@/lib/useBusinessLines";

import { uploadStudioMedia } from "./shared";
import type { MediaSlot, Page, SectionGroup, UploadUrl } from "./types";

/** Photo sections in page order. Titles and descriptions: a.brand.photos.sections[group]. */
const SECTIONS = ["HERO_CAROUSEL", "DISCIPLINE_SHOWCASE", "ACADEMY_HIGHLIGHT", "LOOKBOOK_GALLERY"] as const satisfies readonly SectionGroup[];

/** Used until the business lines load; afterwards every line the admin has (including ones she added), plus RETAIL. */
const DEFAULT_DISCIPLINES = ["NAILS", "SPA", "LASHES", "PIERCING", "RETAIL"];

/** Sentinel for "adding a new lookbook photo" in the sheet. */
const NEW_SLOT = "__new__";

export function PhotosPanel() {
  const slots = useResource(() => api<Page<MediaSlot>>("/admin/cms-media?include_inactive=true&limit=100", { auth: true, cache: "no-store" }));
  const { a } = useAdminT();
  const m = a.brand.photos;
  const [editing, setEditing] = useState<MediaSlot | typeof NEW_SLOT | null>(null);
  const nextOrder = Math.max(0, ...(slots.data?.items ?? []).filter((s) => s.section_group === "LOOKBOOK_GALLERY").map((s) => s.display_order)) + 1;

  const content =
    slots.loading && !slots.data ? (
      <Skeleton rows={4} />
    ) : slots.error ? (
      <InlineError error={slots.error} onRetry={slots.reload} />
    ) : !slots.data?.items.length ? (
      <EmptyState title={m.emptyTitle} body={m.emptyBody} action={<Btn onClick={slots.reload}>{m.reload}</Btn>} />
    ) : (
      <div className="space-y-8">
        {SECTIONS.map((group) => {
          const sec = m.sections[group];
          const items = slots.data!.items.filter((s) => s.section_group === group).sort((x, y) => x.display_order - y.display_order);
          const isGallery = group === "LOOKBOOK_GALLERY";
          if (!items.length && !isGallery) return null;
          return (
            <div key={group}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg">{sec.title}</h3>
                  <p className="mb-3 text-micro text-ash">{sec.description}</p>
                </div>
                {isGallery ? (
                  <Btn variant="primary" className="mb-3" onClick={() => setEditing(NEW_SLOT)}>
                    {m.addPhoto}
                  </Btn>
                ) : null}
              </div>
              {!items.length ? <p className="text-small text-ash">{m.noLookbook}</p> : null}
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((slot) => (
                  <li key={slot.slot_key}>
                    <SlotCard slot={slot} onEdit={() => setEditing(slot)} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    );

  return (
    <>
      <Panel title={m.title} description={m.description}>
        {content}
      </Panel>
      <SlotSheet
        slot={editing === NEW_SLOT ? null : editing}
        creating={editing === NEW_SLOT}
        nextOrder={nextOrder}
        onClose={() => setEditing(null)}
        onSaved={(s) => {
          slots.setData((d) =>
            d ? { ...d, items: d.items.some((x) => x.slot_key === s.slot_key) ? d.items.map((x) => (x.slot_key === s.slot_key ? s : x)) : [...d.items, s] } : d,
          );
          setEditing(null);
        }}
        onDeleted={(key) => {
          slots.setData((d) => (d ? { ...d, items: d.items.filter((x) => x.slot_key !== key) } : d));
          setEditing(null);
        }}
      />
    </>
  );
}

function SlotCard({ slot, onEdit }: { slot: MediaSlot; onEdit: () => void }) {
  const { a } = useAdminT();
  const m = a.brand.photos;
  return (
    <button
      type="button"
      onClick={onEdit}
      className="petal-sm group block w-full overflow-hidden border border-glass bg-charcoal-2 text-left transition-colors hover:border-glass-strong focus-visible:outline-2 focus-visible:outline-magenta"
    >
      <div className="relative aspect-[4/3] bg-obsidian">
        <CmsImage slot={slot} className={`size-full ${slot.is_active ? "" : "opacity-40"}`} />
        <div className="absolute top-2 left-2 flex gap-1.5">
          {slot.is_placeholder_seed ? <span className="rounded-full bg-obsidian/80 px-2.5 py-0.5 text-micro text-pearl">{m.placeholder}</span> : null}
          {!slot.is_active ? <span className="rounded-full bg-obsidian/80 px-2.5 py-0.5 text-micro text-ash">{m.hidden}</span> : null}
        </div>
      </div>
      <div className="space-y-1 p-3">
        <p className="truncate text-small">{slot.title}</p>
        {slot.caption ? <p className="line-clamp-2 text-micro text-ash">{slot.caption}</p> : null}
        <p className="line-clamp-2 text-micro text-ash">
          <span className="text-pearl/70">{m.altTextLabel}</span> {slot.alt_text}
        </p>
      </div>
    </button>
  );
}

type Form = { title: string; caption: string; alt_text: string; is_active: boolean; discipline: string };

function SlotSheet({
  slot,
  creating,
  nextOrder,
  onClose,
  onSaved,
  onDeleted,
}: {
  slot: MediaSlot | null;
  creating: boolean;
  nextOrder: number;
  onClose: () => void;
  onSaved: (s: MediaSlot) => void;
  onDeleted: (slotKey: string) => void;
}) {
  const run = useAction();
  const { a, t } = useAdminT();
  const m = a.brand.photos;
  const fileInput = useRef<HTMLInputElement>(null);
  const { lines, label: lineLabel } = useBusinessLines({ scope: "admin" });
  const disciplines = lines ? [...lines.filter((l) => !l.is_system).map((l) => l.code), "RETAIL"] : DEFAULT_DISCIPLINES;
  const [form, setForm] = useState<Form>({ title: "", caption: "", alt_text: "", is_active: true, discipline: "NAILS" });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (creating) {
      setForm({ title: "", caption: "", alt_text: "", is_active: true, discipline: "NAILS" });
      setFile(null);
      return;
    }
    if (!slot) return;
    setForm({ title: slot.title, caption: slot.caption ?? "", alt_text: slot.alt_text, is_active: slot.is_active, discipline: "NAILS" });
    setFile(null);
  }, [slot, creating]);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const errors = {
    title: form.title.trim() ? null : m.errors.title,
    alt_text: form.alt_text.trim() ? null : m.errors.altText,
  };
  const valid = !errors.title && !errors.alt_text && (!creating || Boolean(file));

  const create = async () => {
    if (!file || !valid) return;
    setSaving(true);
    const key = `GALLERY_${form.discipline}_${Date.now().toString(36).toUpperCase()}`;
    const saved = await run(async () => {
      const upload = await uploadStudioMedia(file, key);
      return api<MediaSlot>(`/admin/cms-media/${encodeURIComponent(key)}`, {
        method: "PUT",
        auth: true,
        body: {
          section_group: "LOOKBOOK_GALLERY",
          title: form.title.trim(),
          caption: form.caption.trim() || null,
          media_url: upload.media_url,
          blur_data_url: upload.blur_data_url,
          alt_text: form.alt_text.trim(),
          display_order: nextOrder,
          is_active: form.is_active,
        },
      });
    }, m.added);
    setSaving(false);
    if (saved) onSaved(saved);
  };

  const remove = async () => {
    if (!slot) return;
    const ok = await run(() => api(`/admin/cms-media/${encodeURIComponent(slot.slot_key)}`, { method: "DELETE", auth: true }), m.deleted);
    if (ok !== null) onDeleted(slot.slot_key);
  };

  const restore = async () => {
    if (!slot) return;
    const saved = await run(
      () => api<MediaSlot>(`/admin/cms-media/${encodeURIComponent(slot.slot_key)}/restore-sample`, { method: "POST", auth: true }),
      m.restored,
    );
    if (saved) onSaved(saved);
  };

  const save = async () => {
    if (creating) return create();
    if (!slot || !valid) return;
    setSaving(true);
    const saved = await run(async () => {
      let upload: UploadUrl | null = null;
      if (file) upload = await uploadStudioMedia(file, slot.slot_key);
      const body: Record<string, unknown> = {};
      if (form.title.trim() !== slot.title) body.title = form.title.trim();
      if (form.caption.trim() !== (slot.caption ?? "")) body.caption = form.caption.trim() || null;
      if (form.alt_text.trim() !== slot.alt_text) body.alt_text = form.alt_text.trim();
      if (form.is_active !== slot.is_active) body.is_active = form.is_active;
      if (upload) {
        body.media_url = upload.media_url;
        body.blur_data_url = upload.blur_data_url;
      }
      if (!Object.keys(body).length) return slot;
      return api<MediaSlot>(`/admin/cms-media/${encodeURIComponent(slot.slot_key)}`, { method: "PATCH", auth: true, body });
    }, file ? m.replaced : m.saved);
    setSaving(false);
    if (saved) onSaved(saved);
  };

  return (
    <Sheet
      open={Boolean(slot) || creating}
      onClose={onClose}
      title={creating ? m.addTitle : (slot?.title ?? m.photoFallback)}
      description={creating ? m.addDescription : m.editDescription}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={saving || !valid}>
            {saving ? (file ? m.uploading : t.common.saving) : creating ? m.addButton : file ? m.replaceButton : t.common.saveChanges}
          </Btn>
        </>
      }
    >
      <div className="petal-sm relative aspect-[4/3] overflow-hidden border border-glass bg-obsidian">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={form.alt_text || m.selectedPhoto} className="size-full object-cover" />
        ) : slot ? (
          <CmsImage key={slot.media_url} slot={slot} className="size-full" />
        ) : (
          <button type="button" onClick={() => fileInput.current?.click()} className="grid size-full place-items-center text-small text-ash hover:text-pearl">
            {m.chooseToAdd}
          </button>
        )}
        <div className="absolute top-2 left-2">
          {file ? <Badge tone="attention">{m.newNotSaved}</Badge> : slot?.is_placeholder_seed ? <Badge>{m.placeholder}</Badge> : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => fileInput.current?.click()}>{file ? m.chooseDifferent : creating ? m.choose : m.chooseNew}</Btn>
        {file ? (
          <Btn variant="quiet" onClick={() => setFile(null)}>
            {m.keepCurrent}
          </Btn>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label={m.chooseNew}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
      </div>
      <p className="text-micro text-ash">{m.fileHint}</p>

      {creating ? (
        <Field label={m.treatment} hint={m.treatmentHint}>
          <Select value={form.discipline} onChange={(e) => set("discipline", e.target.value)}>
            {disciplines.map((d) => (
              <option key={d} value={d}>
                {d === "RETAIL" ? (a.brand.categories[d] ?? d) : lineLabel(d)}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <Field label={m.titleLabel} error={errors.title}>
        <Input value={form.title} maxLength={140} onChange={(e) => set("title", e.target.value)} />
      </Field>
      <Field label={m.caption} hint={m.captionHint}>
        <Input value={form.caption} maxLength={255} onChange={(e) => set("caption", e.target.value)} />
      </Field>
      <Field label={m.altText} hint={m.altTextHint} error={form.alt_text.trim() ? null : errors.alt_text}>
        <Textarea rows={2} value={form.alt_text} maxLength={180} onChange={(e) => set("alt_text", e.target.value)} placeholder={m.altPlaceholder} />
      </Field>
      <Toggle checked={form.is_active} onChange={(v) => set("is_active", v)} label={m.showLabel} hint={m.showHint} />
      {slot && !creating ? (
        <div className="flex flex-wrap gap-2 border-t border-glass pt-5">
          {slot.has_sample && !slot.is_placeholder_seed ? (
            <ConfirmButton variant="ghost" confirmLabel={m.restoreConfirm} onConfirm={restore}>
              {m.restore}
            </ConfirmButton>
          ) : null}
          {slot.section_group === "LOOKBOOK_GALLERY" ? (
            <ConfirmButton confirmLabel={m.deleteConfirm} onConfirm={remove}>
              {m.delete}
            </ConfirmButton>
          ) : (
            <p className="text-micro text-ash">{m.layoutSpot}</p>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}
