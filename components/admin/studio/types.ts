/** Local types for the Studio screens (Today, Consent and ID). Mirrors the API responses we read. */

import type { Tone } from "@/components/admin/kit";

export type AppointmentStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW"
  | "EXPIRED";

export type StaffAppointment = {
  id: string;
  booking_reference: string;
  customer_id: string;
  staff_id: string;
  service_id: string | null;
  package_id: string | null;
  booking_source: string;
  service_start_utc: string;
  service_end_utc: string;
  status: AppointmentStatus;
  compliance_cleared: boolean;
  requires_compliance: boolean;
  subtotal_minor: number;
  addons_total_minor: number;
  total_price_minor: number;
  version: number;
  addons: { id: string; addon_id: string; quantity: number; unit_price_minor: number }[];
  /** Staff-only list fields; absent on older API builds. */
  customer_full_name?: string | null;
  customer_phone_e164?: string | null;
  service_name?: string | null;
};

export type StaffMember = { id: string; staff_id: string; full_name: string; is_active: boolean; is_bookable: boolean; title?: string | null };
export type ServiceLite = { id: string; name: string };

export type GateStatus = "NOT_REQUIRED" | "AWAITING_SUBMISSION" | "PENDING_STAFF_REVIEW" | "CLEARED" | "BLOCKED_CONTRAINDICATION";
export type ComplianceGate = {
  appointment_id: string;
  customer_id: string;
  required_waiver_code: string | null;
  requires_id_verification: boolean;
  minimum_age_required: number | null;
  waiver_submission_id: string | null;
  id_verification_id: string | null;
  gate_status: GateStatus;
  is_cleared: boolean;
};

export type IdStatus = "PENDING_REVIEW" | "VERIFIED" | "REJECTED" | "EXPIRED_RETENTION";
export type IdVerification = {
  id: string;
  customer_id: string;
  subject_role: string;
  document_type: string;
  extracted_dob: string;
  document_expires_on: string | null;
  status: IdStatus;
  verified_at_utc: string | null;
  created_at_utc: string;
  /** Staff-only; null for customers and on older API builds. */
  customer_full_name?: string | null;
  customer_phone_e164?: string | null;
};

export type ReviewStatus = "AUTO_APPROVED" | "FLAGGED_FOR_PRACTITIONER" | "PRACTITIONER_APPROVED" | "CONTRAINDICATED_REJECTED";
export type WaiverSubmission = {
  id: string;
  customer_id: string;
  appointment_id: string;
  waiver_template_id: string;
  answers_json: Record<string, unknown> | null;
  has_medical_red_flags: boolean;
  red_flag_codes: string[];
  signer_full_name: string;
  is_minor_guardian_consent: boolean;
  guardian_relationship: string | null;
  review_status: ReviewStatus;
  signed_at_utc: string;
  reviewed_at_utc?: string | null;
  /** Staff-only; null for customers and on older API builds. */
  customer_full_name?: string | null;
  customer_phone_e164?: string | null;
};

export type WaiverQuestionDef = {
  id?: string;
  key?: string;
  label?: string;
  type?: string;
  severity?: string;
  effect?: string;
  disqualifying?: boolean;
  hard_disqualifying?: boolean;
  flag_for_practitioner?: boolean;
  red_flag_code?: string;
};
export type WaiverTemplateFull = {
  id: string;
  code: string;
  title: string;
  questions_schema_json: {
    questions?: WaiverQuestionDef[];
    hard_stop_keys?: string[];
    disqualifying_keys?: string[];
    practitioner_flag_keys?: string[];
    flag_keys?: string[];
  } | null;
};

export const STATUS_TONE: Record<AppointmentStatus, Tone> = {
  PENDING_PAYMENT: "neutral",
  CONFIRMED: "neutral",
  CHECKED_IN: "attention",
  IN_PROGRESS: "positive",
  COMPLETED: "positive",
  CANCELLED: "negative",
  NO_SHOW: "negative",
  EXPIRED: "negative",
};

/** Labels for statuses, gates, documents and ID subjects live in `a.studio.*` (lib/i18n/admin/{en,fr}/studio.ts). */
