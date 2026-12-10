"use client";

import { useState } from "react";

import { ErrorNote } from "@/components/ui";
import { API_ORIGIN, tokenStore } from "@/lib/api";
import { useT } from "@/lib/i18n/client";

import type { StudentCertificate } from "./types";

/** The download endpoint needs the student's token, so fetch the PDF and hand it to the browser as a file. */
async function downloadPdf(cert: StudentCertificate) {
  const token = tokenStore.get();
  const res = await fetch(`${API_ORIGIN}${cert.download_url}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) throw new Error(String(res.status));
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `${cert.certificate_number}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function CertificateList({ certificates }: { certificates: StudentCertificate[] }) {
  const { t, fmt } = useT();
  const m = t.student.certs;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!certificates.length) {
    return (
      <p className="text-small text-ash">
        {m.empty}
      </p>
    );
  }

  return (
    <>
      {error ? (
        <div className="mb-4">
          <ErrorNote message={error} />
        </div>
      ) : null}
      <ul className="divide-y divide-glass border-y border-glass">
        {certificates.map((c) => (
          <li key={c.id} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-display text-xl">{c.program_title}</p>
              <p className="mt-1 text-small text-ash">
                {m.issued({ date: fmt.dateLong(c.issued_at_utc), name: c.student_full_name })}
              </p>
              <p className="mt-1 text-micro text-ash">{m.number({ number: c.certificate_number })}</p>
            </div>
            <button
              type="button"
              disabled={busy === c.id}
              aria-label={m.downloadLabel({ title: c.program_title })}
              onClick={async () => {
                setBusy(c.id);
                setError(null);
                try {
                  await downloadPdf(c);
                } catch {
                  setError(m.downloadError);
                } finally {
                  setBusy(null);
                }
              }}
              className="petal-sm glass inline-flex h-11 shrink-0 items-center justify-center gap-2 px-5 text-small text-pearl transition-colors hover:border-magenta/60 disabled:opacity-45"
            >
              <svg viewBox="0 0 20 20" className="size-4 text-rose" aria-hidden>
                <path d="M10 3v9m0 0l-3.5-3.5M10 12l3.5-3.5M4 15.5h12" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {busy === c.id ? m.preparing : m.download}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
