"use client";

import { useRef, useState } from "react";

import { Btn, ConfirmButton, InlineError } from "@/components/admin/kit";
import { num } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { adminMessages } from "@/lib/i18n/admin";
import { useAdminT } from "@/lib/i18n/admin/client";

import { RawProblem, rawRequest, type CertificateTemplate, type TemplateMeta } from "../shared";
import { PillGroup } from "../ui";
import { useProtectedImage } from "./TemplateThumb";

/** Plain-words versions of the API's artwork errors, in `locale`. */
export function uploadErrorMessage(code: string, fallback: string, meta: TemplateMeta | null, locale: Locale): string {
  const msgs = adminMessages[locale];
  const m = msgs.certificates.background;
  const mb = Math.round((meta?.upload.max_bytes ?? 5 * 1024 * 1024) / (1024 * 1024));
  const px = meta?.upload.max_dimension_px ?? 8000;
  switch (code) {
    case "IMAGE_TOO_LARGE":
      return m.tooLarge({ mb });
    case "IMAGE_DIMENSIONS_OUT_OF_RANGE":
      return m.tooBig({ px: num(px, locale) });
    case "STALE_TEMPLATE_VERSION":
      return msgs.academy.stale;
    default:
      return m.errors[code] ?? fallback;
  }
}

export function BackgroundControl({
  template,
  meta,
  fit,
  opacity,
  onFit,
  onOpacity,
  onTemplate,
  onStale,
  disabled,
}: {
  template: CertificateTemplate;
  meta: TemplateMeta | null;
  fit: string;
  opacity: number;
  onFit: (v: string) => void;
  onOpacity: (v: number) => void;
  onTemplate: (t: CertificateTemplate, message: string) => void;
  onStale: () => void;
  disabled?: boolean;
}) {
  const { a, t, locale } = useAdminT();
  const m = a.certificates.background;
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bg = template.background;
  const thumb = useProtectedImage(bg?.url ?? null, bg?.sha256);
  const types = meta?.upload.content_types ?? ["image/jpeg", "image/png"];
  const maxBytes = meta?.upload.max_bytes ?? 5 * 1024 * 1024;

  const handle = async (e: unknown) => {
    if (e instanceof RawProblem) {
      setError(uploadErrorMessage(e.code, e.message, meta, locale));
      if (e.code === "STALE_TEMPLATE_VERSION") onStale();
    } else setError(m.uploadFailed);
  };

  const upload = async (file: File) => {
    setError(null);
    if (file.type && !types.includes(file.type)) return setError(uploadErrorMessage("UNSUPPORTED_IMAGE_FORMAT", "", meta, locale));
    if (file.size > maxBytes) return setError(uploadErrorMessage("IMAGE_TOO_LARGE", "", meta, locale));
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file, file.name);
      form.append("expected_version", String(template.version));
      const res = await rawRequest(`/admin/academy/certificate-templates/${template.id}/background`, { method: "POST", body: form });
      onTemplate((await res.json()) as CertificateTemplate, m.uploaded);
    } catch (e) {
      await handle(e);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const remove = async () => {
    setError(null);
    try {
      const res = await rawRequest(`/admin/academy/certificate-templates/${template.id}/background?expected_version=${template.version}`, { method: "DELETE" });
      onTemplate((await res.json()) as CertificateTemplate, m.removed);
    } catch (e) {
      await handle(e);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="petal-sm grid size-20 shrink-0 place-items-center overflow-hidden border border-glass bg-charcoal-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumb ? <img src={thumb} alt={m.currentAlt} className="size-full object-cover" /> : <span className="px-2 text-center text-micro text-ash">{bg ? t.common.loading : m.none}</span>}
        </div>
        <div className="min-w-0 space-y-2">
          <p className="text-small">{bg ? m.info({ type: bg.content_type === "image/png" ? "PNG" : "JPEG", w: bg.width_px, h: bg.height_px }) : m.intro}</p>
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => input.current?.click()} disabled={busy || disabled}>
              {busy ? m.uploading : bg ? m.replace : m.upload}
            </Btn>
            {bg ? (
              <ConfirmButton variant="quiet" confirmLabel={m.removeConfirm} onConfirm={remove} disabled={busy || disabled}>
                {t.common.remove}
              </ConfirmButton>
            ) : null}
          </div>
        </div>
        <input
          ref={input}
          type="file"
          accept={types.join(",")}
          className="sr-only"
          aria-label={m.chooseAria}
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
      </div>
      <p className="text-micro text-ash">{m.rules({ mb: Math.round(maxBytes / (1024 * 1024)) })}</p>
      {error ? <InlineError error={error} /> : null}
      {bg ? (
        <>
          <div>
            <span className="mb-1.5 block text-small text-ash">{m.fitLabel}</span>
            <PillGroup label={m.fitAria} value={fit} onChange={onFit} options={(meta?.background_fits ?? ["cover", "contain", "stretch"]).map((v) => ({ value: v, label: m.fit[v]?.label ?? v, title: m.fit[v]?.title }))} />
          </div>
          <label className="block">
            <span className="mb-1.5 flex justify-between text-small text-ash">
              <span>{m.strength}</span>
              <span className="tabular-nums text-pearl">{Math.round(opacity * 100)}%</span>
            </span>
            <input type="range" min={5} max={100} step={5} value={Math.round(opacity * 100)} onChange={(e) => onOpacity(Number(e.target.value) / 100)} className="w-full accent-magenta" />
          </label>
        </>
      ) : null}
    </div>
  );
}
