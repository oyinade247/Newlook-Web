"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge, Btn, ConfirmButton, EmptyState, InlineError, PageHeader, Tabs, useAction, useResource } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

import { isStale, shortDate, type AdminProgram, type CertificateTemplate, type Paged } from "../shared";
import { NewDesignSheet } from "./NewDesignSheet";
import { TemplateThumb, useProtectedImage } from "./TemplateThumb";

type View = "ACTIVE" | "ARCHIVED";

export function TemplateList() {
  const { a } = useAdminT();
  const m = a.certificates.list;
  const [view, setView] = useState<View>("ACTIVE");
  const [newOpen, setNewOpen] = useState(false);
  const [startFrom, setStartFrom] = useState<string | null>(null);
  const res = useResource(async () => {
    const [templates, programs] = await Promise.all([
      api<Paged<CertificateTemplate>>("/admin/academy/certificate-templates?limit=200", { auth: true, cache: "no-store" }),
      api<Paged<AdminProgram>>("/admin/academy/programs?limit=200", { auth: true, cache: "no-store" }).catch(() => ({ items: [] as AdminProgram[] })),
    ]);
    return { templates: templates.items, programs: programs.items };
  }, []);

  const templates = useMemo(
    () => [...(res.data?.templates ?? [])].sort((a, b) => Number(b.is_default) - Number(a.is_default) || b.updated_at_utc.localeCompare(a.updated_at_utc)),
    [res.data],
  );
  const shown = templates.filter((t) => t.status === view);
  const usage = (id: string) => (res.data?.programs ?? []).filter((p) => p.certificate_template_id === id);

  return (
    <>
      <PageHeader
        title={m.title}
        description={m.description}
        actions={
          res.data ? (
            <Btn
              variant="primary"
              onClick={() => {
                setStartFrom(null);
                setNewOpen(true);
              }}
            >
              {m.newDesign}
            </Btn>
          ) : undefined
        }
      />
      <Tabs<View>
        value={view}
        onChange={setView}
        items={[
          { value: "ACTIVE", label: m.tabActive, count: res.data ? templates.filter((t) => t.status === "ACTIVE").length : undefined },
          { value: "ARCHIVED", label: m.tabArchived, count: res.data ? templates.filter((t) => t.status === "ARCHIVED").length : undefined },
        ]}
      />
      {res.error && !res.data ? (
        <InlineError error={res.error} onRetry={res.reload} />
      ) : !res.data ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="petal h-80 animate-pulse bg-charcoal" />
          ))}
        </div>
      ) : shown.length ? (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((t) => (
            <li key={t.id}>
              <TemplateCard
                template={t}
                usedBy={usage(t.id)}
                onChanged={res.reload}
                onDuplicate={() => {
                  setStartFrom(t.id);
                  setNewOpen(true);
                }}
              />
            </li>
          ))}
        </ul>
      ) : view === "ARCHIVED" ? (
        <EmptyState title={m.emptyArchivedTitle} body={m.emptyArchivedBody} />
      ) : (
        <EmptyState
          title={m.emptyActiveTitle}
          body={m.emptyActiveBody}
          action={
            <Btn variant="primary" onClick={() => setNewOpen(true)}>
              {m.newDesign}
            </Btn>
          }
        />
      )}
      {res.data ? <NewDesignSheet open={newOpen} onClose={() => setNewOpen(false)} templates={templates} startFrom={startFrom} /> : null}
    </>
  );
}

function TemplateCard({ template: t, usedBy, onChanged, onDuplicate }: { template: CertificateTemplate; usedBy: AdminProgram[]; onChanged: () => void; onDuplicate: () => void }) {
  const { a, t: tr, locale } = useAdminT();
  const m = a.certificates.list;
  const common = tr.common;
  const act = useAction();
  const bg = useProtectedImage(t.background?.url ?? null, t.background?.sha256);
  const archived = t.status === "ARCHIVED";
  const fail = (e: unknown) => {
    if (isStale(e)) onChanged();
    throw isStale(e) ? new Error(a.academy.stale) : e;
  };

  return (
    <article className="petal flex h-full flex-col border border-glass bg-charcoal p-4">
      <Link href={`/admin/certificates/${t.id}`} className="petal-sm block bg-charcoal-2 p-4 transition-colors hover:bg-glass focus-visible:outline-2 focus-visible:outline-magenta" aria-label={m.editAria({ name: t.name })}>
        <div className={t.orientation === "PORTRAIT" ? "mx-auto w-[52%]" : ""}>
          <TemplateThumb design={t.design} orientation={t.orientation} backgroundUrl={bg} />
        </div>
      </Link>
      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl">{t.name}</h2>
          {t.is_default ? <Badge tone="positive">{m.default}</Badge> : null}
          {archived ? <Badge tone="negative">{m.archived}</Badge> : null}
        </div>
        <p className="mt-1 text-micro text-ash">
          {m.updated({ orientation: a.certificates.orientation[t.orientation] ?? t.orientation, date: shortDate(t.updated_at_utc, locale) })}
          {t.background ? m.withArtwork : ""}
        </p>
        <p className="mt-1 text-micro text-ash">{usedBy.length ? m.chosenFor({ titles: usedBy.map((p) => p.title).join(", ") }) : t.is_default ? m.usedByAll : m.notChosen}</p>
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <Link href={`/admin/certificates/${t.id}`} className="petal-sm inline-flex h-10 items-center justify-center border border-glass bg-charcoal-2 px-4 text-small font-medium text-pearl transition-colors hover:border-glass-strong">
            {archived ? m.view : common.edit}
          </Link>
          {!archived && !t.is_default ? (
            <Btn
              onClick={async () => {
                const ok = await act(() => api(`/admin/academy/certificate-templates/${t.id}/set-default`, { method: "POST", auth: true }), m.nowDefault({ name: t.name }));
                if (ok !== null) onChanged();
              }}
            >
              {m.makeDefault}
            </Btn>
          ) : null}
          <Btn variant="quiet" onClick={onDuplicate}>
            {m.duplicate}
          </Btn>
          {!archived && !t.is_default ? (
            <ConfirmButton
              confirmLabel={m.archiveConfirm}
              onConfirm={async () => {
                const ok = await act(() => api(`/admin/academy/certificate-templates/${t.id}/archive`, { method: "POST", auth: true, body: { expected_version: t.version } }).catch(fail), m.archivedToast);
                if (ok !== null) onChanged();
              }}
            >
              {m.archive}
            </ConfirmButton>
          ) : null}
        </div>
      </div>
    </article>
  );
}
