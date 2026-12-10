/** Local types for the front-desk booking flow. Mirrors the API responses we read. */

export type FdCustomer = {
  id: string;
  full_name: string;
  email: string | null;
  phone_e164: string | null;
  date_of_birth: string | null;
};

export type FdService = {
  id: string;
  name: string;
  discipline: string;
  service_category: string;
  base_price_minor: number;
  base_duration_mins: number;
  required_skill_code: string | null;
  has_precheckout_safety_gate: boolean;
  requires_id_verification: boolean;
  required_waiver_code: string | null;
  allowed_addon_ids: string[];
  is_active: boolean;
};

export type FdPackage = {
  id: string;
  name: string;
  description: string;
  primary_discipline: string;
  required_skill_code: string | null;
  included_service_ids: string[];
  package_price_minor: number;
  package_duration_mins: number;
  allowed_addon_ids: string[];
  has_precheckout_safety_gate: boolean;
  requires_id_verification: boolean;
  required_waiver_code: string | null;
  is_active: boolean;
};

export type FdAddon = {
  id: string;
  name: string;
  price_minor: number;
  additional_duration_mins: number;
  is_active: boolean;
  /** Chosen quantity (e.g. rhinestones per nail). Missing means 1. */
  quantity?: number;
};

export type FdStaff = {
  id: string;
  full_name: string;
  title?: string | null;
  is_active: boolean;
  is_bookable: boolean;
  skill_codes?: string[];
};

export type FdSlot = { service_start_utc: string; service_end_utc: string; available_staff_ids: string[] };

export type FdAvailability = {
  target_date: string;
  is_bookable_date: boolean;
  global_override_notice: string | null;
  quote_summary: {
    total_price_minor: number;
    client_duration_mins: number;
    sterilization_buffer_mins: number;
    has_precheckout_safety_gate: boolean;
  } | null;
  infill_diagnostic: { eligible: boolean; code: string | null; reason: string | null } | null;
  slots: FdSlot[];
};

export type FdCheckout = {
  checkout_session_id: string;
  status: string;
  customer_id: string;
  payable_now_minor: number;
  deferred_balance_minor: number;
  grand_contract_minor: number;
  hold_expires_utc: string | null;
  settled_at_utc: string | null;
  paystack: { reference: string; authorization_url: string | null } | null;
  appointment_id: string | null;
  line_items: { description: string; contract_amount_minor: number }[];
};

export type FdAppointment = {
  id: string;
  booking_reference: string;
  status: string;
  staff_id: string;
  service_start_utc: string;
  service_end_utc: string;
  total_price_minor: number;
};

/** What is being booked: a single treatment or a package. */
export type Treatment =
  | { kind: "service"; item: FdService }
  | { kind: "package"; item: FdPackage };

export type PaymentMode = "PAYLINK" | "DESK";

export const treatmentName = (t: Treatment) => t.item.name;
export const treatmentPrice = (t: Treatment) => (t.kind === "service" ? t.item.base_price_minor : t.item.package_price_minor);
export const treatmentDuration = (t: Treatment) => (t.kind === "service" ? t.item.base_duration_mins : t.item.package_duration_mins);
export const treatmentSkill = (t: Treatment) => t.item.required_skill_code;
export const treatmentHasSafetyGate = (t: Treatment) => t.item.has_precheckout_safety_gate;

/** The contraindication checklist read to the customer lives in a.frontdesk.payment.safetyChecks. */
