/**
 * Shared types and helpers for the Academy admin screens (classes, programmes, certificate designs).
 * Types live here (not lib/types.ts) because they describe admin-only API shapes.
 */

import { API_BASE, ApiError, tokenStore } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { localizeProblem, runtimeLocale, type Locale } from "@/lib/i18n";
import { adminMessages } from "@/lib/i18n/admin";

/* ------------------------------------------------------------------------------- API shapes */

export type Paged<T> = { items: T[]; total: number; limit: number; offset: number };

export type BomItem = { variant_id: string; quantity: number };
export type KitTier = { id: string; kit_tier_id: string; program_id: string; tier_code: string; name: string; kit_price_minor: number; bom_items: BomItem[] };

export type AdminProgram = {
  id: string;
  program_id: string;
  code: string;
  title: string;
  /** A business line code. */
  discipline: string;
  format: "ONE_ON_ONE" | "GROUP_COHORT";
  base_tuition_minor: number;
  min_deposit_minor: number;
  min_deposit_bps: number;
  balance_due_days_before: number;
  is_active: boolean;
  certificate_template_id: string | null;
  kit_tiers?: KitTier[];
  /** "What students buy for this training", in display order. */
  supply_product_ids?: string[];
  /** Students apply and the studio approves them before they can pay (ADR-16 #35). */
  requires_approval?: boolean;
};

export type CohortStatus = "DRAFT" | "OPEN" | "FULL" | "IN_SESSION" | "COMPLETED" | "CANCELLED";

export type AdminCohort = {
  id: string;
  cohort_id: string;
  cohort_code: string;
  program_id: string;
  program_title?: string;
  program_code?: string;
  discipline?: string;
  location_id: string;
  lead_educator_staff_id: string;
  cohort_format: "ONE_ON_ONE" | "GROUP_COHORT";
  starts_at_utc: string;
  ends_at_utc: string;
  seat_capacity: number;
  seats_reserved: number;
  seats_enrolled: number;
  seats_available: number;
  status: CohortStatus;
  version: number;
};

export type StaffMember = {
  id: string;
  staff_id: string;
  full_name: string;
  role: string;
  title?: string | null;
  can_train_students?: boolean;
  is_active?: boolean;
};

export type ProductVariant = { id: string; variant_id: string; sku: string; variant_name: string; price_minor: number; is_active: boolean };
export type Product = { id: string; name: string; is_active: boolean; variants: ProductVariant[]; brand_line?: string; images?: { url: string }[] };

export type Enrollment = {
  id: string;
  enrollment_id: string;
  enrollment_number: string;
  cohort_id: string;
  student_user_id: string;
  status: string;
  total_fee_minor: number;
  amount_paid_minor: number;
  balance_remaining_minor: number;
  balance_due_utc?: string | null;
  certificate_id?: string | null;
  student_full_name?: string | null;
  student_name?: string | null;
  student_email?: string | null;
};

export type Certificate = {
  id: string;
  certificate_id: string;
  certificate_number: string;
  enrollment_id: string;
  student_full_name: string;
  program_title: string;
  issued_at_utc: string;
  email_delivery_status: string;
  emailed_at_utc: string | null;
};

/* ------------------------------------------------------------------------------- certificate designs */

export type FontSpec = { family: string; bold: boolean; italic: boolean };
export type CertificateDesign = {
  schema_version: 1;
  palette: { primary: string; accent: string; text: string; background: string };
  fonts: { title: FontSpec; body: FontSpec; recipient: FontSpec };
  font_sizes: { title: number; subtitle: number; recipient: number; body: number };
  border_style: string;
  text_align: string;
  text: { subtitle: string; title: string; intro: string; recipient: string; body: string; footer: string };
  signatures: { label: string; name: string }[];
  show_certificate_number: boolean;
  show_qr_placeholder: boolean;
  background: { fit: string; opacity: number };
};

export type TemplateBackground = { object_key: string; content_type: string; sha256: string; width_px: number; height_px: number; url: string };

export type CertificateTemplate = {
  id: string;
  template_id: string;
  code: string;
  name: string;
  status: "ACTIVE" | "ARCHIVED";
  is_default: boolean;
  orientation: "LANDSCAPE" | "PORTRAIT";
  design: CertificateDesign;
  background: TemplateBackground | null;
  version: number;
  created_at_utc: string;
  updated_at_utc: string;
};

type JsonSchemaNode = { properties?: Record<string, JsonSchemaNode>; $ref?: string; minimum?: number; maximum?: number; maxLength?: number; minLength?: number; default?: unknown; allOf?: JsonSchemaNode[] };

export type TemplateMeta = {
  placeholders: string[];
  font_families: string[];
  border_styles: string[];
  text_alignments: string[];
  orientations: string[];
  background_fits: string[];
  signatures: { min: number; max: number };
  upload: { content_types: string[]; max_bytes: number; max_dimension_px: number; png_requirements: string };
  default_design: CertificateDesign;
  design_json_schema: JsonSchemaNode & { $defs?: Record<string, JsonSchemaNode> };
};

/** Reads a numeric/string limit from the design JSON schema, e.g. limit(meta, ["font_sizes", "title"], "maximum"). */
export function schemaLimit(meta: TemplateMeta | null, path: string[], key: "minimum" | "maximum" | "maxLength" | "minLength"): number | undefined {
  if (!meta) return undefined;
  const root = meta.design_json_schema;
  const defs = root.$defs ?? {};
  const resolve = (node: JsonSchemaNode | undefined): JsonSchemaNode | undefined => {
    if (!node) return undefined;
    const ref = node.$ref ?? node.allOf?.[0]?.$ref;
    if (ref) return defs[ref.split("/").pop() ?? ""];
    return node;
  };
  let node: JsonSchemaNode | undefined = root;
  for (const p of path) node = resolve(resolve(node)?.properties?.[p]);
  const value = node?.[key];
  return typeof value === "number" ? value : undefined;
}

/* ------------------------------------------------------------------------------- labels (text: a.academy.cohortStatus / enrollmentStatus / format) */

type Tone = "positive" | "attention" | "neutral" | "negative";

export const COHORT_TONE: Record<CohortStatus, Tone> = {
  DRAFT: "neutral",
  OPEN: "positive",
  FULL: "attention",
  IN_SESSION: "attention",
  COMPLETED: "neutral",
  CANCELLED: "negative",
};

/** Mirrors the backend cohort state machine so the edit form only offers moves the API accepts. */
export const COHORT_TRANSITIONS: Record<CohortStatus, CohortStatus[]> = {
  DRAFT: ["OPEN"],
  OPEN: ["DRAFT", "FULL", "IN_SESSION"],
  FULL: ["OPEN", "IN_SESSION"],
  IN_SESSION: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const ENROLLMENT_TONE: Record<string, Tone> = {
  PENDING_DEPOSIT: "attention",
  ENROLLED_BALANCE_DUE: "attention",
  ENROLLED_FULLY_PAID: "positive",
  COMPLETED_CERTIFIED: "positive",
  EXPIRED_HOLD: "negative",
  SUSPENDED_OVERDUE: "attention",
  FORFEITED: "negative",
};

/* ------------------------------------------------------------------------------- time (studio = Abidjan = UTC) */

/** ISO UTC -> value for <input type="datetime-local"> in studio time. Abidjan is UTC+0 with no DST. */
export function toStudioInput(isoUtc: string): string {
  return isoUtc.replace(/Z$/, "").slice(0, 16);
}
/** <input type="datetime-local"> value (studio time) -> ISO UTC. */
export function fromStudioInput(local: string): string {
  return `${local.length === 16 ? `${local}:00` : local}Z`;
}

export function shortDate(isoUtc: string, locale: Locale, withTime = false): string {
  return formatDate(isoUtc, locale, { day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) });
}

/** "14 to 16 Dec 2026" / "14 au 16 déc. 2026" style range for class dates. */
export function dateRange(startIso: string, endIso: string, locale: Locale): string {
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => formatDate(d, locale, o);
  const to = adminMessages[locale].academy.rangeTo;
  const sameDay = fmt(startIso, { dateStyle: "short" }) === fmt(endIso, { dateStyle: "short" });
  const sameMonth = fmt(startIso, { month: "short", year: "numeric" }) === fmt(endIso, { month: "short", year: "numeric" });
  if (sameDay) return fmt(startIso, { day: "numeric", month: "short", year: "numeric" });
  if (sameMonth) return `${fmt(startIso, { day: "numeric" })} ${to} ${fmt(endIso, { day: "numeric", month: "short", year: "numeric" })}`;
  return `${fmt(startIso, { day: "numeric", month: "short" })} ${to} ${fmt(endIso, { day: "numeric", month: "short", year: "numeric" })}`;
}

/* ------------------------------------------------------------------------------- errors */

export const isStale = (e: unknown) => e instanceof ApiError && e.status === 409 && /STALE|VERSION|CONCURREN/i.test(e.code ?? "");

/** Turns API validation text into something a person can read ("Value error, UNKNOWN_PLACEHOLDER: x" -> "x"). */
export function cleanMessage(raw: string): string {
  return raw
    .replace(/^Value error,\s*/i, "")
    .replace(/^[A-Z][A-Z0-9_]{3,}:\s*/, "")
    .trim();
}

export type FieldErrors = Record<string, string>;

/**
 * Raw request for binary responses (PDF previews and downloads), keeping the problem's per-field errors.
 * `message` is localised by `code` (lib/i18n/messages/<locale>/errors.ts), else the API's detail.
 */
export class RawProblem extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: FieldErrors,
  ) {
    super(localizeProblem({ code, detail: message, status }, runtimeLocale()));
  }
}

export async function rawRequest(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<Response> {
  const headers = new Headers();
  const token = tokenStore.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body !== undefined && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? "GET",
      headers,
      signal: init.signal,
      body: init.body === undefined ? undefined : init.body instanceof FormData ? init.body : JSON.stringify(init.body),
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new RawProblem(0, "NETWORK_UNREACHABLE", "Can't reach the studio server. Check your connection and try again.", {});
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const fields: FieldErrors = {};
    for (const err of (data?.errors ?? []) as { loc?: (string | number)[]; msg?: string }[]) {
      const loc = (err.loc ?? []).filter((p) => p !== "body" && p !== "design").join(".");
      if (loc && err.msg) fields[loc] = cleanMessage(err.msg);
    }
    throw new RawProblem(res.status, data?.code ?? "HTTP_ERROR", cleanMessage(data?.detail ?? `Request failed (${res.status}).`), fields);
  }
  return res;
}

/** Fetch a protected PDF and open it in a new tab (object URL, revoked after a minute). */
export async function openProtectedFile(path: string, filename: string): Promise<void> {
  // Open the tab synchronously so pop-up blockers allow it, then point it at the blob.
  const tab = window.open("", "_blank");
  try {
    const res = await rawRequest(path);
    const url = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = url;
    else {
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    tab?.close();
    throw e;
  }
}

/* ------------------------------------------------------------------------------- misc */

export function slugCode(text: string, max = 40): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/, "");
}
