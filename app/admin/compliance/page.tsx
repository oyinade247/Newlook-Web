"use client";

import { useCallback, useMemo, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { Badge, Btn, DataList, EmptyState, InlineError, PageHeader, Panel, Skeleton, Tabs, useResource, type Column } from "@/components/admin/kit";
import { ID_TONE, IdSheet, WAIVER_TONE, WaiverSheet, dobLabel, type ApptInfo, type Person } from "@/components/admin/studio/ComplianceSheets";
import type { IdVerification, StaffAppointment, WaiverSubmission, WaiverTemplateFull } from "@/components/admin/studio/types";
import { classifyAnswers } from "@/components/admin/studio/waiver";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";
import type { Paginated } from "@/lib/types";

type Tab = "ids" | "forms" | "recent";
type Recent = { kind: "id"; at: string; item: IdVerification } | { kind: "form"; at: string; item: WaiverSubmission };

const get = <T,>(path: string) => api<Paginated<T>>(path, { auth: true, cache: "no-store" }).then((r) => r.items);

export default function CompliancePage() {
  return (
    <RequireAccess requires="CAN_VERIFY_COMPLIANCE">
      <ComplianceDesk />
    </RequireAccess>
  );
}

function ComplianceDesk() {
  const { a, t, fmt } = useAdminT();
  const m = a.compliance;
  const words = useMemo(() => ({ yes: t.common.yes, no: t.common.no, noAnswer: a.studio.answers.noAnswer, none: a.studio.answers.none }), [a, t]);
  const [tab, setTab] = useState<Tab>("ids");
  const [openId, setOpenId] = useState<{ item: IdVerification; readOnly: boolean } | null>(null);
  const [openForm, setOpenForm] = useState<{ item: WaiverSubmission; readOnly: boolean } | null>(null);

  const data = useResource(async () => {
    const [pendingIds, flagged, verified, rejectedIds, approved, ruledOut, templates, appts] = await Promise.all([
      get<IdVerification>("/compliance/id-verifications?status=PENDING_REVIEW&limit=200"),
      get<WaiverSubmission>("/compliance/waivers/submissions?review_status=FLAGGED_FOR_PRACTITIONER&include_answers=true&limit=200"),
      get<IdVerification>("/compliance/id-verifications?status=VERIFIED&limit=20"),
      get<IdVerification>("/compliance/id-verifications?status=REJECTED&limit=20"),
      get<WaiverSubmission>("/compliance/waivers/submissions?review_status=PRACTITIONER_APPROVED&include_answers=true&limit=20"),
      get<WaiverSubmission>("/compliance/waivers/submissions?review_status=CONTRAINDICATED_REJECTED&include_answers=true&limit=20"),
      get<WaiverTemplateFull>("/compliance/waivers/templates?include_body=true&active_only=false&limit=200").catch(() => []),
      // Used only to put names, phones and treatments on IDs and forms (those responses carry ids only).
      get<StaffAppointment>("/scheduling/appointments?limit=200").catch(() => []),
    ]);
    return { pendingIds, flagged, verified, rejectedIds, approved, ruledOut, templates, appts };
  }, []);

  const people = useMemo(() => {
    const map = new Map<string, Person>();
    for (const s of [...(data.data?.flagged ?? []), ...(data.data?.approved ?? []), ...(data.data?.ruledOut ?? [])]) {
      if (!s.is_minor_guardian_consent) map.set(s.customer_id, { name: s.signer_full_name });
    }
    for (const x of data.data?.appts ?? []) {
      if (x.customer_full_name) map.set(x.customer_id, { name: x.customer_full_name, phone: x.customer_phone_e164 });
    }
    return map;
  }, [data.data]);
  const appts = useMemo(() => {
    const map = new Map<string, ApptInfo>();
    for (const x of data.data?.appts ?? []) map.set(x.id, { treatment: x.service_name ?? m.treatment, start: x.service_start_utc });
    return map;
  }, [data.data, m]);
  const templates = useMemo(() => new Map((data.data?.templates ?? []).map((tpl) => [tpl.id, tpl])), [data.data]);

  /** The API's customer fields first; the name map built from bookings and signatures only fills nulls. */
  const personOf = useCallback(
    (item: { customer_id: string; customer_full_name?: string | null; customer_phone_e164?: string | null }): Person => {
      const fallback = people.get(item.customer_id);
      return {
        name: item.customer_full_name || fallback?.name || m.customer,
        phone: item.customer_phone_e164 || fallback?.phone || null,
      };
    },
    [people, m],
  );

  const recent: Recent[] = useMemo(() => {
    const d = data.data;
    if (!d) return [];
    const list: Recent[] = [
      ...[...d.verified, ...d.rejectedIds].map((item) => ({ kind: "id" as const, at: item.verified_at_utc ?? item.created_at_utc, item })),
      // Submissions don't carry a review time, so forms sort by when they were signed.
      ...[...d.approved, ...d.ruledOut].map((item) => ({ kind: "form" as const, at: item.reviewed_at_utc ?? item.signed_at_utc, item })),
    ];
    return list.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30);
  }, [data.data]);

  const closeId = useCallback(() => setOpenId(null), []);
  const closeForm = useCallback(() => setOpenForm(null), []);
  const afterDecision = useCallback(() => {
    setOpenId(null);
    setOpenForm(null);
    void data.reload();
  }, [data]);

  const idColumns: Column<IdVerification>[] = [
    {
      key: "customer",
      header: m.columns.customer,
      cell: (v) => (
        <span className="block">
          <span className="block">{personOf(v).name}</span>
          {personOf(v).phone ? <span className="block text-micro text-ash tabular-nums">{personOf(v).phone}</span> : null}
        </span>
      ),
    },
    { key: "doc", header: m.columns.document, cell: (v) => a.studio.document[v.document_type] ?? v.document_type },
    { key: "dob", header: m.columns.dob, className: "whitespace-nowrap tabular-nums", cell: (v) => dobLabel(v.extracted_dob, fmt, a) },
    { key: "sent", header: m.columns.sent, className: "whitespace-nowrap", cell: (v) => <span className="text-ash">{fmt.longDate(v.created_at_utc)}</span> },
    {
      key: "open",
      header: "",
      mobileHidden: true,
      className: "text-right",
      cell: () => <span className="text-small text-magenta">{m.checkId}</span>,
    },
  ];

  const formColumns: Column<WaiverSubmission>[] = [
    {
      key: "customer",
      header: m.columns.customer,
      cell: (s) => (
        <span className="block">
          <span className="block">{personOf(s).name}</span>
          {appts.get(s.appointment_id) ? <span className="block text-micro text-ash">{appts.get(s.appointment_id)!.treatment}</span> : null}
        </span>
      ),
    },
    {
      key: "flags",
      header: m.columns.flags,
      cell: (s) => {
        const raised = classifyAnswers(s, templates.get(s.waiver_template_id) ?? null, words).filter((r) => r.level !== "clear");
        if (!raised.length) return <span className="text-ash">{m.seeForm}</span>;
        return (
          <span className="flex flex-wrap justify-end gap-1.5 md:justify-start">
            {raised.map((r) => (
              <span key={r.key} className={r.level === "disqualifying" ? "rounded-full border border-magenta/60 bg-magenta/10 px-2.5 py-0.5 text-micro text-magenta" : "rounded-full border border-rose/40 px-2.5 py-0.5 text-micro text-rose"}>
                {r.label.replace(/\?$/, "")}
              </span>
            ))}
          </span>
        );
      },
    },
    {
      key: "visit",
      header: m.columns.appointment,
      className: "whitespace-nowrap",
      cell: (s) => <span className="text-ash">{appts.get(s.appointment_id) ? fmt.longDate(appts.get(s.appointment_id)!.start) : m.notOnSheet}</span>,
    },
    { key: "signed", header: m.columns.signed, className: "whitespace-nowrap", cell: (s) => <span className="text-ash">{fmt.longDate(s.signed_at_utc)}</span> },
  ];

  const recentColumns: Column<Recent>[] = [
    { key: "what", header: m.columns.check, cell: (r) => (r.kind === "id" ? m.kindId : m.kindForm) },
    { key: "who", header: m.columns.customer, cell: (r) => personOf(r.item).name },
    {
      key: "outcome",
      header: m.columns.outcome,
      cell: (r) => {
        const code = r.kind === "id" ? r.item.status : r.item.review_status;
        const tone = r.kind === "id" ? ID_TONE[code] : WAIVER_TONE[code];
        const label = r.kind === "id" ? a.studio.idOutcome[code] : a.studio.waiverOutcome[code];
        return <Badge tone={tone}>{label ?? m.checked}</Badge>;
      },
    },
    { key: "when", header: m.columns.when, className: "whitespace-nowrap", cell: (r) => <span className="text-ash">{fmt.longDate(r.at)}</span> },
  ];

  const d = data.data;

  return (
    <>
      <PageHeader
        title={m.title}
        description={m.description}
        actions={
          <Btn variant="quiet" onClick={() => void data.reload()} disabled={data.loading}>
            {m.refresh}
          </Btn>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "ids", label: m.tabs.ids, count: d?.pendingIds.length },
          { value: "forms", label: m.tabs.forms, count: d?.flagged.length },
          { value: "recent", label: m.tabs.recent },
        ]}
      />
      <Panel>
        {data.error ? (
          <InlineError error={data.error} onRetry={data.reload} />
        ) : !d ? (
          <Skeleton rows={4} />
        ) : tab === "ids" ? (
          <DataList
            rows={d.pendingIds}
            columns={idColumns}
            rowKey={(v) => v.id}
            onRowClick={(v) => setOpenId({ item: v, readOnly: false })}
            empty={<EmptyState title={m.empty.idsTitle} body={m.empty.idsBody} action={<Btn onClick={() => setTab("forms")}>{m.empty.idsAction}</Btn>} />}
          />
        ) : tab === "forms" ? (
          <DataList
            rows={d.flagged}
            columns={formColumns}
            rowKey={(s) => s.id}
            onRowClick={(s) => setOpenForm({ item: s, readOnly: false })}
            empty={<EmptyState title={m.empty.formsTitle} body={m.empty.formsBody} action={<Btn onClick={() => setTab("recent")}>{m.empty.formsAction}</Btn>} />}
          />
        ) : (
          <DataList
            rows={recent}
            columns={recentColumns}
            rowKey={(r) => `${r.kind}-${r.item.id}`}
            onRowClick={(r) => (r.kind === "id" ? setOpenId({ item: r.item, readOnly: true }) : setOpenForm({ item: r.item, readOnly: true }))}
            empty={<EmptyState title={m.empty.recentTitle} body={m.empty.recentBody} action={<Btn onClick={() => setTab("ids")}>{m.empty.recentAction}</Btn>} />}
          />
        )}
      </Panel>

      <IdSheet item={openId?.item ?? null} readOnly={openId?.readOnly ?? true} person={openId ? personOf(openId.item) : null} onClose={closeId} onDone={afterDecision} />
      <WaiverSheet
        sub={openForm?.item ?? null}
        readOnly={openForm?.readOnly ?? true}
        template={openForm ? templates.get(openForm.item.waiver_template_id) ?? null : null}
        person={openForm ? personOf(openForm.item) : null}
        appt={openForm ? appts.get(openForm.item.appointment_id) ?? null : null}
        onClose={closeForm}
        onDone={afterDecision}
      />
    </>
  );
}
