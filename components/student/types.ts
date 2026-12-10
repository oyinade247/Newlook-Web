/** Shapes from GET /academy/me/dashboard and /academy/me/certificates (only what the portal uses). */

export type StudentEnrollment = {
  id: string;
  enrollment_number: string;
  cohort_id: string;
  payment_plan_mode: "FULL_UPFRONT" | "SPLIT_DEPOSIT" | string;
  status: string;
  tuition_minor: number;
  kit_minor: number;
  total_fee_minor: number;
  deposit_required_minor: number;
  amount_paid_minor: number;
  balance_remaining_minor: number;
  balance_due_utc: string | null;
  hold_expires_utc: string | null;
  certificate_id: string | null;
  cohort_code?: string;
  cohort_status?: string;
  starts_at_utc?: string;
  ends_at_utc?: string;
  program_id?: string;
  program_title?: string;
  discipline?: string;
  /** What to buy for this training (product ids); filled once the enrolment is confirmed. */
  supply_product_ids?: string[];
};

/** A class application (programmes that need the studio's approval, ADR-16 #35). */
export type ClassApplication = {
  id: string;
  status: "PENDING" | "APPROVED" | "DECLINED" | "WITHDRAWN" | string;
  cohort_id: string;
  cohort_code: string | null;
  starts_at_utc: string | null;
  program_id: string | null;
  program_title: string | null;
  kit_tier_id: string | null;
  payment_plan_mode: "FULL_UPFRONT" | "SPLIT_DEPOSIT" | null;
  message: string | null;
  deposit_override_minor: number | null;
  decision_note: string | null;
  decided_at_utc: string | null;
  created_at_utc: string | null;
};

/** Enrolment statuses that mean the studio confirmed the place (the account is a student). */
export const CONFIRMED_STATUSES = ["ENROLLED_BALANCE_DUE", "ENROLLED_FULLY_PAID", "SUSPENDED_OVERDUE", "COMPLETED_CERTIFIED"];

export type StudentCertificate = {
  id: string;
  certificate_number: string;
  enrollment_id: string;
  program_title: string;
  student_full_name: string;
  download_url: string;
  issued_at_utc: string;
};

export type StudentDashboard = { enrollments: StudentEnrollment[]; certificates: StudentCertificate[] };

export type BalancePayment = {
  invoice_id: string;
  enrollment_id: string;
  status?: string;
  payable_now_minor: number;
  paystack: { reference: string; authorization_url: string; access_code: string } | null;
};

/** Balance payment the student started, kept across the Paystack redirect. */
export const PENDING_BALANCE_KEY = "newlook.lastBalance";
export type PendingBalance = {
  enrollmentId: string;
  invoiceId: string;
  startedAt: number;
  /** What this payment is for, and what was paid before it: the page knows it landed when the paid total grows. */
  amountMinor?: number;
  paidBefore?: number;
};
