"use client";

import clsx from "clsx";
import { useEffect, useRef, useState, type DragEvent } from "react";

import { Btn, ConfirmButton, Field, Input, errorMessage, useToast } from "@/components/admin/kit";
import { api, mediaUrl, putPresigned } from "@/lib/api";
import type { AdminMessages } from "@/lib/i18n/admin";
import { useAdminT } from "@/lib/i18n/admin/client";

import type { AdminProduct, ProductImage } from "./shared";

export const MAX_PHOTOS = 8;
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

type Stage = "preparing" | "uploading" | "saving";
type Pending = { id: string; name: string; preview: string; stage: Stage };
type PhotoCopy = AdminMessages["products"]["photos"];

function checkFile(f: File, m: PhotoCopy): string | null {
  if (!TYPES.includes(f.type)) return m.notImage({ name: f.name });
  if (f.size > MAX_BYTES) return m.tooBig({ name: f.name, mb: (f.size / 1024 / 1024).toFixed(1) });
  return null;
}

/**
 * Photo manager for one product. Every change PATCHes the full ordered list (first = cover),
 * as the API expects. Uploads: upload-url, PUT to storage, then PATCH with the new media_url.
 */
export function ProductPhotos({ product, onSaved }: { product: AdminProduct; onSaved: (p?: AdminProduct) => void }) {
  const m = useAdminT().a.products.photos;
  const toast = useToast();
  const [images, setImages] = useState<ProductImage[]>(product.images ?? []);
  const imagesRef = useRef(images);
  imagesRef.current = images;
  const [pending, setPending] = useState<Pending[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [selected, setSelected] = useState(0);
  const [saving, setSaving] = useState(false);
  const [dropping, setDropping] = useState(false);
  const dragFrom = useRef<number | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const fileInput = useRef<HTMLInputElement>(null);

  // Take server updates when nothing local is in flight.
  useEffect(() => {
    if (!pending.length && !saving) setImages(product.images ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.images]);

  const slotsLeft = MAX_PHOTOS - images.length - pending.length;
  const sel = images[selected] ? selected : 0;

  /** PATCH the full list. Runs one at a time so overlapping actions can't overwrite each other. */
  const persist = (next: ProductImage[], success: string | null, previous = imagesRef.current) => {
    setImages(next);
    setSaving(true);
    const run = queue.current.then(async () => {
      try {
        const updated = await api<AdminProduct>(`/admin/commerce/products/${product.id}`, { method: "PATCH", auth: true, body: { images: next } });
        if (updated?.images) setImages(updated.images);
        if (success) toast(success);
        onSaved(updated);
        return true;
      } catch (e) {
        setImages(previous);
        toast(m.saveFailed({ error: errorMessage(e) }), "error");
        return false;
      } finally {
        setSaving(false);
      }
    });
    queue.current = run;
    return run;
  };

  const addFiles = async (list: FileList | File[]) => {
    const files = [...list];
    if (!files.length) return;
    const errs: string[] = [];
    const ok: File[] = [];
    for (const f of files) {
      const err = checkFile(f, m);
      if (err) errs.push(err);
      else if (ok.length >= slotsLeft) errs.push(m.noRoom({ name: f.name, max: MAX_PHOTOS }));
      else ok.push(f);
    }
    setProblems(errs);
    if (!ok.length) return;

    const batch: Pending[] = ok.map((f) => ({ id: Math.random().toString(36).slice(2), name: f.name, preview: URL.createObjectURL(f), stage: "preparing" }));
    setPending((p) => [...p, ...batch]);
    const setStage = (id: string, stage: Stage) => setPending((p) => p.map((x) => (x.id === id ? { ...x, stage } : x)));

    const results = await Promise.all(
      ok.map(async (f, i) => {
        const id = batch[i]!.id;
        try {
          const up = await api<{ upload_url: string; media_url: string }>(`/admin/commerce/products/${product.id}/images/upload-url`, {
            method: "POST",
            auth: true,
            body: { filename: f.name.slice(-200) || "photo", content_type: f.type },
          });
          setStage(id, "uploading");
          await putPresigned(up.upload_url, f, f.type);
          setStage(id, "saving");
          return { url: up.media_url, alt: product.name.slice(0, 200) } as ProductImage;
        } catch (e) {
          setProblems((p) => [...p, m.uploadFailed({ name: f.name, error: errorMessage(e) })]);
          return null;
        }
      }),
    );
    const added = results.filter((x): x is ProductImage => x !== null);
    if (added.length) {
      const next = [...imagesRef.current, ...added].slice(0, MAX_PHOTOS);
      await persist(next, m.added({ n: added.length }));
    }
    setPending((p) => p.filter((x) => !batch.some((b) => b.id === x.id)));
    batch.forEach((b) => URL.revokeObjectURL(b.preview));
  };

  const move = (from: number, to: number, success: string) => {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    setSelected(to);
    void persist(next, success);
  };

  const remove = async (i: number) => {
    const next = images.filter((_, j) => j !== i);
    setSelected(Math.max(0, Math.min(i, next.length - 1)));
    await persist(next, m.removed);
  };

  const isFileDrag = (e: DragEvent) => [...e.dataTransfer.types].includes("Files");
  const onZoneDragOver = (e: DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    setDropping(true);
  };
  const onZoneDrop = (e: DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    setDropping(false);
    void addFiles(e.dataTransfer.files);
  };

  const current = images[sel];
  const busy = saving || pending.length > 0;

  return (
    <section aria-labelledby="photos-heading" onDragOver={onZoneDragOver} onDragLeave={() => setDropping(false)} onDrop={onZoneDrop}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id="photos-heading" className="font-display text-lg">
          {m.heading}
        </h3>
        <span className="text-micro text-ash tabular-nums">
          {m.count({ n: images.length, max: MAX_PHOTOS })}
          {saving ? m.savingSuffix : ""}
        </span>
      </div>

      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label={m.listLabel}>
        {images.map((img, i) => (
          <li key={img.url}>
            <button
              type="button"
              draggable
              onDragStart={(e) => {
                dragFrom.current = i;
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                if (dragFrom.current !== null) e.preventDefault();
              }}
              onDrop={(e) => {
                if (dragFrom.current === null) return;
                e.preventDefault();
                e.stopPropagation();
                move(dragFrom.current, i, m.moved);
                dragFrom.current = null;
              }}
              onDragEnd={() => (dragFrom.current = null)}
              onClick={() => setSelected(i)}
              aria-pressed={i === sel}
              aria-label={m.photoLabel({ n: i + 1, cover: i === 0, alt: img.alt })}
              className={clsx(
                "petal-sm relative block aspect-square w-full overflow-hidden border bg-charcoal-2 focus-visible:outline-2 focus-visible:outline-magenta",
                i === sel ? "border-magenta" : "border-glass hover:border-glass-strong",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(img.url) ?? ""} alt="" className="size-full object-cover" draggable={false} />
              {i === 0 ? <span className="absolute bottom-1.5 left-1.5 rounded-full bg-obsidian/85 px-2 py-0.5 text-micro text-pearl">{m.cover}</span> : null}
            </button>
          </li>
        ))}
        {pending.map((p) => (
          <li key={p.id} aria-live="polite">
            <div className="petal-sm relative aspect-square overflow-hidden border border-glass bg-charcoal-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt="" className="size-full object-cover opacity-40" />
              <span className="absolute inset-x-0 bottom-0 bg-obsidian/85 px-2 py-1.5 text-micro text-pearl">
                {m.stage[p.stage]}…
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-glass">
                  <span className="block h-full bg-magenta" style={{ width: p.stage === "preparing" ? "20%" : p.stage === "uploading" ? "60%" : "90%" }} />
                </span>
              </span>
            </div>
          </li>
        ))}
        {slotsLeft > 0 ? (
          <li>
            <label
              className={clsx(
                "petal-sm flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 border border-dashed p-2 text-center text-micro transition-colors focus-within:border-magenta",
                dropping ? "border-magenta bg-magenta/10 text-pearl" : "border-glass-strong text-ash hover:border-magenta hover:text-pearl",
              )}
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
              <span>{m.addPhotos}</span>
              <span className="hidden md:block">{m.orDrop}</span>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files) void addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </li>
        ) : null}
      </ul>

      <p className="mt-2 text-micro text-ash">
        {images.length ? m.hintWithPhotos : m.hintEmpty} {m.formats}
        {slotsLeft <= 0 && !pending.length ? ` ${m.limitReached}` : ""}
      </p>

      {problems.length ? (
        <div role="alert" className="petal-sm mt-3 space-y-1 border border-magenta/40 bg-magenta/10 px-4 py-3 text-small">
          {problems.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <button type="button" onClick={() => setProblems([])} className="text-micro text-magenta hover:text-rose">
            {m.dismiss}
          </button>
        </div>
      ) : null}

      {current ? <PhotoDetails key={current.url} index={sel} count={images.length} image={current} busy={busy} onMove={move} onRemove={remove} onAlt={(alt) => persist(images.map((x, j) => (j === sel ? { ...x, alt } : x)), m.descriptionSaved)} /> : null}
    </section>
  );
}

function PhotoDetails({
  index,
  count,
  image,
  busy,
  onMove,
  onRemove,
  onAlt,
}: {
  index: number;
  count: number;
  image: ProductImage;
  busy: boolean;
  onMove: (from: number, to: number, success: string) => void;
  onRemove: (i: number) => Promise<void>;
  onAlt: (alt: string) => Promise<unknown>;
}) {
  const m = useAdminT().a.products.photos;
  const [alt, setAlt] = useState(image.alt);
  return (
    <div className="petal-sm mt-3 space-y-3 border border-glass bg-charcoal-2/50 p-4">
      <p className="text-small">
        {m.detailsOf({ n: index + 1, count })}
        {index === 0 ? <span className="text-ash">{m.theCover}</span> : null}
      </p>
      <div className="flex flex-wrap gap-2">
        {index > 0 ? (
          <Btn variant="primary" onClick={() => onMove(index, 0, m.coverSet)} disabled={busy}>
            {m.makeCover}
          </Btn>
        ) : null}
        <Btn onClick={() => onMove(index, index - 1, m.moved)} disabled={busy || index === 0} aria-label={m.moveLeftLabel}>
          {m.moveLeft}
        </Btn>
        <Btn onClick={() => onMove(index, index + 1, m.moved)} disabled={busy || index === count - 1} aria-label={m.moveRightLabel}>
          {m.moveRight}
        </Btn>
        <ConfirmButton onConfirm={() => onRemove(index)} disabled={busy} confirmLabel={m.confirmRemove}>
          {m.removePhoto}
        </ConfirmButton>
      </div>
      <Field label={m.altLabel} hint={m.altHint}>
        <Input value={alt} maxLength={200} onChange={(e) => setAlt(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Btn onClick={() => void onAlt(alt.trim())} disabled={busy || alt.trim() === image.alt}>
          {m.saveDescription}
        </Btn>
      </div>
    </div>
  );
}
