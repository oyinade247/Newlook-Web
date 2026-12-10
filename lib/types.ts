/** Shapes returned by the NewLook API (/api/v1). Only the fields the site uses are typed. */

export type Paginated<T> = { items: T[]; total: number; limit: number; offset: number };

export type Branding = {
  brand_name: string;
  logo_light_url: string | null;
  logo_dark_url: string | null;
  hero_headline: string | null;
  hero_subheadline: string | null;
  instagram_url: string | null;
  tiktok_url?: string | null;
  whatsapp_e164: string | null;
};

export type CmsSlot = {
  slot_key: string;
  section_group: string;
  title: string | null;
  caption: string | null;
  media_url: string;
  blur_data_url: string | null;
  alt_text: string | null;
  display_order: number;
  is_placeholder_seed?: boolean;
};

/** A business line code (NAILS, LASHES, BROWS, ...): admin-managed, see lib/businessLines.ts. */
export type Discipline = string;

export type Service = {
  id: string;
  name: string;
  discipline: Discipline;
  service_category: string;
  base_price_minor: number;
  currency: "XOF";
  base_duration_mins: number;
  sterilization_buffer_mins: number;
  deposit_percentage: number;
  min_deposit_minor: number;
  has_precheckout_safety_gate: boolean;
  required_waiver_code: string | null;
  requires_id_verification: boolean;
  allowed_addon_ids: string[];
  is_active: boolean;
  /** Visit rules: needs at least one of these in the same visit / can't share a visit with these. */
  requires_service_ids?: string[];
  excludes_service_ids?: string[];
};

export type Addon = {
  id: string;
  name: string;
  price_minor: number;
  additional_duration_mins: number;
  /** Treatment options (nail shape, length, design, toppings...). All optional for older payloads. */
  code?: string;
  max_quantity?: number;
  group_id?: string | null;
  image_url?: string | null;
  description?: string | null;
  display_order?: number;
  is_active?: boolean;
  /** Choice rules: needs at least one of `requires_addon_ids`; can't go with `excludes_addon_ids` (both ways). */
  requires_addon_ids?: string[];
  excludes_addon_ids?: string[];
  /** How many the client chose (cart only). Missing means 1. */
  quantity?: number;
};

/** A named set of choices offered with a treatment, e.g. "Nail shape" (pick one) or "Toppings" (pick any). */
export type AddonGroup = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  selection_mode: "SINGLE" | "MULTI";
  is_required: boolean;
  display_order: number;
  is_active: boolean;
};

/** GET /scheduling/services/{id}/options: ordered groups with their choices, plus ungrouped extras. */
export type ServiceOptions = {
  groups: (AddonGroup & { options: Addon[] })[];
  extras: Addon[];
};

export type Slot = { service_start_utc: string; service_end_utc: string; available_staff_ids: string[] };

export type Availability = {
  target_date: string;
  location_timezone: string;
  is_bookable_date: boolean;
  global_override_notice: string | null;
  quote_summary: QuoteSummary | null;
  slots: Slot[];
};

/** Price and time for one treatment with its choices. Discount fields come with festival discounts. */
export type QuoteSummary = {
  total_price_minor: number;
  client_duration_mins: number;
  sterilization_buffer_mins: number;
  total_occupied_mins: number;
  has_precheckout_safety_gate: boolean;
  discount_minor?: number;
  promotion_name?: string | null;
  price_before_discount_minor?: number;
};

/** POST /scheduling/availability/visit: several treatments back to back in one visit. */
export type VisitAvailability = {
  target_date: string;
  items: { index: number; service_id: string | null; package_id: string | null; quote_summary: QuoteSummary }[];
  total_price_minor: number;
  discount_minor: number;
  price_before_discount_minor: number;
  client_duration_mins: number;
  options: VisitOption[];
};

/** `staff_id`: the specialist planned for this treatment; send it at checkout so the plan holds. */
export type VisitLeg = { index: number; service_start_utc: string; service_end_utc: string; staff_id?: string | null };
export type VisitOption = { service_start_utc: string; service_end_utc: string; legs: VisitLeg[] };

/** A festival discount (GET /scheduling/promotions). Dates are inclusive studio days, YYYY-MM-DD. */
export type Promotion = {
  id: string;
  name: string;
  description: string | null;
  discount_type: "PERCENT" | "FIXED";
  percent_off: number | null;
  amount_off_minor: number | null;
  starts_on: string;
  ends_on: string;
  disciplines: string[];
  service_ids: string[];
  is_active: boolean;
};

export type Variant = {
  variant_id: string;
  sku: string;
  variant_name: string;
  price_minor: number;
  available_qty: number;
  retail_available_qty?: number;
};

export type Product = {
  product_id: string;
  slug: string;
  name: string;
  brand_line: "NEWLOOK_SIGNATURE" | "WHITE_LABEL_PRO" | "ACADEMY_SUPPLY";
  description: string;
  variants: Variant[];
  /** Ordered photos; the first is the cover. Empty when the admin hasn't added any. */
  images?: ProductImage[];
  image_url?: string | null;
};

export type ProductImage = { url: string; alt: string };

export type Cohort = {
  cohort_id: string;
  cohort_code: string;
  program_id: string;
  program_title: string;
  discipline: Discipline;
  cohort_format: "ONE_ON_ONE" | "GROUP_COHORT";
  starts_at_utc: string;
  ends_at_utc: string;
  seat_capacity: number;
  seats_available: number;
  status: string;
  base_tuition_minor: number;
  min_deposit_bps: number;
  min_deposit_minor: number;
};

export type KitTier = { kit_tier_id: string; name: string; kit_price_minor: number };
export type Program = {
  program_id: string;
  title: string;
  kit_tiers: KitTier[];
  /** Students apply and the studio approves them before they can pay (ADR-16 #35). */
  requires_approval?: boolean;
  min_deposit_minor?: number;
  min_deposit_bps?: number;
};

export type User = {
  id: string;
  email: string;
  full_name: string;
  role: "CUSTOMER" | "STAFF" | "EDUCATOR" | "STUDIO_ADMIN" | string;
  phone_e164?: string | null;
  date_of_birth?: string | null;
  staff_id?: string | null;
  permissions?: string[];
};
export type AuthResponse = { access_token: string; user: User; is_new_user?: boolean };

export type CheckoutSession = {
  checkout_session_id: string;
  status: "AWAITING_PAYMENT" | "SETTLED" | "EXPIRED" | "FAILED" | "SETTLED_LATE_RECOVERY" | "CONFLICT_REFUND_REQUIRED" | string;
  payable_now_minor: number;
  deferred_balance_minor: number;
  wallet_credit_applied_minor: number;
  grand_contract_minor: number;
  hold_expires_utc: string | null;
  paystack: { reference: string; authorization_url: string; access_code: string } | null;
  appointment_id: string | null;
  retail_order_id: string | null;
  enrollment_id: string | null;
};

export type Appointment = {
  id: string;
  booking_reference: string;
  service_id: string;
  service_name?: string | null;
  service_start_utc: string;
  service_end_utc: string;
  status: string;
  total_price_minor: number;
  requires_compliance: boolean;
  compliance_cleared: boolean;
  staff_id?: string | null;
  version?: number;
  /** The options booked with the treatment; the same ids give the same duration when moving it. */
  addons?: { addon_id: string; quantity: number }[];
};

/** The signed-in client's New Look store credit. */
export type Wallet = { balance_minor: number; currency: string };

export type WaiverQuestion = { key: string; label: string; type: string };
export type WaiverTemplate = {
  id: string;
  code: string;
  title: string;
  body_markdown: string | null;
  questions_schema_json: { questions?: WaiverQuestion[] } | null;
};

export type Problem = { status: number; code: string; detail: string; title?: string };
