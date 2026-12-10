"use client";

import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";

import { Btn, Field, Input, Select, Sheet, Toggle, useAction } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import type { Permission } from "@/lib/permissions";

import { normalizeCiPhone } from "./shared";
import type { CustomRole, StaffMember, StaffRole, StaffUpsert } from "./types";

type Form = {
  full_name: string;
  email: string;
  phone: string;
  title: string;
  role: StaffRole;
  can_train_students: boolean;
  skill_codes: string[];
  permissions: Permission[];
  password: string;
  is_bookable: boolean;
  is_active: boolean;
  custom_role_id: string;
};

const blank: Form = {
  full_name: "",
  email: "",
  phone: "+225 ",
  title: "",
  role: "STAFF",
  can_train_students: false,
  skill_codes: [],
  permissions: [],
  password: "",
  is_bookable: true,
  is_active: true,
  custom_role_id: "",
};

function fromMember(m: StaffMember): Form {
  return {
    full_name: m.full_name,
    email: m.email,
    phone: m.phone_e164 ?? "+225 ",
    title: m.title,
    role: m.role === "EDUCATOR" ? "EDUCATOR" : m.role === "STUDIO_ADMIN" ? "STUDIO_ADMIN" : "STAFF",
    can_train_students: m.can_train_students,
    skill_codes: m.skill_codes,
    permissions: m.permissions,
    password: "",
    is_bookable: m.is_bookable,
    is_active: m.is_active,
    custom_role_id: m.custom_role_id ?? "",
  };
}

/** Built-in skill codes get a translated label; custom codes typed by the studio show title-cased (NAIL_ART -> "Nail art"). */
export function skillLabel(labels: Record<string, string>, code: string): string {
  const known = labels[code];
  if (known) return known;
  const s = code.toLowerCase().replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Permission codes in display order (the key order of `a.staff.permissions`). */
export const permissionCodes = (perms: Record<Permission, unknown>) => Object.keys(perms) as Permission[];

/** Create (member = null) or edit a team member. */
export function StaffSheet({
  open,
  member,
  knownSkills,
  roles = [],
  onClose,
  onSaved,
  onEditHours,
}: {
  open: boolean;
  member: StaffMember | null;
  knownSkills: string[];
  /** Custom roles to pick from (GET /admin/roles). */
  roles?: CustomRole[];
  onClose: () => void;
  onSaved: (m: StaffMember) => void;
  onEditHours?: (m: StaffMember) => void;
}) {
  const run = useAction();
  const { a, t } = useAdminT();
  const m = a.staff.sheet;
  const perms = a.staff.permissions;
  const [form, setForm] = useState<Form>(blank);
  const [customSkill, setCustomSkill] = useState("");
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(member ? fromMember(member) : blank);
    setCustomSkill("");
    setTried(false);
  }, [open, member]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const isNew = !member;
  const isAdmin = form.role === "STUDIO_ADMIN";

  const skillChoices = useMemo(() => Array.from(new Set([...knownSkills, ...form.skill_codes])).sort(), [knownSkills, form.skill_codes]);

  const phone = normalizeCiPhone(form.phone);
  const errors = {
    full_name: form.full_name.trim().length < 2 ? m.errors.fullName : null,
    email: /^\S+@\S+\.\S+$/.test(form.email.trim()) ? null : m.errors.email,
    phone: phone ? null : m.errors.phone,
    title: form.title.trim().length < 2 ? m.errors.title : null,
    password:
      isNew && form.password.length < 8
        ? m.errors.passwordNew
        : !isNew && form.password && form.password.length < 8
          ? m.errors.passwordEdit
          : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const addCustomSkill = () => {
    const code = customSkill.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    if (!code) return;
    if (!form.skill_codes.includes(code)) set("skill_codes", [...form.skill_codes, code]);
    setCustomSkill("");
  };

  const save = async () => {
    setTried(true);
    if (!valid || !phone) return;
    setSaving(true);
    const body: StaffUpsert = {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      phone_e164: phone,
      title: form.title.trim(),
      role: form.role,
      primary_location_id: member?.primary_location_id ?? STUDIO_LOCATION_ID,
      can_train_students: form.can_train_students,
      skill_codes: form.skill_codes,
      permissions: form.permissions,
      is_bookable: form.is_bookable,
      is_active: form.is_active,
      ...(form.password ? { password: form.password } : {}),
    };
    const saved = await run(
      () =>
        isNew
          ? api<StaffMember>("/admin/staff", { method: "POST", auth: true, body })
          : api<StaffMember>(`/admin/staff/${member.staff_id}`, { method: "PUT", auth: true, body }),
      isNew ? m.added({ name: body.full_name }) : m.saved,
    );
    // The custom role is set through its own endpoint, once the member exists.
    const roleId = isAdmin ? "" : form.custom_role_id;
    const roleChanged = roleId !== (member?.custom_role_id ?? "");
    if (saved && roleChanged) {
      const ok = await run(() => api(`/admin/staff/${saved.staff_id}/role`, { method: "PUT", auth: true, body: { role_id: roleId || null } }));
      if (ok === null) {
        setSaving(false);
        return;
      }
      const role = roles.find((r) => r.id === roleId);
      saved.custom_role_id = role?.id ?? null;
      saved.custom_role_name = role?.name ?? null;
    }
    setSaving(false);
    if (saved) onSaved(saved);
  };

  const chosenRole = roles.find((r) => r.id === form.custom_role_id);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? m.addTitle : member.full_name}
      description={isNew ? m.addDescription : m.editDescription}
      footer={
        <>
          {!isNew && onEditHours ? (
            <Btn variant="quiet" onClick={() => onEditHours(member)} className="mr-auto">
              {m.setWorkingHours}
            </Btn>
          ) : null}
          <Btn variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={saving}>
            {saving ? t.common.saving : isNew ? m.addButton : t.common.saveChanges}
          </Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={m.fullName} error={show("full_name")} className="sm:col-span-2">
          <Input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} autoComplete="off" />
        </Field>
        <Field label={m.email} error={show("email")}>
          <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="off" />
        </Field>
        <Field label={m.phone} hint={m.phoneHint} error={show("phone")}>
          <Input type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+225 07 00 00 00 00" />
        </Field>
        <Field label={m.title} hint={m.titleHint} error={show("title")}>
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder={m.titlePlaceholder} />
        </Field>
        <Field label={m.role}>
          <Select value={form.role} onChange={(e) => set("role", e.target.value as StaffRole)}>
            <option value="STAFF">{a.staff.roles.STAFF}</option>
            <option value="EDUCATOR">{a.staff.roles.EDUCATOR}</option>
            {member?.role === "STUDIO_ADMIN" ? <option value="STUDIO_ADMIN">{a.staff.roles.STUDIO_ADMIN}</option> : null}
          </Select>
        </Field>
        <Field
          label={isNew ? m.initialPassword : m.newPassword}
          hint={isNew ? m.initialPasswordHint : m.newPasswordHint}
          error={show("password")}
          className="sm:col-span-2"
        >
          <Input type="password" value={form.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />
        </Field>
      </div>

      <div className="divide-y divide-glass border-y border-glass">
        <div className="py-2">
          <Toggle checked={form.is_bookable} onChange={(v) => set("is_bookable", v)} label={m.bookableLabel} hint={m.bookableHint} />
        </div>
        <div className="py-2">
          <Toggle checked={form.can_train_students} onChange={(v) => set("can_train_students", v)} label={m.trainLabel} hint={m.trainHint} />
        </div>
        <div className="py-2">
          <Toggle checked={form.is_active} onChange={(v) => set("is_active", v)} label={m.activeLabel} hint={m.activeHint} />
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-small text-ash">{m.skills}</legend>
        <p className="mb-3 text-micro text-ash">{m.skillsHint}</p>
        <div className="flex flex-wrap gap-2">
          {skillChoices.map((code) => {
            const on = form.skill_codes.includes(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={on}
                onClick={() => set("skill_codes", toggleIn(form.skill_codes, code))}
                className={clsx(
                  "rounded-full border px-3 py-1.5 text-micro transition-colors focus-visible:outline-2 focus-visible:outline-magenta",
                  on ? "border-magenta bg-magenta/15 text-pearl" : "border-glass text-ash hover:text-pearl",
                )}
              >
                {skillLabel(a.staff.skills, code)}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex gap-2">
          <Input
            aria-label={m.addSkillAria}
            value={customSkill}
            onChange={(e) => setCustomSkill(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomSkill();
              }
            }}
            placeholder={m.addSkillPlaceholder}
          />
          <Btn onClick={addCustomSkill} disabled={!customSkill.trim()}>
            {m.addSkill}
          </Btn>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-small text-ash">{m.whatTheyCanDo}</legend>
        {isAdmin ? (
          <p className="text-micro text-ash">{m.adminsDoEverything}</p>
        ) : (
          <>
            <Field
              label={m.customRole}
              hint={
                roles.length
                  ? chosenRole
                    ? chosenRole.permissions.length
                      ? m.roleAdds({ role: chosenRole.name, perms: chosenRole.permissions.map((c) => perms[c]?.label ?? c).join(", ") })
                      : m.roleAddsNothing({ role: chosenRole.name })
                    : m.pickRole
                  : m.noRolesYet
              }
              className="mb-3"
            >
              <Select value={form.custom_role_id} onChange={(e) => set("custom_role_id", e.target.value)} disabled={!roles.length && !form.custom_role_id} className="h-11">
                <option value="">{m.noRole}</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
                {form.custom_role_id && !chosenRole ? <option value={form.custom_role_id}>{member?.custom_role_name ?? m.currentRole}</option> : null}
              </Select>
            </Field>
            <p className="mb-1 text-micro text-ash">{m.ownPermissions}</p>
            <div className="divide-y divide-glass">
              {permissionCodes(perms).map((code) => {
                const p = perms[code];
                const fromRole = chosenRole?.permissions.includes(code);
                return (
                  <div key={code} className="py-2">
                    <Toggle
                      checked={form.permissions.includes(code)}
                      onChange={() => set("permissions", toggleIn(form.permissions, code))}
                      label={p.label}
                      hint={fromRole && !form.permissions.includes(code) ? m.alreadyFromRole({ hint: p.hint, role: chosenRole!.name }) : p.hint}
                    />
                  </div>
                );
              })}
            </div>
          </>
        )}
      </fieldset>
    </Sheet>
  );
}
