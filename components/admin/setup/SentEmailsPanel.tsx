"use client";

import { useEffect, useState } from "react";

import { Badge, Btn, DataList, EmptyState, Field, InlineError, Input, Panel, Sheet, Skeleton, errorMessage, useResource, type Column, type Tone } from "@/components/admin/kit";
import { api } from "@/lib/api";
import type { AdminMessages } from "@/lib/i18n/admin";
import { useAdminT } from "@/lib/i18n/admin/client";

import type { EmailDelivery, Page } from "./types";

const PAGE = 50;

type EmailsCopy = AdminMessages["settings"]["emails"];

const STATUS_TONE: Record<string, Tone> = { SENT: "positive", DELIVERED: "positive", QUEUED: "neutral", PENDING: "neutral", FAILED: "attention", BOUNCED: "attention" };
/** Unknown codes fall back to the raw code. */
const statusOf = (s: string, m: EmailsCopy) => ({ label: m.status[s.toUpperCase()] ?? s, tone: STATUS_TONE[s.toUpperCase()] ?? ("neutral" as Tone) });
const templateOf = (code: string, m: EmailsCopy) => m.templates[code.toUpperCase()] ?? code;

export function SentEmailsPanel() {
  const { a, t, fmt } = useAdminT();
  const m = a.settings.emails;
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const emails = useResource(() => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (query) q.set("recipient_email", query);
    return api<Page<EmailDelivery>>(`/admin/notifications/emails?${q}`, { auth: true, cache: "no-store" });
  }, [query, limit]);
  const [open, setOpen] = useState<EmailDelivery | null>(null);

  const columns: Column<EmailDelivery>[] = [
    { key: "to", header: m.colTo, cell: (e) => <span className="break-all">{e.recipient_email}</span> },
    { key: "subject", header: m.colSubject, cell: (e) => e.subject },
    { key: "template", header: m.colType, mobileHidden: true, cell: (e) => <span className="text-ash">{templateOf(e.template_code, m)}</span> },
    { key: "status", header: m.colStatus, cell: (e) => <Badge tone={statusOf(e.status, m).tone}>{statusOf(e.status, m).label}</Badge> },
    { key: "sent", header: m.colSent, cell: (e) => <span className="text-ash">{fmt.longDate(e.sent_at_utc ?? e.created_at_utc)}</span> },
  ];

  const items = emails.data?.items ?? [];

  return (
    <Panel title={m.title} description={m.description}>
      <form
        className="mb-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setLimit(PAGE);
          setQuery(search.trim());
        }}
      >
        <Input type="search" aria-label={m.searchLabel} placeholder={m.searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} />
        <Btn type="submit">{t.common.search}</Btn>
        {query ? (
          <Btn
            variant="quiet"
            onClick={() => {
              setSearch("");
              setQuery("");
            }}
          >
            {m.clear}
          </Btn>
        ) : null}
      </form>
      {emails.loading && !emails.data ? (
        <Skeleton rows={4} />
      ) : emails.error ? (
        <InlineError error={emails.error} onRetry={emails.reload} />
      ) : (
        <>
          <DataList
            rows={items}
            columns={columns}
            rowKey={(e) => e.id}
            onRowClick={setOpen}
            empty={
              <EmptyState
                title={query ? m.emptyQueryTitle : m.emptyTitle}
                body={query ? m.emptyQueryBody : m.emptyBody}
              />
            }
          />
          {emails.data && emails.data.total > items.length ? (
            <div className="mt-4 flex justify-center">
              <Btn variant="quiet" onClick={() => setLimit((l) => l + PAGE)} disabled={emails.loading}>
                {emails.loading ? t.common.loading : m.showMore({ n: emails.data.total - items.length })}
              </Btn>
            </div>
          ) : null}
        </>
      )}
      <EmailSheet email={open} onClose={() => setOpen(null)} />
    </Panel>
  );
}

/** The list leaves bodies out; the detail endpoint returns this one email with its full content. */
function EmailSheet({ email, onClose }: { email: EmailDelivery | null; onClose: () => void }) {
  const { a, fmt } = useAdminT();
  const m = a.settings.emails;
  const [full, setFull] = useState<EmailDelivery | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async (e: EmailDelivery) => {
    setLoading(true);
    setError(null);
    setFull(null);
    try {
      setFull(await api<EmailDelivery>(`/admin/notifications/emails/${e.id}`, { auth: true, cache: "no-store" }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (email) void load(email);
  }, [email]);

  return (
    <Sheet open={Boolean(email)} onClose={onClose} title={email?.subject ?? m.email} description={email ? m.to({ email: email.recipient_email }) : undefined}>
      {email ? (
        <>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-small">
            <dt className="text-ash">{m.colStatus}</dt>
            <dd>
              <Badge tone={statusOf(email.status, m).tone}>{statusOf(email.status, m).label}</Badge>
            </dd>
            <dt className="text-ash">{m.colType}</dt>
            <dd>{templateOf(email.template_code, m)}</dd>
            <dt className="text-ash">{m.colSent}</dt>
            <dd>{email.sent_at_utc ? fmt.longDate(email.sent_at_utc) : m.notSent({ created: fmt.longDate(email.created_at_utc) })}</dd>
            <dt className="text-ash">{m.attachment}</dt>
            <dd className="break-all">{email.attachment_filename ?? m.none}</dd>
          </dl>
          {email.error_detail ? <InlineError error={m.didntSend({ detail: email.error_detail })} /> : null}
          <Field label={m.message}>
            {loading ? (
              <Skeleton rows={3} />
            ) : error ? (
              <InlineError error={error} onRetry={() => load(email)} />
            ) : full?.body_html ? (
              <iframe title={m.contentTitle} sandbox="" srcDoc={full.body_html} className="petal-sm h-[28rem] w-full border border-glass bg-white" />
            ) : full?.body_text ? (
              <pre className="petal-sm max-h-[28rem] overflow-auto border border-glass bg-charcoal-2 p-4 text-small whitespace-pre-wrap">{full.body_text}</pre>
            ) : (
              <p className="text-small text-ash">{m.noContent}</p>
            )}
          </Field>
        </>
      ) : null}
    </Sheet>
  );
}
