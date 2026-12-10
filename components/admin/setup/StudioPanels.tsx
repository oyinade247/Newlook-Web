"use client";

import clsx from "clsx";
import Link from "next/link";
import { useMemo } from "react";

import { EmptyState, InlineError, Panel, Skeleton, useResource } from "@/components/admin/kit";
import { useAuth } from "@/components/providers";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";
import { useOpeningHours } from "@/lib/openingHours";
import { can } from "@/lib/permissions";

import { hhmm } from "./shared";
import type { Page, SiteBranding, StaffMember, WorkingHours } from "./types";

const linkBtn =
  "petal-sm inline-flex min-h-11 items-center justify-center gap-2 border border-glass bg-charcoal-2 px-4 text-small font-medium text-pearl transition-colors hover:border-magenta";

/** What clients see about the studio, with a way into the brand editor. */
export function StudioBrandPanel() {
  const { user } = useAuth();
  const isAdmin = can(user, "ADMIN");
  const { a } = useAdminT();
  const m = a.settings.studio;
  const brand = useResource(() => api<SiteBranding>("/public/branding", { cache: "no-store" }));
  const b = brand.data;

  return (
    <Panel
      title={m.title}
      description={m.description}
      actions={
        isAdmin ? (
          <Link href="/admin/brand" className={clsx(linkBtn, "shrink-0 whitespace-nowrap")}>
            {m.editBrand}
          </Link>
        ) : undefined
      }
    >
      {brand.loading && !b ? (
        <Skeleton rows={4} />
      ) : brand.error || !b ? (
        <InlineError error={brand.error ?? m.loadError} onRetry={brand.reload} />
      ) : (
        <dl className="grid gap-x-6 gap-y-4 text-small sm:grid-cols-2">
          <Detail label={m.name} value={b.brand_name} />
          <Detail label={m.whatsapp} value={b.whatsapp_e164 || m.whatsappUnset} muted={!b.whatsapp_e164} />
          <Detail label={m.instagram} value={b.instagram_url || m.instagramUnset} muted={!b.instagram_url} />
          <Detail label={m.tiktok} value={b.tiktok_url || m.tiktokUnset} muted={!b.tiktok_url} />
          <Detail label={m.colours} value={m.colourPair({ a: b.primary_color_hex, b: b.accent_color_hex })} swatches={[b.primary_color_hex, b.accent_color_hex]} />
          <Detail label={m.headline} value={b.hero_headline} wide />
          <Detail label={m.subheadline} value={b.hero_subheadline} wide />
        </dl>
      )}
      {!isAdmin ? <p className="mt-5 text-micro text-ash">{m.adminOnly}</p> : null}
    </Panel>
  );
}

function Detail({ label, value, muted, wide, swatches }: { label: string; value: string; muted?: boolean; wide?: boolean; swatches?: string[] }) {
  return (
    <div className={clsx("min-w-0", wide && "sm:col-span-2")}>
      <dt className="text-micro text-ash">{label}</dt>
      <dd className={clsx("mt-1 flex items-center gap-2 break-words", muted ? "text-ash" : "text-pearl")}>
        {swatches?.map((c) => <span key={c} aria-hidden className="size-4 shrink-0 rounded-full border border-glass-strong" style={{ background: c }} />)}
        <span className="min-w-0 break-words">{value}</span>
      </dd>
    </div>
  );
}

/** Who works when, at a glance, checked against the opening hours. Editing lives on the Team page. */
export function TeamSchedulesPanel() {
  const { user } = useAuth();
  const isAdmin = can(user, "ADMIN");
  const shifts = useResource(() => api<Page<WorkingHours>>(`/admin/working-hours?location_id=${STUDIO_LOCATION_ID}&limit=200`, { auth: true, cache: "no-store" }));
  // The team list is admin-only; others still see the shifts.
  const staff = useResource(() => api<Page<StaffMember>>("/admin/staff?limit=200", { auth: true, cache: "no-store" }));
  const { hours } = useOpeningHours();
  const { a, t } = useAdminT();
  const m = a.settings.team;

  const people = useMemo(() => {
    const names = new Map((staff.data?.items ?? []).map((m) => [m.staff_id, m]));
    const by = new Map<string, WorkingHours[]>();
    for (const s of shifts.data?.items ?? []) by.set(s.staff_id, [...(by.get(s.staff_id) ?? []), s]);
    return [...by.entries()]
      .map(([id, list]) => ({ id, member: names.get(id), list: list.sort((a, b) => a.day_of_week - b.day_of_week || a.start_local.localeCompare(b.start_local)) }))
      .sort((a, b) => (a.member?.full_name ?? "").localeCompare(b.member?.full_name ?? ""));
  }, [shifts.data, staff.data]);

  const openOn = (dow: number) => (hours?.configured ? hours.days.find((d) => d.day_of_week === dow) : undefined);
  const outside = (s: WorkingHours) => {
    if (!hours?.configured) return false;
    const o = openOn(s.day_of_week);
    return !o || hhmm(s.start_local) < o.open_local || hhmm(s.end_local) > o.close_local;
  };

  return (
    <Panel
      title={m.title}
      description={m.description}
      actions={
        isAdmin ? (
          <Link href="/admin/staff" className={clsx(linkBtn, "shrink-0 whitespace-nowrap")}>
            {m.editHours}
          </Link>
        ) : undefined
      }
    >
      {shifts.loading && !shifts.data ? (
        <Skeleton rows={4} />
      ) : shifts.error ? (
        <InlineError error={shifts.error} onRetry={shifts.reload} />
      ) : !people.length ? (
        <EmptyState title={m.emptyTitle} body={m.emptyBody} />
      ) : (
        <ul className="divide-y divide-glass">
          {people.map((p) => (
            <li key={p.id} className="py-3.5">
              <p className="text-small text-pearl">
                {p.member?.full_name ?? m.aTeamMember}
                {p.member?.title ? <span className="text-ash"> · {p.member.title}</span> : null}
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {p.list.map((s) => (
                  <li
                    key={s.id}
                    title={outside(s) ? m.partlyOutside : undefined}
                    className={clsx("rounded-full border px-2.5 py-1 text-micro tabular-nums", outside(s) ? "border-glass/50 text-ash" : "border-glass text-pearl/90")}
                  >
                    {`${t.common.weekdaysShort[s.day_of_week] ?? ""} ${hhmm(s.start_local)} – ${hhmm(s.end_local)}`}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
