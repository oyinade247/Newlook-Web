import type { Permission } from "@/lib/permissions";

export type Page<T> = { items: T[]; total: number; limit: number; offset: number };

export type StaffRole = "STAFF" | "EDUCATOR" | "STUDIO_ADMIN";

export type StaffMember = {
  id: string;
  staff_id: string;
  user_id: string;
  email: string;
  phone_e164: string | null;
  full_name: string;
  role: StaffRole | "CUSTOMER";
  primary_location_id: string;
  title: string;
  can_train_students: boolean;
  is_bookable: boolean;
  is_active: boolean;
  skill_codes: string[];
  permissions: Permission[];
  effective_permissions: Permission[];
  custom_role_id?: string | null;
  custom_role_name?: string | null;
  created_at_utc: string;
};

export type StaffUpsert = {
  email: string;
  phone_e164: string;
  full_name: string;
  primary_location_id: string;
  title: string;
  role: StaffRole;
  can_train_students: boolean;
  is_bookable: boolean;
  is_active: boolean;
  password?: string;
  skill_codes: string[];
  permissions: Permission[];
};

export type WorkingHours = { id: string; staff_id: string; location_id: string; day_of_week: number; start_local: string; end_local: string };

export type SiteBranding = {
  brand_name: string;
  logo_light_url: string;
  logo_dark_url: string;
  favicon_url: string;
  primary_color_hex: string;
  accent_color_hex: string;
  hero_headline: string;
  hero_subheadline: string;
  instagram_url: string | null;
  tiktok_url?: string | null;
  whatsapp_e164: string | null;
  updated_at_utc: string;
};

export type SectionGroup = "HERO_CAROUSEL" | "DISCIPLINE_SHOWCASE" | "LOOKBOOK_GALLERY" | "ACADEMY_HIGHLIGHT" | "SERVICE_REEL";

export type MediaSlot = {
  id: string;
  slot_key: string;
  section_group: SectionGroup;
  title: string;
  caption: string | null;
  media_url: string;
  blur_data_url: string | null;
  alt_text: string;
  display_order: number;
  is_placeholder_seed: boolean;
  /** A bundled sample photo exists for this spot, so "Restore sample photo" is possible. */
  has_sample?: boolean;
  is_active: boolean;
  updated_at_utc: string;
};

export type UploadUrl = { object_key: string; upload_url: string; media_url: string; blur_data_url: string; content_type: string; expires_at_utc: string };

export type RefundMode = "NONE" | "STORE_CREDIT" | "ORIGINAL_PAYMENT";
export type NoShowFeeMode = "RETAIN_DEPOSIT_ONLY" | "FIXED_FEE_MINOR" | "PERCENTAGE_OF_SERVICE" | "FULL_SERVICE_PRICE";

export type StudioSettings = {
  location_id: string;
  slot_grid_step_mins: number;
  min_advance_booking_mins: number;
  checkout_hold_ttl_seconds: number;
  default_min_deposit_minor: number;
  default_deposit_percentage: number;
  noshow_charge_enabled: boolean;
  noshow_fee_mode: NoShowFeeMode;
  noshow_fee_percentage: number;
  noshow_fixed_fee_minor: number;
  block_booking_with_unpaid_noshow: boolean;
  medical_credit_cutoff_hours: number;
  noshow_retail_pickup_retention_days: number;
  infill_override_extra_mins: number;
  cancellation_refund_mode: RefundMode;
  cancellation_refund_cutoff_hours: number;
  cancellation_refund_percent: number;
  reschedule_cutoff_hours: number;
  updated_at_utc: string;
};

export type RoomType = "NAIL_DESK" | "LASH_BED" | "PIERCING_BAY" | "SPA_SUITE" | "TREATMENT_ROOM" | "ACADEMY_LAB";
export type Room = { id: string; location_id: string; code: string; resource_type: RoomType; is_active: boolean };

export type OverrideType = "TRAINING_DAY_GLOBAL_BLOCK" | "STAFF_COHORT_TEACHING" | "STAFF_TIME_OFF" | "EXTRA_WORKING_HOURS";
export type ScheduleOverride = {
  id: string;
  location_id: string;
  staff_id: string | null;
  override_type: OverrideType;
  allow_student_models: boolean;
  source_cohort_id: string | null;
  window_start_utc: string;
  window_end_utc: string;
  reason: string | null;
};

export type EmailDelivery = {
  id: string;
  provider: string;
  template_code: string;
  recipient_email: string;
  subject: string;
  attachment_filename: string | null;
  attachment_content_type: string | null;
  attachment_size_bytes: number | null;
  status: string;
  error_detail: string | null;
  created_at_utc: string;
  sent_at_utc: string | null;
  body_text: string | null;
  body_html: string | null;
};

/** GET/PATCH /admin/studio-features: AI assistant and WhatsApp alert switches. */
export type StudioFeatures = {
  ai_assistant_enabled: boolean;
  ai_assistant_configured: boolean;
  whatsapp_mode: "OFF" | "MANUAL" | "AUTO";
  whatsapp_admin_numbers: string[];
  whatsapp_cloud_configured: boolean;
  notify_bookings: boolean;
  notify_orders: boolean;
  updated_at_utc: string | null;
};

/** GET /admin/roles item: a named permission set added on top of each member's own permissions. */
export type CustomRole = {
  id: string;
  name: string;
  description: string | null;
  permissions: Permission[];
  member_count: number;
  updated_at_utc: string | null;
};
