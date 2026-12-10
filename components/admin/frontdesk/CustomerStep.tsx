"use client";

import clsx from "clsx";
import { useEffect, useState, type FormEvent } from "react";

import { Btn, EmptyState, Field, InlineError, Input, Panel, Skeleton, errorMessage, useToast } from "@/components/admin/kit";
import { ApiError, api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

import type { FdCustomer } from "./types";
import { deskVisit } from "./visit";

/** Phone-like queries are sent as bare digits so "07 44 27" matches "+2250744276607". */
const normaliseQuery = (q: string) => (/^[+\d\s().-]+$/.test(q) ? q.replace(/\D/g, "") : q.trim());

export function CustomerStep({ selected, onSelect }: { selected: FdCustomer | null; onSelect: (c: FdCustomer) => void }) {
  const { a } = useAdminT();
  const c = a.frontdesk.customer;
  const [mode, setMode] = useState<"search" | "create">("search");
  const [query, setQuery] = useState("");
  // A fresh booking starts with an empty visit (the extra treatments live outside the page state).
  useEffect(() => {
    if (!selected) deskVisit.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Panel>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-xl">{mode === "search" ? c.searchTitle : c.createTitle}</h2>
          <p className="mt-1 text-small text-ash">
            {mode === "search" ? c.searchHint : c.createHint}
          </p>
        </div>
        {mode === "search" ? (
          <Btn className="shrink-0 self-start" onClick={() => setMode("create")}>
            {c.addNew}
          </Btn>
        ) : (
          <Btn variant="quiet" className="shrink-0 self-start px-0 sm:px-4" onClick={() => setMode("search")}>
            {c.searchInstead}
          </Btn>
        )}
      </div>
      {mode === "search" ? (
        <CustomerSearch query={query} setQuery={setQuery} selected={selected} onSelect={onSelect} onCreate={() => setMode("create")} />
      ) : (
        <NewCustomerForm
          initialQuery={query}
          onCreated={onSelect}
          onFindExisting={(q) => {
            setQuery(q);
            setMode("search");
          }}
        />
      )}
    </Panel>
  );
}

function CustomerSearch({
  query,
  setQuery,
  selected,
  onSelect,
  onCreate,
}: {
  query: string;
  setQuery: (q: string) => void;
  selected: FdCustomer | null;
  onSelect: (c: FdCustomer) => void;
  onCreate: () => void;
}) {
  const [results, setResults] = useState<FdCustomer[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { a } = useAdminT();
  const m = a.frontdesk.customer;
  const q = normaliseQuery(query);

  useEffect(() => {
    if (q.length < 2) {
      setResults(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const t = window.setTimeout(() => {
      api<{ items: FdCustomer[] }>(`/admin/customers?${new URLSearchParams({ q, limit: "20" })}`, { auth: true, cache: "no-store" })
        .then((r) => {
          if (cancelled) return;
          setResults(r.items);
          setError(null);
        })
        .catch((e) => !cancelled && setError(errorMessage(e)))
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [q, attempt]);

  return (
    <div>
      <Field label={m.queryLabel} hint={m.queryHint}>
        <Input
          type="search"
          autoFocus
          autoComplete="off"
          inputMode="search"
          placeholder="07 44 27 66 07"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </Field>

      <div className="mt-5" aria-live="polite">
        {error ? (
          <InlineError error={error} onRetry={() => setAttempt((n) => n + 1)} />
        ) : q.length < 2 ? (
          selected ? (
            <p className="text-small text-ash">
              {m.bookingForBefore}
              <span className="text-pearl">{selected.full_name}</span>
              {m.bookingForAfter}
            </p>
          ) : null
        ) : loading && !results ? (
          <Skeleton rows={3} />
        ) : results && results.length === 0 ? (
          <EmptyState
            title={m.noMatchTitle}
            body={m.noMatchBody}
            action={
              <Btn variant="primary" onClick={onCreate}>
                {m.addNew}
              </Btn>
            }
          />
        ) : (
          <ul className={clsx("divide-y divide-glass", loading && "opacity-60")}>
            {(results ?? []).map((c) => {
              const active = selected?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(c)}
                    aria-pressed={active}
                    className={clsx(
                      "flex w-full items-center justify-between gap-4 px-2 py-3 text-left transition-colors hover:bg-charcoal-2",
                      active && "bg-magenta/10",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{c.full_name}</span>
                      <span className="block truncate text-micro text-ash">
                        <span className="tabular-nums">{c.phone_e164 ?? m.noPhone}</span>
                        {c.email ? <span className="hidden sm:inline">, {c.email}</span> : null}
                      </span>
                    </span>
                    <span className={clsx("shrink-0 text-small", active ? "text-rose" : "text-magenta")}>{active ? m.selected : m.choose}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

const PHONE_RE = /^\+[1-9]\d{7,14}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function NewCustomerForm({
  initialQuery,
  onCreated,
  onFindExisting,
}: {
  initialQuery: string;
  onCreated: (c: FdCustomer) => void;
  onFindExisting: (q: string) => void;
}) {
  const toast = useToast();
  const { a } = useAdminT();
  const m = a.frontdesk.customer;
  const digits = normaliseQuery(initialQuery);
  const looksLikePhone = /^\d{6,}$/.test(digits);
  const [fullName, setFullName] = useState(looksLikePhone ? "" : initialQuery.trim());
  const [phone, setPhone] = useState(looksLikePhone ? (digits.startsWith("225") ? `+${digits}` : `+225${digits}`) : "+225");
  const [email, setEmail] = useState(!looksLikePhone && initialQuery.includes("@") ? initialQuery.trim() : "");
  const [dob, setDob] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [touched, setTouched] = useState(false);

  const phoneClean = phone.replace(/[\s().-]/g, "");
  const errors = {
    name: fullName.trim().length < 2 ? m.errName : null,
    phone: !PHONE_RE.test(phoneClean) ? m.errPhone : null,
    email: !EMAIL_RE.test(email.trim()) ? m.errEmail : null,
  };
  const valid = !errors.name && !errors.phone && !errors.email;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setError(null);
    setConflict(false);
    try {
      const created = await api<FdCustomer>("/admin/customers", {
        method: "POST",
        auth: true,
        body: { full_name: fullName.trim(), phone_e164: phoneClean, email: email.trim(), ...(dob ? { date_of_birth: dob } : {}) },
      });
      toast(m.added({ name: created.full_name }));
      onCreated(created);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setConflict(true);
        setError(m.conflict);
      } else if (err instanceof ApiError && err.status === 422) {
        setError(m.badFormat);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={m.fullName} error={touched ? errors.name : null}>
          <Input autoFocus autoComplete="off" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label={m.phone} hint={m.phoneHint} error={touched ? errors.phone : null}>
          <Input type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} className="tabular-nums" />
        </Field>
        <Field label={m.email} error={touched ? errors.email : null}>
          <Input type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label={m.dob} hint={m.dobHint}>
          <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
        </Field>
      </div>
      {error ? (
        <div className="space-y-3">
          <InlineError error={error} />
          {conflict ? (
            <Btn onClick={() => onFindExisting(phoneClean.replace(/^\+/, ""))}>{m.findExisting}</Btn>
          ) : null}
        </div>
      ) : null}
      <div className="flex justify-end">
        <Btn type="submit" variant="primary" disabled={busy}>
          {busy ? m.adding : m.add}
        </Btn>
      </div>
    </form>
  );
}
