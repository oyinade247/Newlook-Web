"use client";

import { useEffect, useRef, useState } from "react";

import { Btn, Field, InlineError, Input, Panel, Skeleton, Textarea, useAction, useResource } from "@/components/admin/kit";
import { api, mediaUrl } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

import { ACCEPTED_IMAGES, normalizeCiPhone, uploadStudioMedia } from "./shared";
import type { SiteBranding } from "./types";

type TextKey = "brand_name" | "hero_headline" | "hero_subheadline" | "instagram_url" | "tiktok_url" | "whatsapp_e164" | "primary_color_hex" | "accent_color_hex";
type Form = Record<TextKey, string>;
type LogoKey = "logo_light_url" | "logo_dark_url" | "favicon_url";

const toForm = (b: SiteBranding): Form => ({
  brand_name: b.brand_name,
  hero_headline: b.hero_headline,
  hero_subheadline: b.hero_subheadline,
  instagram_url: b.instagram_url ?? "",
  tiktok_url: b.tiktok_url ?? "",
  whatsapp_e164: b.whatsapp_e164 ?? "",
  primary_color_hex: b.primary_color_hex,
  accent_color_hex: b.accent_color_hex,
});

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function BrandingPanel() {
  const branding = useResource(() => api<SiteBranding>("/public/branding", { cache: "no-store" }));
  const run = useAction();
  const { a, t } = useAdminT();
  const m = a.brand.branding;
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (branding.data) setForm(toForm(branding.data));
  }, [branding.data]);

  if (branding.loading && !branding.data) return <Panel title={m.title}><Skeleton rows={5} /></Panel>;
  if (branding.error || !branding.data || !form) {
    return (
      <Panel title={m.title}>
        <InlineError error={branding.error ?? m.loadError} onRetry={branding.reload} />
      </Panel>
    );
  }

  const current = toForm(branding.data);
  const changed = (Object.keys(form) as TextKey[]).filter((k) => form[k].trim() !== current[k].trim());
  const set = (k: TextKey, v: string) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const whatsapp = form.whatsapp_e164.trim() ? normalizeCiPhone(form.whatsapp_e164) : "";
  const errors: Partial<Record<TextKey, string>> = {
    brand_name: form.brand_name.trim() ? undefined : m.errors.studioName,
    hero_headline: !form.hero_headline.trim() ? m.errors.headline : form.hero_headline.length > 180 ? m.errors.headlineLong : undefined,
    hero_subheadline: form.hero_subheadline.trim() ? undefined : m.errors.subheadline,
    instagram_url: !form.instagram_url.trim() || /^https?:\/\/\S+$/.test(form.instagram_url.trim()) ? undefined : m.errors.instagram,
    tiktok_url: !form.tiktok_url.trim() || /^https:\/\/(www\.|vm\.|vt\.)?tiktok\.com\/\S*$/.test(form.tiktok_url.trim()) ? undefined : m.errors.tiktok,
    whatsapp_e164: whatsapp === null ? m.errors.whatsapp : undefined,
    primary_color_hex: HEX.test(form.primary_color_hex) ? undefined : m.errors.primary,
    accent_color_hex: HEX.test(form.accent_color_hex) ? undefined : m.errors.accent,
  };
  const valid = Object.values(errors).every((e) => !e);

  const save = async () => {
    if (!valid || !changed.length) return;
    const body: Record<string, string | null> = {};
    for (const k of changed) {
      const v = form[k].trim();
      if (k === "whatsapp_e164") body[k] = v ? whatsapp || null : null;
      else if (k === "instagram_url" || k === "tiktok_url") body[k] = v || null;
      else body[k] = k.endsWith("_hex") ? v.toUpperCase() : v;
    }
    setSaving(true);
    const saved = await run(() => api<SiteBranding>("/admin/branding", { method: "PATCH", auth: true, body }), m.saved);
    setSaving(false);
    if (saved) branding.setData(saved);
  };

  const saveLogo = async (key: LogoKey, file: File) => {
    const saved = await run(async () => {
      const up = await uploadStudioMedia(file);
      return api<SiteBranding>("/admin/branding", { method: "PATCH", auth: true, body: { [key]: up.media_url } });
    }, m.uploaded);
    if (saved) branding.setData(saved);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Panel title={m.detailsTitle} description={m.detailsDescription}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={m.studioName} error={errors.brand_name} className="sm:col-span-2">
            <Input value={form.brand_name} maxLength={120} onChange={(e) => set("brand_name", e.target.value)} />
          </Field>
          <Field label={m.headline} hint={m.headlineCount({ n: form.hero_headline.length, max: 180 })} error={errors.hero_headline} className="sm:col-span-2">
            <Input value={form.hero_headline} maxLength={180} onChange={(e) => set("hero_headline", e.target.value)} />
          </Field>
          <Field label={m.subheadline} hint={m.subheadlineHint} error={errors.hero_subheadline} className="sm:col-span-2">
            <Textarea rows={3} value={form.hero_subheadline} onChange={(e) => set("hero_subheadline", e.target.value)} />
          </Field>
          <Field label={m.instagram} hint={m.instagramHint} error={errors.instagram_url}>
            <Input type="url" value={form.instagram_url} onChange={(e) => set("instagram_url", e.target.value)} placeholder="https://instagram.com/newlook" />
          </Field>
          <Field label={m.tiktok} hint={m.tiktokHint} error={errors.tiktok_url}>
            <Input type="url" value={form.tiktok_url} onChange={(e) => set("tiktok_url", e.target.value)} placeholder="https://www.tiktok.com/@newlookspa" />
          </Field>
          <Field label={m.whatsapp} hint={m.whatsappHint} error={errors.whatsapp_e164}>
            <Input type="tel" value={form.whatsapp_e164} onChange={(e) => set("whatsapp_e164", e.target.value)} placeholder="+225 07 00 00 00 00" />
          </Field>
          <ColourField label={m.primary} hint={m.primaryHint} value={form.primary_color_hex} error={errors.primary_color_hex} onChange={(v) => set("primary_color_hex", v)} />
          <ColourField label={m.accent} hint={m.accentHint} value={form.accent_color_hex} error={errors.accent_color_hex} onChange={(v) => set("accent_color_hex", v)} />
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          {changed.length ? (
            <Btn variant="quiet" onClick={() => setForm(current)}>
              {m.discard}
            </Btn>
          ) : null}
          <Btn variant="primary" onClick={save} disabled={saving || !valid || !changed.length}>
            {saving ? t.common.saving : t.common.saveChanges}
          </Btn>
        </div>
      </Panel>

      <Panel title={m.logosTitle} description={m.logosDescription}>
        <div className="space-y-5">
          <LogoRow label={m.lightLogo} hint={m.lightLogoHint} src={branding.data.logo_light_url} swatch="both" onFile={(f) => saveLogo("logo_light_url", f)} />
          <LogoRow label={m.darkLogo} hint={m.darkLogoHint} src={branding.data.logo_dark_url} swatch="both" onFile={(f) => saveLogo("logo_dark_url", f)} />
          <LogoRow label={m.favicon} hint={m.faviconHint} src={branding.data.favicon_url} swatch="both" small onFile={(f) => saveLogo("favicon_url", f)} />
        </div>
      </Panel>
    </div>
  );
}

function ColourField({ label, hint, value, error, onChange }: { label: string; hint: string; value: string; error?: string; onChange: (v: string) => void }) {
  const { a } = useAdminT();
  return (
    <Field label={label} hint={hint} error={error}>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={a.brand.branding.colourPicker({ label })}
          value={HEX.test(value) ? value : "#000000"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="petal-sm h-[42px] w-12 shrink-0 cursor-pointer border border-glass bg-charcoal-2 p-1"
        />
        <Input value={value} onChange={(e) => onChange(e.target.value)} maxLength={7} className="font-mono uppercase" />
      </div>
    </Field>
  );
}

function LogoRow({ label, hint, src, swatch, small, onFile }: { label: string; hint: string; src: string; swatch: "dark" | "light" | "both"; small?: boolean; onFile: (f: File) => Promise<void> }) {
  const { a } = useAdminT();
  const m = a.brand.branding;
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const url = mediaUrl(src);
  const broken = failed === url;
  const tile = (bg: "dark" | "light") => (
    <div className={`petal-sm flex h-20 flex-1 items-center justify-center border border-glass p-3 ${bg === "dark" ? "bg-obsidian" : "bg-[#F6F1EC]"}`}>
      {url && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={bg === "dark" ? m.logoOnDark({ label }) : m.logoOnLight({ label })} onError={() => setFailed(url)} className={small ? "size-10 object-contain" : "max-h-full max-w-full object-contain"} />
      ) : (
        <span className={bg === "dark" ? "text-micro text-ash" : "text-micro text-obsidian/60"}>{url ? m.imageMissing : m.noImage}</span>
      )}
    </div>
  );
  return (
    <div>
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className="text-small">{label}</p>
          <p className="text-micro text-ash">{hint}</p>
        </div>
        <Btn className="h-9 shrink-0" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? m.uploading : m.uploadNew}
        </Btn>
        <input
          ref={input}
          type="file"
          accept={ACCEPTED_IMAGES}
          className="sr-only"
          aria-label={m.uploadAria({ label })}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            setBusy(true);
            await onFile(f);
            setBusy(false);
          }}
        />
      </div>
      <div className="flex gap-2">
        {swatch !== "light" ? tile("dark") : null}
        {swatch !== "dark" ? tile("light") : null}
      </div>
    </div>
  );
}
