"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";

import { Badge, Btn, ConfirmButton, EmptyState, Field, InlineError, Input, Panel, Select, Sheet, Skeleton, Textarea, Toggle, useAction, useResource } from "@/components/admin/kit";
import { CmsImage } from "@/components/CmsImage";
import { api, mediaUrl } from "@/lib/api";
import { categoryOf as reelCategoryOf, REEL_CATEGORIES } from "@/components/home/reel/reel";
import { useAdminT } from "@/lib/i18n/admin/client";
import { useBusinessLines } from "@/lib/useBusinessLines";

import { uploadStudioMedia } from "./shared";
import type { MediaSlot, Page } from "./types";

/** Built-in tokens; every business line code joins them (see useCategories). Labels: the line's name, a.brand.categories, t.common.disciplines. */
const BUILT_IN = REEL_CATEGORIES;
type Category = string;
/** Module-level so the plain helpers below see the business lines once they've loaded. */
let CATEGORIES: readonly string[] = BUILT_IN;

const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime";
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_IMAGE_MB = 8;
const MAX_VIDEO_MB = 40;
const MAX_VIDEO_SECONDS = 30;
const MB = 1024 * 1024;

/** REEL_<CATEGORY>_<id>: the category lives in the key, so the homepage can group items without extra fields. */
const categoryOf = (slotKey: string): Category | null => reelCategoryOf(slotKey, CATEGORIES);

/** Translated category label ("Other" when the key has no known category). */
function useCategoryLabel() {
  const { a } = useAdminT();
  const { lines, label } = useBusinessLines({ scope: "admin" });
  // Business lines first (in their order), then the built-in non-line categories like Facials.
  CATEGORIES = [...new Set([...(lines ?? []).map((l) => l.code), ...BUILT_IN])];
  return (c: Category | null) => (c ? (lines?.some((l) => l.code === c) ? label(c) : (a.brand.categories[c] ?? label(c))) : (a.brand.categories.OTHER ?? "Other"));
}
/** Media type comes from the file extension, the same rule the homepage uses. */
const isVideo = (url: string | null | undefined) => /\.(mp4|webm|mov)$/i.test((url ?? "").split(/[?#]/)[0] ?? "");

/** `#t=0.1` makes the browser paint the first frame as the thumbnail, instead of a blank box. */
const firstFrame = (url: string) => {
  const src = mediaUrl(url);
  return src ? `${src}#t=0.1` : undefined;
};

const byOrder = (a: MediaSlot, b: MediaSlot) => a.display_order - b.display_order || a.slot_key.localeCompare(b.slot_key);

/** Sentinel for "adding a new item" in the sheet. */
const NEW_ITEM = "__new__";

/**
 * Service showcase: the photos and short videos in the homepage "See the work" section, grouped by
 * treatment. Admins add, replace, reorder, hide and delete them here.
 */
export function ServiceReelPanel() {
  const slots = useResource(() => api<Page<MediaSlot>>("/admin/cms-media?include_inactive=true&limit=100", { auth: true, cache: "no-store" }));
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const { a } = useAdminT();
  const m = a.brand.reel;
  const labelOf = useCategoryLabel();

  const items = (slots.data?.items ?? []).filter((s) => s.section_group === "SERVICE_REEL").sort(byOrder);
  const editing = editingKey && editingKey !== NEW_ITEM ? (items.find((s) => s.slot_key === editingKey) ?? null) : null;
  const nextOrder = Math.max(0, ...items.map((s) => s.display_order)) + 1;

  const upsertLocal = (...changed: MediaSlot[]) =>
    slots.setData((d) => {
      if (!d) return d;
      let next = d.items;
      for (const s of changed) next = next.some((x) => x.slot_key === s.slot_key) ? next.map((x) => (x.slot_key === s.slot_key ? s : x)) : [...next, s];
      return { ...d, items: next };
    });

  const groups = CATEGORIES.map((c) => ({ key: c as string, label: labelOf(c), items: items.filter((s) => categoryOf(s.slot_key) === c) })).filter((g) => g.items.length);
  const other = items.filter((s) => !categoryOf(s.slot_key));

  const content =
    slots.loading && !slots.data ? (
      <Skeleton rows={4} />
    ) : slots.error ? (
      <InlineError error={slots.error} onRetry={slots.reload} />
    ) : !items.length ? (
      <EmptyState
        title={m.emptyTitle}
        body={m.emptyBody}
        action={
          <Btn variant="primary" onClick={() => setEditingKey(NEW_ITEM)}>
            {m.add}
          </Btn>
        }
      />
    ) : (
      <div className="space-y-8">
        {[...groups, ...(other.length ? [{ key: "OTHER", label: labelOf(null), items: other }] : [])].map((g) => (
          <div key={g.key}>
            <h3 className="mb-3 font-display text-lg">
              {g.label} <span className="font-sans text-small text-ash tabular-nums">{g.items.length}</span>
            </h3>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {g.items.map((slot) => (
                <li key={slot.slot_key}>
                  <ReelCard slot={slot} onEdit={() => setEditingKey(slot.slot_key)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );

  return (
    <>
      <Panel
        title={m.title}
        description={m.description}
      >
        {items.length ? (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-micro text-ash">{m.grouped}</p>
            <Btn variant="primary" className="shrink-0" onClick={() => setEditingKey(NEW_ITEM)}>
              {m.add}
            </Btn>
          </div>
        ) : null}
        {content}
      </Panel>
      <ReelSheet
        slot={editing}
        creating={editingKey === NEW_ITEM}
        siblings={editing ? items.filter((s) => categoryOf(s.slot_key) === categoryOf(editing.slot_key)) : []}
        nextOrder={nextOrder}
        onClose={() => setEditingKey(null)}
        onSaved={(s, close = true) => {
          upsertLocal(s);
          if (close) setEditingKey(null);
        }}
        onReordered={(a, b) => upsertLocal(a, b)}
        onDeleted={(key) => {
          slots.setData((d) => (d ? { ...d, items: d.items.filter((x) => x.slot_key !== key) } : d));
          setEditingKey(null);
        }}
      />
    </>
  );
}

/* ------------------------------------------------------------------------------------------- card */

function ReelCard({ slot, onEdit }: { slot: MediaSlot; onEdit: () => void }) {
  const video = isVideo(slot.media_url);
  const { a } = useAdminT();
  const m = a.brand.reel;
  const ref = useRef<HTMLVideoElement>(null);
  const preview = (on: boolean) => {
    const v = ref.current;
    if (!v) return;
    if (on) v.play().catch(() => undefined);
    else {
      v.pause();
      v.currentTime = 0;
    }
  };
  return (
    <button
      type="button"
      onClick={onEdit}
      onMouseEnter={() => preview(true)}
      onMouseLeave={() => preview(false)}
      onFocus={() => preview(true)}
      onBlur={() => preview(false)}
      className="petal-sm group block w-full overflow-hidden border border-glass bg-charcoal-2 text-left transition-colors hover:border-glass-strong focus-visible:outline-2 focus-visible:outline-magenta"
    >
      <div className={clsx("relative aspect-[4/3] bg-obsidian", !slot.is_active && "opacity-40")}>
        {video ? (
          <video
            ref={ref}
            src={firstFrame(slot.media_url)}
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={slot.alt_text}
            className="size-full object-cover"
          />
        ) : (
          <CmsImage slot={slot} className="size-full" />
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 px-3 pt-3">
        {video ? <Badge tone="attention">{m.video}</Badge> : <Badge>{m.photo}</Badge>}
        {!slot.is_active ? <Badge tone="negative">{m.hidden}</Badge> : null}
        {slot.is_placeholder_seed ? <Badge>{m.sample}</Badge> : null}
      </div>
      <div className={clsx("space-y-1 p-3 pt-2", !slot.is_active && "opacity-60")}>
        <p className="truncate text-small">{slot.title}</p>
        {slot.caption ? <p className="line-clamp-2 text-micro text-ash">{slot.caption}</p> : null}
      </div>
    </button>
  );
}

/* ------------------------------------------------------------------------------------- file check */

type Picked = { file: File; kind: "image" | "video"; url: string; seconds: number | null };

/** Reads a video's length from a hidden element. Recorded WebM files often report no length until seeked to the end. */
function videoSeconds(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    const done = (fn: () => void) => {
      window.clearTimeout(timer);
      v.removeAttribute("src");
      v.load();
      fn();
    };
    const timer = window.setTimeout(() => done(() => reject(new Error("timeout"))), 10000);
    v.addEventListener("error", () => done(() => reject(new Error("unreadable"))));
    v.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(v.duration)) return done(() => resolve(v.duration));
      v.addEventListener("durationchange", () => {
        if (Number.isFinite(v.duration)) done(() => resolve(v.duration));
      });
      v.currentTime = 1e7;
    });
    v.src = url;
  });
}

type FileErrors = ReturnType<typeof useAdminT>["a"]["brand"]["reel"]["fileErrors"];

async function checkFile(file: File, msg: FileErrors): Promise<{ picked: Picked | null; error: string | null }> {
  const type = file.type || (/\.mov$/i.test(file.name) ? "video/quicktime" : "");
  const mb = (file.size / MB).toFixed(1);
  if (IMAGE_TYPES.includes(type)) {
    if (file.size > MAX_IMAGE_MB * MB) {
      return { picked: null, error: msg.photoTooBig({ mb, max: MAX_IMAGE_MB }) };
    }
    return { picked: { file, kind: "image", url: URL.createObjectURL(file), seconds: null }, error: null };
  }
  if (VIDEO_TYPES.includes(type)) {
    if (file.size > MAX_VIDEO_MB * MB) {
      return { picked: null, error: msg.videoTooBig({ mb, max: MAX_VIDEO_MB }) };
    }
    const url = URL.createObjectURL(file);
    let seconds: number;
    try {
      seconds = await videoSeconds(url);
    } catch {
      URL.revokeObjectURL(url);
      return { picked: null, error: msg.unreadable };
    }
    if (seconds > MAX_VIDEO_SECONDS + 0.5) {
      URL.revokeObjectURL(url);
      return { picked: null, error: msg.tooLong({ seconds: Math.round(seconds), max: MAX_VIDEO_SECONDS }) };
    }
    return { picked: { file, kind: "video", url, seconds }, error: null };
  }
  return { picked: null, error: msg.unsupported };
}

/* ------------------------------------------------------------------------------------------ sheet */

type Form = { title: string; caption: string; alt_text: string; is_active: boolean; category: Category };
const EMPTY: Form = { title: "", caption: "", alt_text: "", is_active: true, category: "NAILS" };

function ReelSheet({
  slot,
  creating,
  siblings,
  nextOrder,
  onClose,
  onSaved,
  onReordered,
  onDeleted,
}: {
  slot: MediaSlot | null;
  creating: boolean;
  siblings: MediaSlot[];
  nextOrder: number;
  onClose: () => void;
  onSaved: (s: MediaSlot, close?: boolean) => void;
  onReordered: (a: MediaSlot, b: MediaSlot) => void;
  onDeleted: (slotKey: string) => void;
}) {
  const run = useAction();
  const { a, t } = useAdminT();
  const m = a.brand.reel;
  const labelOf = useCategoryLabel();
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [moving, setMoving] = useState(false);
  const [touched, setTouched] = useState(false);

  const open = Boolean(slot) || creating;
  const slotKey = slot?.slot_key;

  // Reset only when a different item (or "new") opens, not when the open item is saved or moved.
  useEffect(() => {
    if (!open) return;
    setForm(slot ? { title: slot.title, caption: slot.caption ?? "", alt_text: slot.alt_text, is_active: slot.is_active, category: categoryOf(slot.slot_key) ?? "NAILS" } : EMPTY);
    setPicked(null);
    setFileError(null);
    setTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey, creating, open]);

  useEffect(() => () => (picked ? URL.revokeObjectURL(picked.url) : undefined), [picked]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const errors = {
    title: form.title.trim() ? null : m.errors.title,
    alt_text: form.alt_text.trim() ? null : m.errors.altText,
    file: creating && !picked ? m.errors.file : null,
  };
  const valid = !errors.title && !errors.alt_text && !errors.file && !checking;

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setChecking(true);
    setFileError(null);
    const { picked: next, error } = await checkFile(file, m.fileErrors);
    setChecking(false);
    if (error) return setFileError(error);
    setPicked(next);
  };

  const noun = picked ? (picked.kind === "video" ? "video" : "photo") : slot && isVideo(slot.media_url) ? "video" : "photo";

  const create = async () => {
    if (!picked) return;
    setSaving(true);
    const key = `REEL_${form.category}_${Date.now().toString(36).toUpperCase()}`;
    const saved = await run(async () => {
      const upload = await uploadStudioMedia(picked.file, key);
      return api<MediaSlot>(`/admin/cms-media/${encodeURIComponent(key)}`, {
        method: "PUT",
        auth: true,
        body: {
          section_group: "SERVICE_REEL",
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

  const save = async () => {
    setTouched(true);
    if (!valid) return;
    if (creating) return create();
    if (!slot) return;
    setSaving(true);
    const saved = await run(async () => {
      const body: Record<string, unknown> = {};
      if (picked) {
        const upload = await uploadStudioMedia(picked.file, slot.slot_key);
        body.media_url = upload.media_url;
        body.blur_data_url = upload.blur_data_url;
      }
      if (form.title.trim() !== slot.title) body.title = form.title.trim();
      if (form.caption.trim() !== (slot.caption ?? "")) body.caption = form.caption.trim() || null;
      if (form.alt_text.trim() !== slot.alt_text) body.alt_text = form.alt_text.trim();
      if (form.is_active !== slot.is_active) body.is_active = form.is_active;
      if (!Object.keys(body).length) return slot;
      return api<MediaSlot>(`/admin/cms-media/${encodeURIComponent(slot.slot_key)}`, { method: "PATCH", auth: true, body });
    }, picked ? (noun === "video" ? m.replacedVideo : m.replacedPhoto) : m.saved);
    setSaving(false);
    if (saved) onSaved(saved);
  };

  // Swap display order with the neighbour in the same treatment (two PATCHes).
  const index = slot ? siblings.findIndex((s) => s.slot_key === slot.slot_key) : -1;
  const move = async (dir: -1 | 1) => {
    const other = siblings[index + dir];
    if (!slot || !other) return;
    setMoving(true);
    const [mine, theirs] =
      slot.display_order === other.display_order ? [other.display_order + dir, other.display_order] : [other.display_order, slot.display_order];
    const res = await run(async () => {
      const a = await api<MediaSlot>(`/admin/cms-media/${encodeURIComponent(slot.slot_key)}`, { method: "PATCH", auth: true, body: { display_order: Math.max(1, mine) } });
      const b = theirs === other.display_order ? other : await api<MediaSlot>(`/admin/cms-media/${encodeURIComponent(other.slot_key)}`, { method: "PATCH", auth: true, body: { display_order: theirs } });
      return [a, b] as const;
    }, dir < 0 ? m.movedEarlier : m.movedLater);
    setMoving(false);
    if (res) onReordered(res[0], res[1]);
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
    if (saved) onSaved(saved, false);
  };

  const category = slot ? categoryOf(slot.slot_key) : form.category;
  const primaryLabel = saving ? (picked ? m.uploading : t.common.saving) : creating ? m.add : picked ? (noun === "video" ? m.replaceVideo : m.replacePhoto) : t.common.saveChanges;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={creating ? m.addTitle : (slot?.title ?? m.itemFallback)}
      description={creating ? m.addDescription : m.editDescription}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={saving || checking || (touched && !valid)}>
            {primaryLabel}
          </Btn>
        </>
      }
    >
      <div className="petal-sm relative mx-auto aspect-[4/5] w-full max-w-72 overflow-hidden border border-glass bg-obsidian">
        {picked ? (
          picked.kind === "video" ? (
            <video src={picked.url} muted loop playsInline autoPlay controls aria-label={form.alt_text || m.selectedVideo} className="size-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={picked.url} alt={form.alt_text || m.selectedPhoto} className="size-full object-cover" />
          )
        ) : slot ? (
          isVideo(slot.media_url) ? (
            <video
              key={slot.media_url}
              src={firstFrame(slot.media_url)}
              muted
              loop
              playsInline
              controls
              preload="metadata"
              aria-label={slot.alt_text}
              className="size-full object-cover"
            />
          ) : (
            <CmsImage key={slot.media_url} slot={slot} className="size-full" />
          )
        ) : (
          <button type="button" onClick={() => fileInput.current?.click()} className="grid size-full place-items-center p-6 text-center text-small text-ash hover:text-pearl">
            {checking ? m.checkingFile : m.chooseToAdd}
          </button>
        )}
        <div className="pointer-events-none absolute top-2 left-2 flex gap-1.5">
          {picked ? <Badge tone="attention">{picked.kind === "video" ? m.newVideoNotSaved : m.newPhotoNotSaved}</Badge> : slot?.is_placeholder_seed ? <Badge>{m.sample}</Badge> : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Btn onClick={() => fileInput.current?.click()} disabled={checking || saving}>
          {checking ? m.checking : picked ? m.chooseDifferent : creating ? m.choose : m.replaceFile}
        </Btn>
        {picked ? (
          <Btn variant="quiet" onClick={() => setPicked(null)} disabled={saving}>
            {creating ? t.common.remove : slot && isVideo(slot.media_url) ? m.keepVideo : m.keepPhoto}
          </Btn>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          aria-label={m.choose}
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {fileError ? (
        <p role="alert" className="text-small text-rose">
          {fileError}
        </p>
      ) : touched && errors.file ? (
        <p role="alert" className="text-small text-rose">
          {errors.file}
        </p>
      ) : null}
      <p className="text-micro text-ash">
        {m.fileHint({ imageMb: MAX_IMAGE_MB, videoMb: MAX_VIDEO_MB, seconds: MAX_VIDEO_SECONDS })}
        {picked?.seconds ? m.videoLength({ seconds: Math.round(picked.seconds) }) : ""}
      </p>

      {creating ? (
        <Field label={m.treatment} hint={m.treatmentHint}>
          <Select value={form.category} onChange={(e) => set("category", e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {labelOf(c)}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <p className="text-small text-ash">
          {m.treatmentLabel} <span className="text-pearl">{labelOf(category)}</span>
        </p>
      )}
      <Field label={m.titleLabel} error={touched ? errors.title : null}>
        <Input value={form.title} maxLength={140} onChange={(e) => set("title", e.target.value)} placeholder={m.titlePlaceholder} />
      </Field>
      <Field label={m.caption} hint={m.captionHint}>
        <Input value={form.caption} maxLength={255} onChange={(e) => set("caption", e.target.value)} placeholder={m.captionPlaceholder} />
      </Field>
      <Field label={m.altText} hint={m.altTextHint} error={touched ? errors.alt_text : null}>
        <Textarea rows={2} value={form.alt_text} maxLength={180} onChange={(e) => set("alt_text", e.target.value)} placeholder={m.altPlaceholder} />
      </Field>
      <Toggle checked={form.is_active} onChange={(v) => set("is_active", v)} label={m.showLabel} hint={m.showHint} />

      {slot && !creating ? (
        <>
          {siblings.length > 1 ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-glass pt-5">
              <p className="w-full text-small text-ash sm:mr-auto sm:w-auto">
                {m.position({ n: index + 1, total: siblings.length, category: labelOf(category) })}
              </p>
              <Btn onClick={() => move(-1)} disabled={moving || index <= 0}>
                {m.moveEarlier}
              </Btn>
              <Btn onClick={() => move(1)} disabled={moving || index >= siblings.length - 1}>
                {m.moveLater}
              </Btn>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2 border-t border-glass pt-5">
            {slot.has_sample && !slot.is_placeholder_seed ? (
              <ConfirmButton variant="ghost" confirmLabel={m.restoreConfirm} onConfirm={restore}>
                {m.restore}
              </ConfirmButton>
            ) : null}
            <ConfirmButton confirmLabel={m.deleteConfirm} onConfirm={remove}>
              {m.delete}
            </ConfirmButton>
          </div>
        </>
      ) : null}
    </Sheet>
  );
}
