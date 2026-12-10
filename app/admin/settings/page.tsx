"use client";

import { useEffect, useState } from "react";

import { RequireAccess } from "@/components/admin/AdminShell";
import { PageHeader, Tabs } from "@/components/admin/kit";
import { AlertsPanel } from "@/components/admin/setup/AlertsPanel";
import { BookingRules } from "@/components/admin/setup/BookingRules";
import { ClosuresPanel } from "@/components/admin/setup/ClosuresPanel";
import { OpeningHoursPanel } from "@/components/admin/setup/OpeningHoursPanel";
import { PromotionsPanel } from "@/components/admin/setup/PromotionsPanel";
import { RoomsPanel } from "@/components/admin/setup/RoomsPanel";
import { SentEmailsPanel } from "@/components/admin/setup/SentEmailsPanel";
import { StudioBrandPanel, TeamSchedulesPanel } from "@/components/admin/setup/StudioPanels";
import { useAuth } from "@/components/providers";
import { useAdminT } from "@/lib/i18n/admin/client";
import { can } from "@/lib/permissions";

type Tab = "hours" | "rules" | "deposits" | "cancellations" | "rooms" | "team" | "studio" | "discounts" | "alerts" | "emails";
const TABS: Tab[] = ["hours", "rules", "deposits", "cancellations", "rooms", "team", "studio", "discounts", "alerts", "emails"];
/** Older deep links keep working. */
const ALIASES: Record<string, Tab> = { closures: "hours" };

export default function SettingsPage() {
  const { user } = useAuth();
  const { a } = useAdminT();
  const L = a.settings.page.tabs;
  // Changing these switches is studio-admin only on the API.
  const isAdmin = can(user, "ADMIN");
  const [tab, setTab] = useState<Tab>("hours");

  // Deep links such as /admin/settings?tab=alerts (used by the assistant's "switch it on" link).
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("tab") ?? "";
    const wanted = (ALIASES[raw] ?? raw) as Tab;
    if (TABS.includes(wanted)) setTab(wanted);
  }, []);

  const choose = (t: Tab) => {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", url);
  };

  const current: Tab = tab === "alerts" && !isAdmin ? "hours" : tab;
  const items: { value: Tab; label: string }[] = [
    { value: "hours", label: L.hours },
    { value: "rules", label: L.rules },
    { value: "deposits", label: L.deposits },
    { value: "cancellations", label: L.cancellations },
    { value: "rooms", label: L.rooms },
    { value: "team", label: L.team },
    { value: "studio", label: L.studio },
    { value: "discounts", label: L.discounts },
    ...(isAdmin ? [{ value: "alerts" as const, label: L.alerts }] : []),
    { value: "emails", label: L.emails },
  ];

  return (
    <RequireAccess requires="CAN_MANAGE_STUDIO_SETTINGS">
      <PageHeader
        title={a.settings.page.title}
        description={a.settings.page.description}
      />
      <Tabs value={current} onChange={choose} items={items} />
      {current === "hours" ? (
        <div className="space-y-6">
          <OpeningHoursPanel />
          <ClosuresPanel />
        </div>
      ) : current === "rules" ? (
        <BookingRules section="booking" />
      ) : current === "deposits" ? (
        <BookingRules section="money" />
      ) : current === "cancellations" ? (
        <BookingRules section="changes" />
      ) : current === "rooms" ? (
        <RoomsPanel />
      ) : current === "team" ? (
        <TeamSchedulesPanel />
      ) : current === "studio" ? (
        <StudioBrandPanel />
      ) : current === "discounts" ? (
        <PromotionsPanel />
      ) : current === "alerts" ? (
        <AlertsPanel />
      ) : (
        <SentEmailsPanel />
      )}
    </RequireAccess>
  );
}
