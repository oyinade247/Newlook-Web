"use client";

import { useState } from "react";

import { Btn, ConfirmButton, DataList, EmptyState, Field, InlineError, Input, Panel, Sheet, Skeleton, Toggle, errorMessage, useToast, type Column } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";
import type { Permission } from "@/lib/permissions";

import { permissionCodes } from "./StaffSheet";
import type { CustomRole } from "./types";

const MAX_PERMISSIONS = 8;

/** Team page tab: named permission sets (like "Front desk") that add to each member's own permissions. */
export function RolesPanel({
  roles,
  loading,
  error,
  onReload,
  onChanged,
}: {
  roles: CustomRole[] | null;
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onChanged: (next: CustomRole[]) => void;
}) {
  const toast = useToast();
  const { a } = useAdminT();
  const m = a.staff.rolesPanel;
  const perms = a.staff.permissions;
  const [editing, setEditing] = useState<CustomRole | "new" | null>(null);
  const list = roles ?? [];

  const remove = async (r: CustomRole) => {
    try {
      await api(`/admin/roles/${r.id}`, { method: "DELETE", auth: true });
      onChanged(list.filter((x) => x.id !== r.id));
      toast(m.deleted({ name: r.name }));
      return true;
    } catch (e) {
      toast(errorMessage(e), "error");
      return false;
    }
  };

  const columns: Column<CustomRole>[] = [
    {
      key: "name",
      header: m.colRole,
      cell: (r) => (
        <span className="block max-w-[28rem]">
          <span className="font-medium">{r.name}</span>
          {r.description ? <span className="block text-micro text-ash">{r.description}</span> : null}
        </span>
      ),
    },
    {
      key: "perms",
      header: m.colAllows,
      mobileHidden: true,
      cell: (r) => (r.permissions.length ? <span className="text-ash">{r.permissions.map((p) => perms[p]?.label ?? p).join(", ")}</span> : <span className="text-ash">{m.nothingYet}</span>),
    },
    { key: "count", header: m.colPermissions, cell: (r) => <span className="whitespace-nowrap tabular-nums">{m.permissionsOf({ n: r.permissions.length, max: MAX_PERMISSIONS })}</span> },
    { key: "members", header: m.colMembers, cell: (r) => <span className="whitespace-nowrap">{m.members({ n: r.member_count })}</span> },
  ];

  const add = (
    <Btn variant="primary" className="h-11 shrink-0 whitespace-nowrap" onClick={() => setEditing("new")}>
      {m.add}
    </Btn>
  );

  return (
    <Panel
      title={m.title}
      description={m.description}
      actions={list.length ? add : undefined}
    >
      {loading && !roles ? (
        <Skeleton rows={3} />
      ) : error ? (
        <InlineError error={m.loadError({ error })} onRetry={onReload} />
      ) : (
        <DataList
          rows={list}
          columns={columns}
          rowKey={(r) => r.id}
          onRowClick={(r) => setEditing(r)}
          empty={
            <EmptyState
              title={m.emptyTitle}
              body={m.emptyBody}
              action={add}
            />
          }
        />
      )}
      {editing ? (
        <RoleSheet
          key={editing === "new" ? "new" : editing.id}
          role={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(r, created) => {
            onChanged(created ? [...list, r].sort((a, b) => a.name.localeCompare(b.name)) : list.map((x) => (x.id === r.id ? r : x)));
            setEditing(null);
          }}
          onDelete={async (r) => {
            if (await remove(r)) setEditing(null);
          }}
        />
      ) : null}
    </Panel>
  );
}

function RoleSheet({
  role,
  onClose,
  onSaved,
  onDelete,
}: {
  role: CustomRole | null;
  onClose: () => void;
  onSaved: (r: CustomRole, created: boolean) => void;
  onDelete: (r: CustomRole) => Promise<void>;
}) {
  const toast = useToast();
  const { a, t } = useAdminT();
  const m = a.staff.roleSheet;
  const perms = a.staff.permissions;
  const membersLabel = (n: number) => a.staff.rolesPanel.members({ n });
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [permissions, setPermissions] = useState<Permission[]>(role?.permissions ?? []);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  const errors = {
    name: !name.trim() ? m.errors.name : name.trim().length > 60 ? m.errors.nameLong : null,
    description: description.length > 255 ? m.errors.descriptionLong : null,
    permissions: permissions.length > MAX_PERMISSIONS ? m.errors.tooMany({ max: MAX_PERMISSIONS }) : null,
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const toggle = (code: Permission) => setPermissions((p) => (p.includes(code) ? p.filter((x) => x !== code) : [...p, code]));

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    const body = { name: name.trim(), description: description.trim() || null, permissions };
    try {
      const saved = role
        ? await api<CustomRole>(`/admin/roles/${role.id}`, { method: "PATCH", auth: true, body })
        : await api<CustomRole>("/admin/roles", { method: "POST", auth: true, body });
      toast(role ? (role.member_count ? m.savedUpdated({ members: membersLabel(role.member_count) }) : m.saved) : m.added({ name: saved.name }));
      onSaved(saved, !role);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={role ? role.name : m.addTitle}
      description={role ? m.onRole({ members: membersLabel(role.member_count) }) : m.addDescription}
      footer={
        <>
          {role ? (
            <span className="mr-auto">
              <ConfirmButton onConfirm={() => onDelete(role)} confirmLabel={m.deleteForGood}>
                {m.deleteRole}
              </ConfirmButton>
            </span>
          ) : null}
          <Btn variant="quiet" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={busy}>
            {busy ? t.common.saving : role ? t.common.saveChanges : a.staff.rolesPanel.add}
          </Btn>
        </>
      }
    >
      {role?.member_count ? (
        <p className="petal-sm border border-rose/30 bg-rose/[0.06] px-4 py-3 text-small text-pearl">
          {m.warning({ members: membersLabel(role.member_count) })}
        </p>
      ) : null}
      <Field label={m.name} error={show("name")}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={m.namePlaceholder} maxLength={60} />
      </Field>
      <Field label={m.purpose} hint={m.purposeHint} error={show("description")}>
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={m.purposePlaceholder} maxLength={255} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-small text-ash">{m.canDo}</legend>
        <p className="mb-2 text-micro text-ash">{m.canDoHint}</p>
        <div className="divide-y divide-glass">
          {permissionCodes(perms).map((code) => (
            <div key={code} className="py-2">
              <Toggle checked={permissions.includes(code)} onChange={() => toggle(code)} label={perms[code].label} hint={perms[code].hint} />
            </div>
          ))}
        </div>
        {show("permissions") ? <p className="mt-1.5 text-micro text-magenta">{errors.permissions}</p> : null}
      </fieldset>
    </Sheet>
  );
}
