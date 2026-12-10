"use client";

import clsx from "clsx";
import { useState } from "react";

import { Badge, Btn, ConfirmButton, EmptyState, Field, Input, Sheet, Toggle, errorMessage, useToast } from "@/components/admin/kit";
import { ChoicePhoto } from "@/components/admin/sell/OptionGroups";
import { ApiError, api, mediaUrl } from "@/lib/api";
import { CODE_RE, lineName, suggestCode, type BusinessLine } from "@/lib/businessLines";
import { useAdminT } from "@/lib/i18n/admin/client";
import { invalidateBusinessLines, useBusinessLines } from "@/lib/useBusinessLines";

const path = (code: string) => `/admin/business-lines/${encodeURIComponent(code)}`;

/** Every change refreshes the shared caches, so the selects and the site pick it up straight away. */
async function patchLine(code: string, body: Partial<BusinessLine>) {
  const res = await api<BusinessLine>(path(code), { method: "PATCH", auth: true, body });
  invalidateBusinessLines();
  return res;
}

/**
 * Admin → Treatments → Business lines: the parts of the studio clients can book (Nails, Lashes, Brows...).
 * Switch on/off, reorder, add, rename, change the photo, delete an empty one.
 */
export function BusinessLinesBoard({
  lines,
  setLines,
  onAdd,
  onEdit,
}: {
  lines: BusinessLine[];
  setLines: (fn: (l: BusinessLine[]) => BusinessLine[]) => void;
  onAdd: () => void;
  onEdit: (code: string) => void;
}) {
  const { a, locale } = useAdminT();
  const m = a.catalog.lines;
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const toggle = async (line: BusinessLine, is_active: boolean) => {
    const name = lineName(line, locale);
    setLines((ls) => ls.map((l) => (l.code === line.code ? { ...l, is_active } : l)));
    try {
      await patchLine(line.code, { is_active });
      toast(is_active ? m.switchedOn({ name }) : m.switchedOff({ name }));
    } catch (e) {
      setLines((ls) => ls.map((l) => (l.code === line.code ? { ...l, is_active: !is_active } : l)));
      toast(errorMessage(e), "error");
    }
  };

  /** Swap with the neighbour, then save 1..n for every line whose position changed. */
  const move = async (index: number, dir: -1 | 1) => {
    const next = [...lines];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j]!, next[index]!];
    const renumbered = next.map((l, i) => ({ ...l, display_order: i + 1 }));
    const changed = renumbered.filter((l) => lines.find((o) => o.code === l.code)?.display_order !== l.display_order);
    const before = lines;
    setLines(() => renumbered);
    setBusy(true);
    try {
      for (const l of changed) await patchLine(l.code, { display_order: l.display_order });
      toast(m.orderSaved);
    } catch (e) {
      setLines(() => before);
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="petal-sm mb-5 border border-glass bg-charcoal-2/60 p-4">
        <p className="font-display text-lg text-pearl">{m.explainTitle}</p>
        <p className="mt-1 max-w-[70ch] text-small text-ash">{m.explain}</p>
        <p className="mt-2 text-micro text-ash">{m.emptyHint}</p>
      </div>
      {!lines.length ? (
        <EmptyState title={m.emptyTitle} body={m.emptyBody} action={<Btn variant="primary" onClick={onAdd}>{a.catalog.add.lines}</Btn>} />
      ) : (
        <ol className="divide-y divide-glass border-y border-glass">
          {lines.map((line, i) => {
            const name = lineName(line, locale);
            const src = mediaUrl(line.image_url);
            return (
              <li key={line.code} className={clsx("grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 py-4 md:grid-cols-[auto_1fr_auto_auto] md:items-center", !line.is_active && "opacity-80")}>
                <button
                  type="button"
                  onClick={() => onEdit(line.code)}
                  aria-label={m.editAria({ name })}
                  className="petal-sm relative row-span-2 aspect-[4/5] w-16 overflow-hidden border border-glass bg-[radial-gradient(90%_70%_at_30%_10%,rgb(255_30_138/0.35),transparent_65%),linear-gradient(170deg,#221f25,#100e11)] md:row-span-1 md:w-14"
                >
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
                  ) : (
                    <span aria-hidden className="absolute inset-0 grid place-items-center font-display text-xl text-rose/80">
                      {name.charAt(0)}
                    </span>
                  )}
                </button>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-display text-xl text-pearl">{line.name_en}</span>
                    <span className="text-small text-ash">/ {line.name_fr}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-micro text-ash">
                    <span className="font-mono">{line.code}</span>
                    {line.treatment_count ? <Badge>{m.treatments({ n: line.treatment_count })}</Badge> : <span>{m.noTreatments}</span>}
                  </p>
                </div>
                <div className="col-start-2 min-w-0 md:col-start-auto md:w-64">
                  <Toggle checked={line.is_active} onChange={(v) => toggle(line, v)} label={line.is_active ? m.on : m.off} />
                </div>
                <div className="col-start-2 flex items-center gap-1 md:col-start-auto">
                  <OrderButton dir="up" label={m.moveUp({ name })} disabled={busy || i === 0} onClick={() => move(i, -1)} />
                  <OrderButton dir="down" label={m.moveDown({ name })} disabled={busy || i === lines.length - 1} onClick={() => move(i, 1)} />
                  <Btn className="ml-1 min-h-11" onClick={() => onEdit(line.code)} aria-label={m.editAria({ name })}>
                    {m.edit}
                  </Btn>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function OrderButton({ dir, label, disabled, onClick }: { dir: "up" | "down"; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full border border-glass text-pearl transition-colors hover:border-rose disabled:opacity-25"
    >
      <svg viewBox="0 0 16 16" className={clsx("size-4", dir === "down" && "rotate-180")} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3.5 10l4.5-4.5 4.5 4.5" />
      </svg>
    </button>
  );
}

type Form = { name_en: string; name_fr: string; code: string; codeTouched: boolean; tagline_en: string; tagline_fr: string; image_url: string | null; is_active: boolean };

/** Add or edit a business line. `line: null` adds one. */
export function BusinessLineSheet({
  open,
  line,
  nextOrder,
  onClose,
  onSaved,
}: {
  open: boolean;
  line: BusinessLine | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { a, locale } = useAdminT();
  const m = a.catalog.lines;
  return (
    <Sheet open={open} onClose={onClose} title={line ? m.sheetEdit({ name: lineName(line, locale) }) : m.sheetNew} description={m.sheetIntro}>
      {open ? <LineForm key={line?.code ?? "new"} line={line} nextOrder={nextOrder} onClose={onClose} onSaved={onSaved} /> : null}
    </Sheet>
  );
}

function LineForm({ line, nextOrder, onClose, onSaved }: { line: BusinessLine | null; nextOrder: number; onClose: () => void; onSaved: () => void }) {
  const { a, err } = useAdminT();
  const m = a.catalog.lines;
  const toast = useToast();
  const [f, setF] = useState<Form>({
    name_en: line?.name_en ?? "",
    name_fr: line?.name_fr ?? "",
    code: line?.code ?? "",
    codeTouched: Boolean(line),
    tagline_en: line?.tagline_en ?? "",
    tagline_fr: line?.tagline_fr ?? "",
    image_url: line?.image_url ?? null,
    is_active: line?.is_active ?? true,
  });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [inUse, setInUse] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const errors = {
    name_en: !f.name_en.trim() ? m.required : null,
    name_fr: !f.name_fr.trim() ? m.required : null,
    code: line ? null : !CODE_RE.test(f.code) ? m.codeBad : null,
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const save = async () => {
    setTried(true);
    setProblem(null);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    const body = {
      name_en: f.name_en.trim(),
      name_fr: f.name_fr.trim(),
      tagline_en: f.tagline_en.trim() || null,
      tagline_fr: f.tagline_fr.trim() || null,
      image_url: f.image_url,
    };
    try {
      if (line) {
        await patchLine(line.code, body);
        toast(m.saved);
      } else {
        await api<BusinessLine>("/admin/business-lines", { method: "POST", auth: true, body: { ...body, code: f.code, display_order: nextOrder, is_active: f.is_active } });
        invalidateBusinessLines();
        toast(m.created({ name: body.name_en }));
      }
      onSaved();
      onClose();
    } catch (e) {
      setProblem(err(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!line) return;
    setProblem(null);
    try {
      await api(path(line.code), { method: "DELETE", auth: true });
      invalidateBusinessLines();
      toast(m.deleted({ name: line.name_en }));
      onSaved();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.code === "BUSINESS_LINE_IN_USE") setInUse(true);
      else setProblem(err(e));
    }
  };

  const switchOff = async () => {
    if (!line) return;
    try {
      await patchLine(line.code, { is_active: false });
      toast(m.switchedOff({ name: line.name_en }));
      onSaved();
      onClose();
    } catch (e) {
      setProblem(err(e));
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={m.nameEn} error={show("name_en")}>
          <Input
            value={f.name_en}
            placeholder={m.nameEnPlaceholder}
            onChange={(e) => {
              const v = e.target.value;
              setF((x) => ({ ...x, name_en: v, code: x.codeTouched ? x.code : suggestCode(v) }));
            }}
          />
        </Field>
        <Field label={m.nameFr} error={show("name_fr")}>
          <Input value={f.name_fr} placeholder={m.nameFrPlaceholder} onChange={(e) => set("name_fr", e.target.value)} />
        </Field>
      </div>
      <Field label={m.code} hint={line ? m.codeLocked : m.codeHint} error={show("code")}>
        <Input
          value={f.code}
          disabled={Boolean(line)}
          maxLength={32}
          autoCapitalize="characters"
          spellCheck={false}
          className="font-mono uppercase"
          onChange={(e) => setF((x) => ({ ...x, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""), codeTouched: true }))}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={m.taglineEn}>
          <Input value={f.tagline_en} placeholder={m.taglinePlaceholder} onChange={(e) => set("tagline_en", e.target.value)} />
        </Field>
        <Field label={m.taglineFr}>
          <Input value={f.tagline_fr} onChange={(e) => set("tagline_fr", e.target.value)} />
        </Field>
      </div>
      <ChoicePhoto value={f.image_url} onChange={(url) => set("image_url", url)} label={m.photoLabel} hint={m.photoHint} />
      {!line ? <Toggle checked={f.is_active} onChange={(v) => set("is_active", v)} label={m.showNow} hint={m.showNowHint} /> : null}
      {line?.is_system ? <p className="text-micro text-ash">{m.systemNote}</p> : null}

      {problem ? (
        <p role="alert" className="petal-sm border border-magenta/40 bg-magenta/10 px-4 py-3 text-small">
          {problem}
        </p>
      ) : null}
      {inUse && line ? (
        <div role="alert" className="petal-sm space-y-3 border border-magenta/40 bg-magenta/10 px-4 py-3 text-small">
          <p>{m.inUse}</p>
          {line.is_active ? (
            <Btn variant="primary" className="min-h-11" onClick={switchOff}>
              {m.switchOffInstead}
            </Btn>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-glass pt-5">
        {line && !line.is_system ? (
          <ConfirmButton confirmLabel={m.confirmDelete} onConfirm={remove}>
            {m.delete}
          </ConfirmButton>
        ) : (
          <span />
        )}
        <Btn variant="primary" className="min-h-11" disabled={busy} onClick={save}>
          {line ? m.save : m.create}
        </Btn>
      </div>
    </div>
  );
}

/**
 * Options for a "type of treatment" select: every business line (switched-off ones marked), in order,
 * plus `keep` codes already saved on the record that are no longer lines (so a save doesn't change them).
 */
export function useLineOptions(keep: (string | null | undefined)[] = []) {
  const { a } = useAdminT();
  const { lines, label } = useBusinessLines({ scope: "admin" });
  const codes = (lines ?? []).map((l) => l.code);
  const extra = keep.filter((c): c is string => Boolean(c) && !codes.includes(c!));
  return {
    lines,
    label,
    options: [
      ...(lines ?? []).map((l) => ({ code: l.code, label: l.is_active ? label(l.code) : a.catalog.lines.offOption({ name: label(l.code) }) })),
      ...[...new Set(extra)].map((c) => ({ code: c, label: label(c) })),
    ],
  };
}
