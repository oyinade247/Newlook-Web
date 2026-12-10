"use client";

import { useEffect, useRef, useState } from "react";

import { useAdminT } from "@/lib/i18n/admin/client";

import { RawProblem, rawRequest, type CertificateDesign, type FieldErrors } from "../shared";

export type PreviewState = { url: string | null; loading: boolean; error: string | null; fields: FieldErrors };

/**
 * Live PDF preview of unsaved edits: waits `delay` ms after the last change, cancels in-flight
 * requests, and revokes superseded object URLs. `refreshKey` forces a re-render (e.g. new artwork).
 */
export function usePreview(templateId: string, design: CertificateDesign | null, orientation: string | null, refreshKey: string, delay = 600): PreviewState & { refresh: () => void } {
  const { a } = useAdminT();
  const m = a.certificates.preview;
  const [state, setState] = useState<PreviewState>({ url: null, loading: true, error: null, fields: {} });
  const [nonce, setNonce] = useState(0);
  const urlRef = useRef<string | null>(null);
  const first = useRef(true);
  const body = design ? JSON.stringify({ design, orientation }) : null;

  useEffect(() => {
    if (!body) return;
    const controller = new AbortController();
    const wait = first.current ? 0 : delay;
    first.current = false;
    // Show "Updating preview…" as soon as an edit lands, not only once the request starts.
    setState((s) => (s.loading ? s : { ...s, loading: true }));
    const timer = window.setTimeout(async () => {
      try {
        const res = await rawRequest(`/admin/academy/certificate-templates/${templateId}/preview`, { method: "POST", body: JSON.parse(body), signal: controller.signal });
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        const next = URL.createObjectURL(blob);
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = next;
        setState({ url: next, loading: false, error: null, fields: {} });
      } catch (e) {
        if (controller.signal.aborted || (e as Error).name === "AbortError") return;
        const p = e instanceof RawProblem ? e : null;
        setState((s) => ({
          ...s,
          loading: false,
          error: p?.status === 422 ? m.cantUpdate({ message: p.message }) : (p?.message ?? m.didntLoad),
          fields: p?.fields ?? {},
        }));
      }
    }, wait);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [body, templateId, refreshKey, nonce, delay]);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  return { ...state, refresh: () => setNonce((n) => n + 1) };
}
