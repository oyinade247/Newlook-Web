"use client";

import { useEffect, useState } from "react";

import { ButtonLink, ErrorNote, StatusDot } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/client";

import type { ClassApplication } from "./types";

const TONE: Record<string, "open" | "low" | "closed"> = { PENDING: "low", APPROVED: "open", DECLINED: "closed", WITHDRAWN: "closed" };

/** The student's class applications (programmes that need approval): status, note, withdraw or pay. */
export function ApplicationList({ applications }: { applications: ClassApplication[] }) {
  const { t, fmt, err } = useT();
  const m = t.students.applications;
  const a = t.students.apply;
  const [list, setList] = useState(applications);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setList(applications), [applications]);

  const withdraw = async (app: ClassApplication) => {
    setBusy(app.id);
    setError(null);
    try {
      const updated = await api<ClassApplication>(`/academy/applications/${app.id}/withdraw`, { method: "POST", auth: true });
      setList((l) => l.map((x) => (x.id === app.id ? { ...x, ...updated, status: updated?.status ?? "WITHDRAWN" } : x)));
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {error ? (
        <div className="mb-4">
          <ErrorNote message={error} />
        </div>
      ) : null}
      <ul data-applications className="divide-y divide-glass border-y border-glass">
        {list.map((app) => (
          <li key={app.id} className="py-5">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div className="min-w-0">
                <p className="font-display text-xl">{app.program_title ?? app.cohort_code}</p>
                <p className="mt-1 text-small text-ash">
                  {app.starts_at_utc ? m.starts({ date: fmt.dateLong(app.starts_at_utc) }) : null}
                  {app.starts_at_utc && app.created_at_utc ? " · " : null}
                  {app.created_at_utc ? m.sent({ date: fmt.dateLong(app.created_at_utc) }) : null}
                </p>
              </div>
              <StatusDot tone={TONE[app.status] ?? "closed"}>{m.status[app.status] ?? app.status}</StatusDot>
            </div>
            {app.decision_note && app.status !== "PENDING" ? <p className="mt-2 text-small text-pearl/85">{a.note({ note: app.decision_note })}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {app.status === "APPROVED" ? <ButtonLink href={`/academy?apply=${app.cohort_id}`}>{m.pay}</ButtonLink> : null}
              {app.status === "PENDING" ? (
                <button
                  type="button"
                  disabled={busy === app.id}
                  onClick={() => withdraw(app)}
                  className="petal-sm inline-flex min-h-11 items-center border border-glass px-4 text-small text-ash hover:border-glass-strong hover:text-pearl disabled:opacity-45"
                >
                  {busy === app.id ? a.withdrawing : a.withdraw}
                </button>
              ) : null}
              {app.status === "DECLINED" || app.status === "WITHDRAWN" ? (
                <ButtonLink href={`/academy?apply=${app.cohort_id}`} variant="ghost">
                  {m.open}
                </ButtonLink>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
