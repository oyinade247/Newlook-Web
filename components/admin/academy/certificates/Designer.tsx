"use client";

import clsx from "clsx";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Badge, Btn, Field, Input, InlineError, PageHeader, Panel, Select, Skeleton, Textarea, Toggle, useAction, useResource, useToast } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

import { RawProblem, rawRequest, schemaLimit, shortDate, type CertificateDesign, type CertificateTemplate, type FieldErrors, type FontSpec, type Paged, type TemplateMeta } from "../shared";
import { FormGroup, PillGroup } from "../ui";
import { BackgroundControl } from "./BackgroundControl";
import { cssFamily } from "./TemplateThumb";
import { usePreview } from "./usePreview";

type Draft = { name: string; orientation: "LANDSCAPE" | "PORTRAIT"; design: CertificateDesign };
type TextEl = HTMLInputElement | HTMLTextAreaElement;
/** The kit's Input passes `ref` through at runtime (React 19 ref-as-prop); this just types it. */
const RefInput = Input as unknown as (p: React.InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<TextEl> }) => React.ReactElement;

/* ------------------------------------------------------------------------------- helpers */

function setIn<T>(obj: T, path: (string | number)[], value: unknown): T {
  if (!path.length) return value as T;
  const [head, ...rest] = path;
  if (Array.isArray(obj)) {
    const copy = [...obj];
    copy[head as number] = setIn(copy[head as number], rest, value);
    return copy as T;
  }
  const o = obj as Record<string, unknown>;
  return { ...o, [head as string]: setIn(o[head as string], rest, value) } as T;
}
const getIn = (obj: unknown, path: (string | number)[]): unknown => path.reduce<unknown>((o, k) => (o as Record<string | number, unknown>)?.[k], obj);
const parsePath = (key: string) => key.split(".").map((p) => (/^\d+$/.test(p) ? Number(p) : p));

function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [x = 1, y = 0] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const HEX = /^#[0-9a-f]{6}$/i;

/** Labels and hints: a.certificates.wording.fields / hints, a.certificates.colours.roles. */
const TEXT_FIELDS: { key: keyof CertificateDesign["text"]; multiline?: boolean }[] = [
  { key: "subtitle" },
  { key: "title" },
  { key: "intro" },
  { key: "recipient" },
  { key: "body", multiline: true },
  { key: "footer" },
];

const COLOUR_ROLES: (keyof CertificateDesign["palette"])[] = ["primary", "accent", "text", "background"];

/* ------------------------------------------------------------------------------- page */

export function Designer({ id }: { id: string }) {
  const { a, t: tr, locale } = useAdminT();
  const m = a.certificates.designer;
  const toast = useToast();
  const act = useAction();
  const meta = useResource(() => api<TemplateMeta>("/admin/academy/certificate-templates/meta", { auth: true, cache: "no-store" }), []);
  const res = useResource(async () => {
    const [template, list] = await Promise.all([
      api<CertificateTemplate>(`/admin/academy/certificate-templates/${id}`, { auth: true, cache: "no-store" }),
      api<Paged<CertificateTemplate>>("/admin/academy/certificate-templates?limit=200", { auth: true, cache: "no-store" }).catch(() => ({ items: [] as CertificateTemplate[] })),
    ]);
    return { template, list: list.items };
  }, [id]);

  const [tpl, setTpl] = useState<CertificateTemplate | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<{ message: string; fields: FieldErrors } | null>(null);

  useEffect(() => {
    if (!res.data) return;
    const t = res.data.template;
    setTpl(t);
    setDraft({ name: t.name, orientation: t.orientation, design: t.design });
    setSaveError(null);
  }, [res.data]);

  const savedJson = tpl ? JSON.stringify({ name: tpl.name, orientation: tpl.orientation, design: tpl.design }) : "";
  const dirty = Boolean(draft && tpl && JSON.stringify(draft) !== savedJson);
  const archived = tpl?.status === "ARCHIVED";
  const preview = usePreview(id, draft?.design ?? null, draft?.orientation ?? null, `${tpl?.background?.sha256 ?? "none"}`);
  const fields = { ...(saveError?.fields ?? {}), ...preview.fields };

  const set = useCallback((path: (string | number)[], value: unknown) => setDraft((d) => (d ? { ...d, design: setIn(d.design, path, value) } : d)), []);

  const save = useCallback(async () => {
    if (!tpl || !draft || !dirty || archived) return;
    setSaving(true);
    setSaveError(null);
    try {
      const r = await rawRequest(`/admin/academy/certificate-templates/${tpl.id}`, {
        method: "PATCH",
        body: { expected_version: tpl.version, name: draft.name.trim(), orientation: draft.orientation, design: draft.design },
      });
      const next = (await r.json()) as CertificateTemplate;
      setTpl(next);
      setDraft({ name: next.name, orientation: next.orientation, design: next.design });
      toast(m.saved);
    } catch (e) {
      if (e instanceof RawProblem && e.status === 409 && /STALE/.test(e.code)) {
        toast(a.academy.stale, "error");
        void res.reload();
      } else if (e instanceof RawProblem) {
        setSaveError({ message: e.message, fields: e.fields });
        toast(m.couldntSave({ message: e.message }), "error");
      } else toast(m.couldntSaveOffline, "error");
    } finally {
      setSaving(false);
    }
  }, [tpl, draft, dirty, archived, toast, res, m, a.academy.stale]);

  // Ctrl/Cmd+S saves; leaving with unsaved edits asks first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [save, dirty]);

  if ((res.error && !res.data) || (meta.error && !meta.data)) {
    return (
      <>
        <PageHeader title={m.pageTitle} />
        <InlineError error={res.error ?? meta.error ?? ""} onRetry={() => void Promise.all([res.reload(), meta.reload()])} />
      </>
    );
  }
  if (!tpl || !draft || !meta.data) {
    return (
      <>
        <PageHeader title={m.pageTitle} description={m.loading} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <Skeleton rows={6} />
          <div className="petal aspect-[297/210] animate-pulse bg-charcoal" />
        </div>
      </>
    );
  }

  const md = meta.data;
  const others = (res.data?.list ?? []).filter((t) => t.id !== tpl.id);

  return (
    <>
      <div className="mb-3">
        <Link href="/admin/certificates" className="text-small text-ash hover:text-pearl">
          {m.allDesigns}
        </Link>
      </div>
      <PageHeader
        title={draft.name.trim() || m.untitled}
        description={m.updated({ date: shortDate(tpl.updated_at_utc, locale, true) })}
        actions={
          <>
            {!tpl.is_default && !archived ? (
              <Btn
                disabled={dirty}
                title={dirty ? m.saveFirst : undefined}
                onClick={async () => {
                  const next = await act(() => api<CertificateTemplate>(`/admin/academy/certificate-templates/${tpl.id}/set-default`, { method: "POST", auth: true }), a.certificates.list.nowDefault({ name: tpl.name }));
                  if (next) setTpl(next);
                }}
              >
                {m.makeDefault}
              </Btn>
            ) : null}
            <Btn variant="primary" onClick={save} disabled={!dirty || saving || archived}>
              {saving ? tr.common.saving : m.saveDesign}
            </Btn>
          </>
        }
      />
      <div className="-mt-4 mb-6 flex flex-wrap gap-2">
        {tpl.is_default ? <Badge tone="positive">{m.defaultBadge}</Badge> : null}
        {archived ? <Badge tone="negative">{m.archivedBadge}</Badge> : null}
        {dirty ? <Badge tone="attention">{m.unsaved}</Badge> : <Badge>{m.allSaved}</Badge>}
      </div>
      {archived ? (
        <div className="mb-6">
          <InlineError error={m.archivedNote} />
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {/* ------------------------------------------------ controls */}
        <Panel className="space-y-6 lg:order-1">
          <fieldset disabled={archived} className="space-y-6">
            {saveError ? <InlineError error={m.couldntSave({ message: saveError.message })} /> : null}

            <FormGroup title={m.namePage}>
              <Field label={m.designName} hint={m.designNameHint}>
                <Input value={draft.name} maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </Field>
              <div>
                <span className="mb-1.5 block text-small text-ash">{m.page}</span>
                <PillGroup
                  label={m.pageOrientation}
                  value={draft.orientation}
                  onChange={(v) => setDraft({ ...draft, orientation: v })}
                  options={(md.orientations as Draft["orientation"][]).map((o) => ({ value: o, label: a.certificates.orientation[o] ?? o }))}
                />
              </div>
            </FormGroup>

            <WordingGroup design={draft.design} meta={md} fields={fields} set={set} />

            <ColoursGroup design={draft.design} others={others} defaultDesign={md.default_design} set={set} setPalette={(p) => set(["palette"], p)} />

            <FormGroup title={m.type}>
              {(["title", "recipient", "body"] as const).map((k) => (
                <FontRow
                  key={k}
                  label={k === "title" ? m.fontTitle : k === "recipient" ? m.fontRecipient : m.fontBody}
                  spec={draft.design.fonts[k]}
                  families={md.font_families}
                  size={draft.design.font_sizes[k]}
                  min={schemaLimit(md, ["font_sizes", k], "minimum") ?? 8}
                  max={schemaLimit(md, ["font_sizes", k], "maximum") ?? 64}
                  onSpec={(spec) => set(["fonts", k], spec)}
                  onSize={(v) => set(["font_sizes", k], v)}
                />
              ))}
              <SizeSlider
                label={m.subtitleSize}
                value={draft.design.font_sizes.subtitle}
                min={schemaLimit(md, ["font_sizes", "subtitle"], "minimum") ?? 8}
                max={schemaLimit(md, ["font_sizes", "subtitle"], "maximum") ?? 32}
                onChange={(v) => set(["font_sizes", "subtitle"], v)}
              />
            </FormGroup>

            <FormGroup title={m.layout}>
              <div>
                <span className="mb-1.5 block text-small text-ash">{m.border}</span>
                <PillGroup label={m.borderStyle} value={draft.design.border_style} onChange={(v) => set(["border_style"], v)} options={md.border_styles.map((b) => ({ value: b, label: a.certificates.border[b] ?? b }))} />
              </div>
              <div>
                <span className="mb-1.5 block text-small text-ash">{m.textAlign}</span>
                <PillGroup label={m.textAlign} value={draft.design.text_align} onChange={(v) => set(["text_align"], v)} options={md.text_alignments.map((x) => ({ value: x, label: a.certificates.align[x] ?? x }))} />
              </div>
              <Toggle checked={draft.design.show_certificate_number} onChange={(v) => set(["show_certificate_number"], v)} label={m.showNumber} hint={m.showNumberHint} />
              <Toggle checked={draft.design.show_qr_placeholder} onChange={(v) => set(["show_qr_placeholder"], v)} label={m.showQr} />
            </FormGroup>

            <SignaturesGroup design={draft.design} meta={md} fields={fields} set={set} />

            <FormGroup title={m.artwork} description={m.artworkDescription}>
              <BackgroundControl
                template={tpl}
                meta={md}
                fit={draft.design.background.fit}
                opacity={draft.design.background.opacity}
                onFit={(v) => set(["background", "fit"], v)}
                onOpacity={(v) => set(["background", "opacity"], v)}
                onTemplate={(next, message) => {
                  setTpl((cur) => (cur ? { ...cur, version: next.version, background: next.background, updated_at_utc: next.updated_at_utc } : next));
                  toast(message);
                }}
                onStale={() => void res.reload()}
                disabled={archived}
              />
            </FormGroup>
          </fieldset>
        </Panel>

        {/* ------------------------------------------------ preview */}
        <div className="order-first lg:sticky lg:top-6 lg:order-2">
          <PreviewPane state={preview} orientation={draft.orientation} />
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------------------- preview */

function PreviewPane({ state, orientation }: { state: ReturnType<typeof usePreview>; orientation: string }) {
  const { a } = useAdminT();
  const m = a.certificates.preview;
  return (
    <section aria-label={m.aria} className="petal border border-glass bg-charcoal p-3 md:p-4">
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <h2 className="font-display text-lg">{m.title}</h2>
        <div className="flex items-center gap-3">
          <span aria-live="polite" className={clsx("text-micro text-ash transition-opacity", state.loading ? "opacity-100" : "opacity-0")}>
            {m.updating}
          </span>
          {state.url ? (
            <a href={state.url} target="_blank" rel="noreferrer" className="text-micro text-magenta hover:text-rose">
              {m.openPdf}
            </a>
          ) : null}
        </div>
      </div>
      {state.error ? (
        <div className="mb-3">
          <InlineError error={state.error} onRetry={state.refresh} />
        </div>
      ) : null}
      <div className={clsx("relative overflow-hidden rounded-lg bg-charcoal-2", orientation === "PORTRAIT" ? "aspect-[210/297] max-h-[78vh] mx-auto" : "aspect-[297/210]")}>
        {state.url ? (
          <iframe key={state.url} src={`${state.url}#toolbar=0&navpanes=0&view=Fit`} title={m.iframeTitle} className={clsx("size-full transition-opacity duration-200", state.loading || state.error ? "opacity-60" : "opacity-100")} />
        ) : (
          <div className="grid size-full place-items-center text-small text-ash">{state.error ? m.none : m.preparing}</div>
        )}
      </div>
      <p className="mt-3 px-1 text-micro text-ash">{m.sampleNote}</p>
    </section>
  );
}

/* ------------------------------------------------------------------------------- wording + placeholders */

type SetFn = (path: (string | number)[], value: unknown) => void;

/** Remembers the last text field and caret so placeholder chips insert where the cursor was. */
function useCaretInsert(design: CertificateDesign, set: SetFn, fallbackKey: string) {
  const refs = useRef(new Map<string, TextEl>());
  const [active, setActive] = useState(fallbackKey);
  const caret = useRef<{ start: number; end: number } | null>(null);
  const register = (key: string) => (el: TextEl | null) => {
    if (el) refs.current.set(key, el);
    else refs.current.delete(key);
  };
  const track = (key: string) => ({
    onFocus: () => setActive(key),
    onSelect: (e: React.SyntheticEvent<TextEl>) => {
      caret.current = { start: e.currentTarget.selectionStart ?? 0, end: e.currentTarget.selectionEnd ?? 0 };
    },
    onBlur: (e: React.FocusEvent<TextEl>) => {
      caret.current = { start: e.currentTarget.selectionStart ?? 0, end: e.currentTarget.selectionEnd ?? 0 };
    },
  });
  const insert = (token: string) => {
    const el = refs.current.get(active);
    const path = parsePath(active);
    const value = String(getIn(design, path) ?? "");
    const focused = el && document.activeElement === el;
    const start = focused ? (el.selectionStart ?? value.length) : (caret.current?.start ?? value.length);
    const end = focused ? (el.selectionEnd ?? start) : (caret.current?.end ?? start);
    const next = value.slice(0, start) + token + value.slice(end);
    set(path, el?.maxLength && el.maxLength > 0 ? next.slice(0, el.maxLength) : next);
    const pos = start + token.length;
    caret.current = { start: pos, end: pos };
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };
  return { register, track, insert, active };
}

function PlaceholderChips({ placeholders, onInsert, target }: { placeholders: string[]; onInsert: (t: string) => void; target: string }) {
  const { a } = useAdminT();
  const m = a.certificates.wording;
  const help = a.certificates.placeholderHelp;
  return (
    <div className="petal-sm border border-glass bg-charcoal-2 p-3">
      <p className="mb-2 text-micro text-ash">
        {m.chipsBefore}
        <span className="text-pearl">{target}</span>
        {m.chipsAfter}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {placeholders.map((p) => (
          <button
            key={p}
            type="button"
            title={help[p] ?? p}
            aria-label={m.insertAria({ token: p, help: help[p] ?? "" })}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert(p)}
            className="rounded-full border border-glass px-2.5 py-1 font-mono text-micro text-rose transition-colors hover:border-magenta/60 hover:bg-magenta/10 focus-visible:outline-2 focus-visible:outline-magenta"
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

function CountedField({ label, hint, error, value, max, children }: { label: string; hint?: string; error?: string; value: string; max?: number; children: React.ReactNode }) {
  const { a } = useAdminT();
  return (
    <Field label={label} error={error} hint={[hint, max ? a.certificates.wording.counter({ n: value.length, max }) : null].filter(Boolean).join(". ") || undefined}>
      {children}
    </Field>
  );
}

function WordingGroup({ design, meta, fields, set }: { design: CertificateDesign; meta: TemplateMeta; fields: FieldErrors; set: SetFn }) {
  const { a } = useAdminT();
  const w = a.certificates.wording;
  const caret = useCaretInsert(design, set, "text.body");
  const labelFor = (key: string) => {
    const f = TEXT_FIELDS.find((x) => `text.${x.key}` === key);
    if (f) return w.fields[f.key].toLowerCase();
    const sig = key.match(/^signatures\.(\d+)\.(label|name)$/);
    if (!sig) return w.targetText;
    const n = Number(sig[1]) + 1;
    return sig[2] === "label" ? w.targetSignatureRole({ n }) : w.targetSignatureName({ n });
  };
  return (
    <FormGroup title={w.title}>
        <PlaceholderChips placeholders={meta.placeholders} onInsert={caret.insert} target={labelFor(caret.active)} />
        {TEXT_FIELDS.map((f) => {
          const key = `text.${f.key}`;
          const max = schemaLimit(meta, ["text", f.key], "maxLength");
          const value = design.text[f.key];
          const common = {
            ref: caret.register(key),
            value,
            maxLength: max,
            "aria-invalid": Boolean(fields[key]) || undefined,
            onChange: (e: React.ChangeEvent<TextEl>) => set(["text", f.key], e.target.value),
            ...caret.track(key),
            className: clsx(fields[key] && "border-magenta"),
          };
          return (
            <CountedField key={f.key} label={w.fields[f.key]} hint={w.hints[f.key]} error={fields[key]} value={value} max={max}>
              {f.multiline ? <Textarea {...(common as React.ComponentProps<typeof Textarea>)} rows={3} /> : <Input {...(common as React.ComponentProps<typeof Input>)} />}
            </CountedField>
          );
        })}
    </FormGroup>
  );
}


/* ------------------------------------------------------------------------------- signatures */

function SignaturesGroup({ design, meta, fields, set }: { design: CertificateDesign; meta: TemplateMeta; fields: FieldErrors; set: SetFn }) {
  const { a, t: tr } = useAdminT();
  const m = a.certificates.signatures;
  const w = a.certificates.wording;
  const caret = useCaretInsert(design, set, "signatures.0.name");
  const sigN = Number(caret.active.split(".")[1]) + 1;
  const { min, max } = meta.signatures;
  const sigs = design.signatures;
  return (
    <FormGroup
      title={m.title}
      description={m.description({ min, max })}
      actions={
        <Btn className="shrink-0" disabled={sigs.length >= max} onClick={() => set(["signatures"], [...sigs, { label: m.defaultLabel, name: "" }])}>
          {m.add}
        </Btn>
      }
    >
      <PlaceholderChips placeholders={meta.placeholders} onInsert={caret.insert} target={caret.active.endsWith("label") ? w.targetSignatureRole({ n: sigN }) : w.targetSignatureName({ n: sigN })} />
      <ol className="space-y-3">
        {sigs.map((s, i) => (
          <li key={i} className="petal-sm border border-glass p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-micro text-ash">{m.item({ n: i + 1 })}</span>
              <Btn variant="quiet" className="h-8 px-2" disabled={sigs.length <= min} onClick={() => set(["signatures"], sigs.filter((_, j) => j !== i))} aria-label={m.removeAria({ n: i + 1 })}>
                {tr.common.remove}
              </Btn>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={m.role} error={fields[`signatures.${i}.label`]}>
                <RefInput ref={caret.register(`signatures.${i}.label`)} value={s.label} maxLength={60} onChange={(e) => set(["signatures", i, "label"], e.target.value)} {...caret.track(`signatures.${i}.label`)} placeholder={m.rolePlaceholder} />
              </Field>
              <Field label={m.name} error={fields[`signatures.${i}.name`]}>
                <RefInput ref={caret.register(`signatures.${i}.name`)} value={s.name} maxLength={80} onChange={(e) => set(["signatures", i, "name"], e.target.value)} {...caret.track(`signatures.${i}.name`)} placeholder="{educator_name}" />
              </Field>
            </div>
          </li>
        ))}
      </ol>
      {fields.signatures ? <p className="text-micro text-magenta">{fields.signatures}</p> : null}
    </FormGroup>
  );
}

/* ------------------------------------------------------------------------------- colours */

function ColoursGroup({ design, others, defaultDesign, set, setPalette }: { design: CertificateDesign; others: CertificateTemplate[]; defaultDesign: CertificateDesign; set: SetFn; setPalette: (p: CertificateDesign["palette"]) => void }) {
  const { a } = useAdminT();
  const m = a.certificates.colours;
  const classic = m.classic;
  const presets = useMemo(() => {
    const seen = new Set<string>();
    const list: { name: string; palette: CertificateDesign["palette"] }[] = [];
    for (const [name, palette] of [[classic, defaultDesign.palette] as const, ...others.map((t) => [t.name, t.design.palette] as const)]) {
      const key = JSON.stringify(palette).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ name, palette });
    }
    return list.slice(0, 8);
  }, [others, defaultDesign, classic]);
  const p = design.palette;
  const textRatio = contrast(p.text, p.background);
  const titleRatio = contrast(p.primary, p.background);

  return (
    <FormGroup title={m.title}>
      <div className="grid gap-4 sm:grid-cols-2">
        {COLOUR_ROLES.map((r) => (
          <ColourField key={r} label={m.roles[r].label} hint={m.roles[r].hint} value={p[r]} onChange={(v) => set(["palette", r], v)} />
        ))}
      </div>
      {textRatio < 4.5 || titleRatio < 3 ? (
        <p className="text-micro text-magenta">{textRatio < 4.5 ? m.lowContrastText : m.lowContrastTitle}</p>
      ) : null}
      {presets.length > 1 ? (
        <div>
          <span className="mb-1.5 block text-small text-ash">{m.presets}</span>
          <div className="flex flex-wrap gap-2">
            {presets.map((pr) => (
              <button
                key={pr.name}
                type="button"
                onClick={() => setPalette(pr.palette)}
                className="petal-sm flex items-center gap-2 border border-glass px-2.5 py-1.5 text-micro text-ash transition-colors hover:border-glass-strong hover:text-pearl focus-visible:outline-2 focus-visible:outline-magenta"
              >
                <span className="flex overflow-hidden rounded-full border border-glass">
                  {(["background", "primary", "accent", "text"] as const).map((k) => (
                    <span key={k} className="size-4" style={{ background: pr.palette[k] }} />
                  ))}
                </span>
                {pr.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </FormGroup>
  );
}

function ColourField({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const { a } = useAdminT();
  const m = a.certificates.colours;
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const valid = HEX.test(text);
  return (
    <div>
      <span className="mb-1.5 block text-small text-ash">{label}</span>
      <div className="flex items-center gap-2">
        <label className="relative size-10 shrink-0 cursor-pointer overflow-hidden rounded-full border border-glass-strong focus-within:outline-2 focus-within:outline-magenta" style={{ background: value }}>
          <span className="sr-only">{m.pick({ label })}</span>
          <input type="color" value={value.toLowerCase()} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
        <Input
          aria-label={m.codeAria({ label })}
          value={text}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
            setText(v);
            if (HEX.test(v)) onChange(v.toUpperCase());
          }}
          onBlur={() => !valid && setText(value)}
          className={clsx("font-mono uppercase", !valid && "border-magenta")}
        />
      </div>
      <span className="mt-1 block text-micro text-ash">{valid ? hint : m.invalid}</span>
    </div>
  );
}

/* ------------------------------------------------------------------------------- type */

function SizeSlider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const { a } = useAdminT();
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-small text-ash">
        <span>{a.certificates.fonts.size({ label })}</span>
        <span className="tabular-nums text-pearl">{value} pt</span>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-magenta" />
    </label>
  );
}

function FontRow({ label, spec, families, size, min, max, onSpec, onSize }: { label: string; spec: FontSpec; families: string[]; size: number; min: number; max: number; onSpec: (s: FontSpec) => void; onSize: (v: number) => void }) {
  const { a } = useAdminT();
  const m = a.certificates.fonts;
  return (
    <div className="petal-sm space-y-3 border border-glass p-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-small">{label}</span>
        <span className="truncate text-lede text-pearl/90" style={{ fontFamily: cssFamily(spec.family), fontWeight: spec.bold ? 700 : 400, fontStyle: spec.italic ? "italic" : "normal" }} aria-hidden>
          {m.sample}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label={m.fontAria({ label })} value={spec.family} onChange={(e) => onSpec({ ...spec, family: e.target.value })} className="w-auto min-w-0 flex-1">
          {families.map((f) => (
            <option key={f} value={f}>
              {m.family[f] ?? f}
            </option>
          ))}
        </Select>
        <StyleToggle label={m.bold} pressed={spec.bold} onClick={() => onSpec({ ...spec, bold: !spec.bold })} className="font-bold" />
        <StyleToggle label={m.italic} pressed={spec.italic} onClick={() => onSpec({ ...spec, italic: !spec.italic })} className="italic" />
      </div>
      <SizeSlider label={label} value={size} min={min} max={max} onChange={onSize} />
    </div>
  );
}

function StyleToggle({ label, pressed, onClick, className }: { label: string; pressed: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={clsx(
        "h-10 rounded-full border px-3.5 text-small transition-colors focus-visible:outline-2 focus-visible:outline-magenta",
        pressed ? "border-magenta/70 bg-magenta/12 text-pearl" : "border-glass text-ash hover:text-pearl",
        className,
      )}
    >
      {label}
    </button>
  );
}
