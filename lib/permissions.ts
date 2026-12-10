import type { User } from "./types";

/** The 8 staff permissions from the backend (identity.staff_permissions). STUDIO_ADMIN has all of them. */
export type Permission =
  | "CAN_CREATE_CUSTOMER_BOOKING"
  | "CAN_OVERRIDE_INFILL_WINDOW"
  | "CAN_VERIFY_COMPLIANCE"
  | "CAN_CHECK_IN_CUSTOMERS"
  | "CAN_MANAGE_PACKAGES_AND_CATALOG"
  | "CAN_MANAGE_STUDIO_SETTINGS"
  | "CAN_MANAGE_INVENTORY_POOLS"
  | "CAN_MANAGE_ACADEMY_COHORTS";

/** "ADMIN" = studio admin only (staff accounts, brand). "STAFF" = any team member (e.g. their own day on Today).
 *  "ACADEMY_VIEW" = educators (read classes and students, certify) or anyone who manages the academy. */
export type Requirement = Permission | "ADMIN" | "STAFF" | "ACADEMY_VIEW";

export type AdminSectionKey = "overview" | "payments" | "clients" | "book" | "today" | "compliance" | "orders" | "products" | "catalog" | "academy" | "certificates" | "staff" | "brand" | "settings" | "assistant";

/** Labels and descriptions are translated: `useAdminT().a.shell.sections[key]` (lib/i18n/admin). */
export type AdminSection = {
  href: string;
  key: AdminSectionKey;
  requires: Requirement;
  group: "Studio" | "Sell" | "Academy" | "Setup";
};

/** Console sections in sidebar order. Each page must enforce the same requirement (see RequireAccess). */
export const ADMIN_SECTIONS: AdminSection[] = [
  { href: "/admin/overview", key: "overview", requires: "ADMIN", group: "Studio" },
  { href: "/admin/payments", key: "payments", requires: "ADMIN", group: "Studio" },
  { href: "/admin/book", key: "book", requires: "CAN_CREATE_CUSTOMER_BOOKING", group: "Studio" },
  { href: "/admin/clients", key: "clients", requires: "CAN_CREATE_CUSTOMER_BOOKING", group: "Studio" },
  { href: "/admin/today", key: "today", requires: "STAFF", group: "Studio" },
  { href: "/admin/compliance", key: "compliance", requires: "CAN_VERIFY_COMPLIANCE", group: "Studio" },
  { href: "/admin/orders", key: "orders", requires: "CAN_MANAGE_INVENTORY_POOLS", group: "Sell" },
  { href: "/admin/products", key: "products", requires: "CAN_MANAGE_INVENTORY_POOLS", group: "Sell" },
  { href: "/admin/catalog", key: "catalog", requires: "CAN_MANAGE_PACKAGES_AND_CATALOG", group: "Sell" },
  { href: "/admin/academy", key: "academy", requires: "ACADEMY_VIEW", group: "Academy" },
  { href: "/admin/certificates", key: "certificates", requires: "ACADEMY_VIEW", group: "Academy" },
  { href: "/admin/staff", key: "staff", requires: "ADMIN", group: "Setup" },
  { href: "/admin/brand", key: "brand", requires: "ADMIN", group: "Setup" },
  { href: "/admin/settings", key: "settings", requires: "CAN_MANAGE_STUDIO_SETTINGS", group: "Setup" },
  { href: "/admin/assistant", key: "assistant", requires: "ADMIN", group: "Setup" },
];

export function isStaff(user: User | null): boolean {
  return Boolean(user && user.role !== "CUSTOMER");
}

export function can(user: User | null, requirement: Requirement): boolean {
  if (!user || user.role === "CUSTOMER") return false;
  if (user.role === "STUDIO_ADMIN") return true;
  if (requirement === "ADMIN") return false;
  if (requirement === "STAFF") return true;
  if (requirement === "ACADEMY_VIEW") return user.role === "EDUCATOR" || (user.permissions ?? []).includes("CAN_MANAGE_ACADEMY_COHORTS");
  return (user.permissions ?? []).includes(requirement);
}

export function visibleSections(user: User | null): AdminSection[] {
  return ADMIN_SECTIONS.filter((s) => can(user, s.requires));
}
