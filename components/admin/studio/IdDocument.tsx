"use client";

import { useEffect, useState } from "react";

import { API_BASE, tokenStore } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

type State =
  | { kind: "loading" }
  | { kind: "ready"; url: string; type: string }
  | { kind: "missing" }
  | { kind: "error"; detail?: string; status?: number };

/** Private ID photo: fetched with the staff token and shown through an object URL (never a public link). */
export function IdDocument({ verificationId }: { verificationId: string }) {
  const { a, t } = useAdminT();
  const m = a.studio.photo;
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    setState({ kind: "loading" });
    (async () => {
      try {
        const token = tokenStore.get();
        const res = await fetch(`${API_BASE}/compliance/id-verifications/${verificationId}/document`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: "no-store",
        });
        if (cancelled) return;
        if (res.status === 404 || res.status === 405) return setState({ kind: "missing" });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          return setState({ kind: "error", detail: data?.detail, status: res.status });
        }
        const blob = await res.blob();
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setState({ kind: "ready", url, type: blob.type || res.headers.get("Content-Type") || "" });
      } catch {
        if (!cancelled) setState({ kind: "error" });
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [verificationId, attempt]);

  const frame = "petal-sm flex min-h-48 items-center justify-center overflow-hidden border border-glass bg-charcoal-2";

  if (state.kind === "loading") return <div className={`${frame} animate-pulse`} aria-busy="true" aria-label={m.loading} />;
  if (state.kind === "missing")
    return (
      <div className={`${frame} flex-col gap-2 p-6 text-center`}>
        <p className="text-small">{m.missing}</p>
        <p className="max-w-[36ch] text-micro text-ash">{m.missingHint}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="text-small text-magenta hover:text-rose">
          {t.common.retry}
        </button>
      </div>
    );
  if (state.kind === "error")
    return (
      <div className={`${frame} flex-col gap-2 p-6 text-center`}>
        <p className="text-small">{state.detail ?? (state.status ? m.failed({ status: state.status }) : m.offline)}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="text-small text-magenta hover:text-rose">
          {t.common.retry}
        </button>
      </div>
    );
  if (state.type.includes("pdf"))
    return (
      <div className={frame}>
        <iframe src={state.url} title={m.pdfTitle} className="h-[28rem] w-full" />
      </div>
    );
  return (
    <a href={state.url} target="_blank" rel="noreferrer" className={frame} title={m.openFull}>
      {/* eslint-disable-next-line @next/next/no-img-element -- object URL from a private download */}
      <img src={state.url} alt={m.alt} className="max-h-[28rem] w-full object-contain" />
    </a>
  );
}
