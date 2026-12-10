"use client";

import { useEffect, useMemo, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { ApplicationsPanel, type AdminApplication } from "@/components/admin/academy/ApplicationsPanel";
import { ClassesPanel, CreateClassSheet } from "@/components/admin/academy/ClassesPanel";
import { ProgrammesPanel } from "@/components/admin/academy/ProgrammesPanel";
import type { AdminCohort, AdminProgram, CertificateTemplate, Paged, StaffMember } from "@/components/admin/academy/shared";
import { Btn, InlineError, PageHeader, Panel, Skeleton, Tabs, useResource } from "@/components/admin/kit";
import { useAuth } from "@/components/providers";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";
import { can } from "@/lib/permissions";

type View = "upcoming" | "programmes" | "past" | "applications";
const VIEWS: View[] = ["upcoming", "programmes", "past", "applications"];

export default function AcademyPage() {
  return (
    <RequireAccess requires="ACADEMY_VIEW">
      <Academy />
    </RequireAccess>
  );
}

function Academy() {
  const { a } = useAdminT();
  const { user } = useAuth();
  // Educators read classes and students (and certify); creating and editing needs the academy permission.
  const manage = can(user, "CAN_MANAGE_ACADEMY_COHORTS");
  const m = a.academy.page;
  const [view, setViewState] = useState<View>("upcoming");
  // Deep link (?tab=applications from the bell notification) and a shareable address for each tab.
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab") as View | null;
    if (tab && VIEWS.includes(tab)) setViewState(tab);
  }, []);
  const setView = (v: View) => {
    setViewState(v);
    const url = new URL(window.location.href);
    if (v === "upcoming") url.searchParams.delete("tab");
    else url.searchParams.set("tab", v);
    window.history.replaceState(window.history.state, "", url);
  };
  // Waiting applications, for the tab's count (academy managers only).
  const pendingApps = useResource(
    () =>
      manage
        ? api<Paged<AdminApplication>>("/admin/academy/applications?status=PENDING&limit=200", { auth: true, cache: "no-store" })
        : Promise.resolve(null),
    [manage],
  );
  const [createClass, setCreateClass] = useState(false);
  const [createProgramme, setCreateProgramme] = useState(false);

  const res = useResource(async () => {
    const [programs, cohorts, staff, templates] = await Promise.all([
      api<Paged<AdminProgram>>("/admin/academy/programs?limit=200", { auth: true, cache: "no-store" }),
      api<Paged<AdminCohort>>("/admin/academy/cohorts?limit=200", { auth: true, cache: "no-store" }),
      api<Paged<StaffMember>>("/staff/directory?limit=200", { auth: true, cache: "no-store" }).catch(() => ({ items: [] as StaffMember[] })),
      api<Paged<CertificateTemplate>>("/admin/academy/certificate-templates?limit=200", { auth: true, cache: "no-store" }).catch(() => ({ items: [] as CertificateTemplate[] })),
    ]);
    return { programs: programs.items, cohorts: cohorts.items, staff: staff.items, templates: templates.items };
  }, []);

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const all = res.data?.cohorts ?? [];
    const isPast = (c: AdminCohort) => c.status === "COMPLETED" || c.status === "CANCELLED" || new Date(c.ends_at_utc).getTime() < now;
    return {
      upcoming: all.filter((c) => !isPast(c)).sort((a, b) => a.starts_at_utc.localeCompare(b.starts_at_utc)),
      past: all.filter(isPast).sort((a, b) => b.starts_at_utc.localeCompare(a.starts_at_utc)),
    };
  }, [res.data]);

  const programs = res.data?.programs ?? [];
  const action =
    view === "applications" ? undefined : view === "programmes" ? (
      <Btn variant="primary" onClick={() => setCreateProgramme(true)}>
        {m.addProgramme}
      </Btn>
    ) : (
      <Btn variant="primary" onClick={() => setCreateClass(true)} disabled={!programs.length}>
        {m.scheduleClass}
      </Btn>
    );

  return (
    <>
      <PageHeader title={m.title} description={m.description} actions={res.data && manage && action ? action : undefined} />
      <Tabs<View>
        value={view}
        onChange={setView}
        items={[
          { value: "upcoming", label: m.tabs.upcoming, count: res.data ? upcoming.length : undefined },
          { value: "programmes", label: m.tabs.programmes, count: res.data ? programs.length : undefined },
          { value: "past", label: m.tabs.past, count: res.data ? past.length : undefined },
          ...(manage ? [{ value: "applications" as const, label: m.tabs.applications, count: pendingApps.data?.total ?? pendingApps.data?.items.length }] : []),
        ]}
      />
      <Panel>
        {res.error && !res.data ? (
          <InlineError error={res.error} onRetry={res.reload} />
        ) : !res.data ? (
          <Skeleton rows={5} />
        ) : view === "applications" && manage ? (
          <ApplicationsPanel programs={programs} onDecided={pendingApps.reload} />
        ) : view === "programmes" ? (
          <ProgrammesPanel programs={programs} templates={res.data.templates} onChanged={res.reload} createOpen={createProgramme} setCreateOpen={setCreateProgramme} />
        ) : (
          <ClassesPanel
            cohorts={view === "upcoming" ? upcoming : past}
            past={view === "past"}
            programs={programs}
            staff={res.data.staff}
            onChanged={res.reload}
            onCreateClass={() => setCreateClass(true)}
            onAddProgramme={() => {
              setView("programmes");
              setCreateProgramme(true);
            }}
          />
        )}
      </Panel>
      {res.data ? <CreateClassSheet open={createClass} onClose={() => setCreateClass(false)} programs={programs.filter((p) => p.is_active)} staff={res.data.staff} onCreated={res.reload} /> : null}
    </>
  );
}
