"use client";

import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";

import { useAdminT } from "@/lib/i18n/admin/client";

import { rawRequest, type CertificateDesign } from "../shared";

/** Same sample data the API uses for previews, so cards and the PDF read alike (the date follows the console language). */
export const SAMPLE_VALUES: Record<string, string> = {
  student_name: "Aminata Diabaté-Koné",
  program_title: "Signature Lash Mastery",
  cohort_code: "COH-SAMPLE-01",
  completion_date: "14 December 2026",
  certificate_number: "NL-CERT-PREVIEW",
  educator_name: "Fatou N'Diaye",
  studio_name: "NewLook Academy",
};
const SAMPLE_COMPLETION_DATE = "2026-12-14";

export const fillSample = (text: string, values: Record<string, string> = SAMPLE_VALUES) => text.replace(/\{([a-z_]+)\}/g, (m, k: string) => values[k] ?? m);

const FAMILY: Record<string, string> = {
  Times: '"Times New Roman", Times, serif',
  Helvetica: "Helvetica, Arial, sans-serif",
  Courier: '"Courier New", Courier, monospace',
};
export const cssFamily = (family: string) => FAMILY[family] ?? "serif";

/** Loads an auth-protected image (template artwork) as an object URL. */
export function useProtectedImage(path: string | null, cacheKey?: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return setUrl(null);
    let objectUrl: string | null = null;
    let cancelled = false;
    rawRequest(path.replace(/^\/api\/v1/, ""))
      .then((r) => r.blob())
      .then((b) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(b);
        setUrl(objectUrl);
      })
      .catch(() => !cancelled && setUrl(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, cacheKey]);
  return url;
}

/**
 * A miniature, CSS-drawn impression of a certificate design (palette, fonts, border, wording).
 * Used on the design cards; the designer shows the real PDF.
 */
export function TemplateThumb({ design, orientation, backgroundUrl, className }: { design: CertificateDesign; orientation: "LANDSCAPE" | "PORTRAIT"; backgroundUrl?: string | null; className?: string }) {
  const { fmt } = useAdminT();
  const values = useMemo(() => ({ ...SAMPLE_VALUES, completion_date: fmt.dateLong(SAMPLE_COMPLETION_DATE) }), [fmt]);
  const fill = (s: string) => fillSample(s, values);
  const { palette: p, fonts, text } = design;
  const align = design.text_align as "left" | "center" | "right";
  const landscape = orientation === "LANDSCAPE";
  const fit = design.background.fit === "contain" ? "contain" : design.background.fit === "stretch" ? "100% 100%" : "cover";
  return (
    <div
      aria-hidden
      className={clsx("relative overflow-hidden shadow-[0_12px_30px_-18px_rgb(0_0_0/0.9)] [container-type:inline-size]", landscape ? "aspect-[297/210]" : "aspect-[210/297]", className)}
      style={{ background: p.background, color: p.text }}
    >
      {backgroundUrl ? (
        <div className="absolute inset-0" style={{ backgroundImage: `url(${backgroundUrl})`, backgroundSize: fit, backgroundPosition: "center", backgroundRepeat: "no-repeat", opacity: design.background.opacity }} />
      ) : null}
      {design.border_style === "single" ? <div className="absolute inset-[4%] border" style={{ borderColor: p.accent, borderWidth: "0.6cqw" }} /> : null}
      {design.border_style === "double" ? (
        <>
          <div className="absolute inset-[3.5%] border" style={{ borderColor: p.primary, borderWidth: "0.7cqw" }} />
          <div className="absolute inset-[5.5%] border" style={{ borderColor: p.accent, borderWidth: "0.3cqw" }} />
        </>
      ) : null}
      {design.border_style === "ornamental-corners"
        ? (["top-[4%] left-[4%] border-t border-l", "top-[4%] right-[4%] border-t border-r", "bottom-[4%] left-[4%] border-b border-l", "bottom-[4%] right-[4%] border-b border-r"] as const).map((pos) => (
            <div key={pos} className={clsx("absolute size-[14%]", pos)} style={{ borderColor: p.accent, borderWidth: "0.8cqw" }} />
          ))
        : null}
      <div className="absolute inset-[10%] flex flex-col justify-center" style={{ textAlign: align }}>
        {text.subtitle ? (
          <p className="truncate" style={{ fontSize: "2.4cqw", color: p.accent, fontFamily: cssFamily(fonts.body.family), letterSpacing: "0.08em" }}>
            {fill(text.subtitle)}
          </p>
        ) : null}
        <p
          className="mt-[1.5cqw] line-clamp-2 leading-tight"
          style={{ fontSize: `${(design.font_sizes.title / 34) * (landscape ? 6.4 : 7.4)}cqw`, color: p.primary, fontFamily: cssFamily(fonts.title.family), fontWeight: fonts.title.bold ? 700 : 400, fontStyle: fonts.title.italic ? "italic" : "normal" }}
        >
          {fill(text.title)}
        </p>
        <p className="mt-[2cqw] truncate" style={{ fontSize: "2.6cqw", fontFamily: cssFamily(fonts.body.family), fontStyle: fonts.body.italic ? "italic" : "normal" }}>
          {fill(text.intro)}
        </p>
        <p
          className="mt-[1cqw] truncate"
          style={{ fontSize: `${(design.font_sizes.recipient / 30) * (landscape ? 5.2 : 6)}cqw`, color: p.primary, fontFamily: cssFamily(fonts.recipient.family), fontWeight: fonts.recipient.bold ? 700 : 400, fontStyle: fonts.recipient.italic ? "italic" : "normal" }}
        >
          {fill(text.recipient)}
        </p>
        <div className={clsx("my-[1.6cqw] h-[0.35cqw] w-[30%]", align === "center" && "mx-auto", align === "right" && "ml-auto")} style={{ background: p.accent }} />
        <p className="line-clamp-2" style={{ fontSize: "2.2cqw", fontFamily: cssFamily(fonts.body.family), fontStyle: fonts.body.italic ? "italic" : "normal" }}>
          {fill(text.body).replace(/\n/g, " ")}
        </p>
        <div className="mt-[4cqw] flex justify-around gap-[3cqw]">
          {design.signatures.map((s, i) => (
            <div key={i} className="min-w-0 flex-1 text-center">
              <div className="h-[0.25cqw]" style={{ background: p.text, opacity: 0.6 }} />
              <p className="mt-[0.8cqw] truncate" style={{ fontSize: "1.8cqw", fontFamily: cssFamily(fonts.body.family) }}>
                {fill(s.label)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
