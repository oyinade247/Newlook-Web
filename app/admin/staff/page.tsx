"use client";

import { useMemo, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { Badge, Btn, DataList, EmptyState, InlineError, PageHeader, Panel, Skeleton, Tabs, useResource, type Column } from "@/components/admin/kit";
import { RolesPanel } from "@/components/admin/setup/RolesPanel";
import { skillLabel, StaffSheet } from "@/components/admin/setup/StaffSheet";
import { WorkingHoursSheet } from "@/components/admin/setup/WorkingHoursSheet";
import type { CustomRole, Page, StaffMember } from "@/components/admin/setup/types";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

const PERMISSION_COUNT = 8;

export default function StaffPage() {
  return (
    <RequireAccess requires="ADMIN">
      <Team />
    </RequireAccess>
  );
}

function Team() {
  const { a } = useAdminT();
  const copy = a.staff;
  const staff = useResource(() => api<Page<StaffMember>>("/admin/staff?limit=200", { auth: true, cache: "no-store" }));
  const services = useResource(() => api<Page<{ required_skill_code: string | null }>>("/scheduling/services?limit=200&include_inactive=true", { cache: "no-store" }));
  const roles = useResource(() => api<{ items: CustomRole[] }>("/admin/roles", { auth: true, cache: "no-store" }));
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [creating, setCreating] = useState(false);
  const [hoursFor, setHoursFor] = useState<StaffMember | null>(null);
  const [tab, setTab] = useState<"people" | "roles">("people");

  const knownSkills = useMemo(() => {
    const set = new Set<string>(["NAIL_TECH", "LASH_TECH", "PIERCING_SPEC", "SPA_THERAPIST"]);
    for (const s of services.data?.items ?? []) if (s.required_skill_code) set.add(s.required_skill_code);
    for (const m of staff.data?.items ?? []) m.skill_codes.forEach((c) => set.add(c));
    return [...set];
  }, [services.data, staff.data]);

  const columns: Column<StaffMember>[] = [
    {
      key: "name",
      header: copy.table.name,
      cell: (m) => (
        <span>
          <span className="block">{m.full_name}</span>
          <span className="block text-micro text-ash">{m.title}</span>
        </span>
      ),
    },
    {
      key: "role",
      header: copy.table.role,
      cell: (m) => (
        <span>
          <span className="block">{copy.roles[m.role] ?? m.role}</span>
          {m.custom_role_name && m.role !== "STUDIO_ADMIN" ? <span className="block text-micro text-rose">{m.custom_role_name}</span> : null}
        </span>
      ),
    },
    {
      key: "skills",
      header: copy.table.skills,
      cell: (m) => (m.skill_codes.length ? <span className="text-ash">{m.skill_codes.map((c) => skillLabel(copy.skills, c)).join(", ")}</span> : <span className="text-ash">{copy.table.noSkills}</span>),
    },
    {
      key: "perms",
      header: copy.table.permissions,
      cell: (m) => (m.role === "STUDIO_ADMIN" ? copy.table.allPermissions : m.effective_permissions.length ? copy.table.permissionsOf({ n: m.effective_permissions.length, max: PERMISSION_COUNT }) : <span className="text-ash">{copy.table.noPermissions}</span>),
    },
    { key: "bookable", header: copy.table.bookable, cell: (m) => (m.is_bookable ? <Badge tone="positive">{copy.table.isBookable}</Badge> : <Badge>{copy.table.notBookable}</Badge>) },
    { key: "active", header: copy.table.status, cell: (m) => (m.is_active ? <Badge tone="positive">{copy.table.active}</Badge> : <Badge tone="negative">{copy.table.inactive}</Badge>) },
    {
      key: "hours",
      header: copy.table.hours,
      className: "text-right",
      cell: (m) => (
        <Btn
          variant="quiet"
          className="h-8 px-2"
          onClick={(e) => {
            e.stopPropagation();
            setHoursFor(m);
          }}
        >
          {copy.table.setHours}
        </Btn>
      ),
    },
  ];

  const addButton = (
    <Btn variant="primary" onClick={() => setCreating(true)}>
      {copy.page.addMember}
    </Btn>
  );

  return (
    <>
      <PageHeader title={copy.page.title} description={copy.page.description} actions={tab === "people" ? addButton : undefined} />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "people", label: copy.page.tabMembers, count: staff.data?.items.length },
          { value: "roles", label: copy.page.tabRoles, count: roles.data?.items.length },
        ]}
      />
      {tab === "roles" ? (
        <RolesPanel
          roles={roles.data?.items ?? null}
          loading={roles.loading}
          error={roles.error}
          onReload={roles.reload}
          onChanged={(items) => {
            roles.setData({ items });
            // Role names and effective permissions on the member rows may have changed.
            void staff.reload();
          }}
        />
      ) : (
        <Panel>
          {staff.loading && !staff.data ? (
            <Skeleton rows={5} />
          ) : staff.error ? (
            <InlineError error={staff.error} onRetry={staff.reload} />
          ) : (
            <DataList
              rows={staff.data?.items ?? []}
              columns={columns}
              rowKey={(m) => m.staff_id}
              onRowClick={setEditing}
              empty={<EmptyState title={copy.page.emptyTitle} body={copy.page.emptyBody} action={addButton} />}
            />
          )}
        </Panel>
      )}

      <StaffSheet
        open={creating || Boolean(editing)}
        member={editing}
        knownSkills={knownSkills}
        roles={roles.data?.items ?? []}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={(m) => {
          const wasNew = creating;
          setCreating(false);
          setEditing(null);
          void staff.reload();
          void roles.reload();
          if (wasNew) setHoursFor(m);
        }}
        onEditHours={(m) => {
          setEditing(null);
          setHoursFor(m);
        }}
      />
      <WorkingHoursSheet member={hoursFor} onClose={() => setHoursFor(null)} />
    </>
  );
}
