"use client";

import { useEffect, useState } from "react";

import { Badge, Btn, DataList, EmptyState, Field, InlineError, Input, Panel, Select, Sheet, Skeleton, Toggle, useAction, useResource, type Column } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import type { Page, Room, RoomType } from "./types";

const ROOM_TYPES: RoomType[] = ["NAIL_DESK", "LASH_BED", "PIERCING_BAY", "SPA_SUITE", "TREATMENT_ROOM", "ACADEMY_LAB"];

export function RoomsPanel() {
  const rooms = useResource(() => api<Page<Room>>(`/admin/resources?location_id=${STUDIO_LOCATION_ID}&include_inactive=true&limit=200`, { auth: true, cache: "no-store" }));
  const { a } = useAdminT();
  const m = a.settings.rooms;
  const [editing, setEditing] = useState<Room | null>(null);
  const [creating, setCreating] = useState(false);

  const columns: Column<Room>[] = [
    { key: "code", header: m.colName, cell: (r) => <span className="font-mono text-small">{r.code}</span> },
    { key: "type", header: m.colType, cell: (r) => (m.types as Record<string, string>)[r.resource_type] ?? r.resource_type },
    { key: "active", header: m.colStatus, cell: (r) => (r.is_active ? <Badge tone="positive">{m.inUse}</Badge> : <Badge tone="negative">{m.outOfUse}</Badge>) },
  ];
  const add = (
    <Btn variant="primary" className="shrink-0 whitespace-nowrap" onClick={() => setCreating(true)}>
      {m.add}
    </Btn>
  );
  const items = [...(rooms.data?.items ?? [])].sort((a, b) => a.resource_type.localeCompare(b.resource_type) || a.code.localeCompare(b.code));

  return (
    <Panel title={m.title} description={m.description} actions={items.length ? add : undefined}>
      {rooms.loading && !rooms.data ? (
        <Skeleton rows={4} />
      ) : rooms.error ? (
        <InlineError error={rooms.error} onRetry={rooms.reload} />
      ) : (
        <DataList rows={items} columns={columns} rowKey={(r) => r.id} onRowClick={setEditing} empty={<EmptyState title={m.emptyTitle} body={m.emptyBody} action={add} />} />
      )}
      <RoomSheet
        open={creating || Boolean(editing)}
        room={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={() => {
          setCreating(false);
          setEditing(null);
          void rooms.reload();
        }}
      />
    </Panel>
  );
}

function RoomSheet({ open, room, onClose, onSaved }: { open: boolean; room: Room | null; onClose: () => void; onSaved: () => void }) {
  const run = useAction();
  const { a, t } = useAdminT();
  const m = a.settings.rooms;
  const [code, setCode] = useState("");
  const [type, setType] = useState<RoomType>("NAIL_DESK");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode(room?.code ?? "");
    setType(room?.resource_type ?? "NAIL_DESK");
    setActive(room?.is_active ?? true);
  }, [open, room]);

  const codeError = code.trim() ? null : m.nameError;

  const save = async () => {
    if (codeError) return;
    setSaving(true);
    const ok = await run(
      () =>
        room
          ? api<Room>(`/admin/resources/${room.id}`, { method: "PATCH", auth: true, body: { code: code.trim(), resource_type: type, is_active: active } })
          : api<Room>("/admin/resources", { method: "POST", auth: true, body: { location_id: STUDIO_LOCATION_ID, code: code.trim(), resource_type: type, is_active: active } }),
      room ? m.saved : m.added,
    );
    setSaving(false);
    if (ok) onSaved();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={room ? room.code : m.add}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Btn>
          <Btn variant="primary" onClick={save} disabled={saving || Boolean(codeError)}>
            {saving ? t.common.saving : room ? t.common.saveChanges : m.add}
          </Btn>
        </>
      }
    >
      <Field label={m.colName} hint={m.nameHint} error={code ? codeError : null}>
        <Input value={code} maxLength={48} onChange={(e) => setCode(e.target.value)} placeholder="NAIL-3" />
      </Field>
      <Field label={m.colType} hint={m.typeHint}>
        <Select value={type} onChange={(e) => setType(e.target.value as RoomType)}>
          {ROOM_TYPES.map((rt) => (
            <option key={rt} value={rt}>
              {m.types[rt]}
            </option>
          ))}
        </Select>
      </Field>
      <Toggle checked={active} onChange={setActive} label={m.inUse} hint={m.activeHint} />
    </Sheet>
  );
}
