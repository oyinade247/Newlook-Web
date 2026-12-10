import type {
  Addon,
  Appointment,
  AuthResponse,
  Availability,
  Branding,
  CheckoutSession,
  CmsSlot,
  Cohort,
  Paginated,
  Problem,
  Product,
  Program,
  Service,
  User,
  WaiverTemplate,
  Wallet,
} from "./types";
import { STUDIO_LOCATION_ID } from "./format";
import { localizeProblem, runtimeLocale } from "./i18n";

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");
export const API_ORIGIN = new URL(API_BASE).origin;

/**
 * Error carrying the API's RFC 9457 problem details, so screens can branch on `code`.
 * `message` is read in the visitor's language at the moment it is shown: mapped by `code`
 * (lib/i18n/messages/<locale>/errors.ts), else the API's English `detail`.
 */
export class ApiError extends Error {
  constructor(public readonly problem: Problem) {
    super();
    this.name = "ApiError";
    Object.defineProperty(this, "message", {
      configurable: true,
      enumerable: false,
      get: () => localizeProblem(this.problem, runtimeLocale()) || `Request failed (${this.problem.status})`,
    });
  }
  get code() {
    return this.problem.code;
  }
  get status() {
    return this.problem.status;
  }
}

const TOKEN_KEY = "newlook.token";
export const tokenStore = {
  get: () => (typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => window.localStorage.setItem(TOKEN_KEY, t),
  clear: () => window.localStorage.removeItem(TOKEN_KEY),
};

/** Absolute URL for media the API returns as a path (seed media, local storage proxy). */
export function mediaUrl(pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null;
  return /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${API_ORIGIN}${pathOrUrl}`;
}

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  auth?: boolean;
  idempotencyKey?: string;
  /** Next.js data cache for server components (public catalog data). */
  revalidate?: number | false;
  tags?: string[];
};

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { body, auth, idempotencyKey, revalidate, tags, headers, ...rest } = opts;
  const h = new Headers(headers);
  if (body !== undefined && !(body instanceof FormData)) h.set("Content-Type", "application/json");
  if (idempotencyKey) h.set("Idempotency-Key", idempotencyKey);
  if (auth) {
    const token = tokenStore.get();
    if (token) h.set("Authorization", `Bearer ${token}`);
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: h,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      ...(revalidate !== undefined || tags ? { next: { revalidate, tags } } : {}),
    });
  } catch {
    throw new ApiError({
      status: 0,
      code: "NETWORK_UNREACHABLE",
      detail: "Can't reach the studio server. Check your connection and try again.",
    });
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError({
      status: res.status,
      code: data?.code ?? "HTTP_ERROR",
      detail: data?.detail ?? `Request failed (${res.status}).`,
      title: data?.title,
    });
  }
  return data as T;
}

export const newIdempotencyKey = (prefix = "web") =>
  `${prefix}-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Date.now().toString(36)}`;

// ------------------------------------------------------------------ public catalog (server-cacheable)
const PUBLIC = { revalidate: 60 };

export const getBranding = () => api<Branding>("/public/branding", { ...PUBLIC, tags: ["site-branding"] });
export const getCmsMedia = () =>
  api<Paginated<CmsSlot>>("/public/cms-media?limit=50", { ...PUBLIC, tags: ["cms-media"] });
export const getServices = () => api<Paginated<Service>>("/scheduling/services?limit=100", PUBLIC);
export const getAddons = () => api<Paginated<Addon>>("/scheduling/addons?limit=100", PUBLIC);
export const getProducts = () =>
  api<Paginated<Product>>(`/commerce/products?limit=60&location_id=${STUDIO_LOCATION_ID}`, PUBLIC);
export const getCohorts = () => api<Paginated<Cohort>>("/academy/cohorts?limit=50", PUBLIC);
export const getProgram = (programId: string) => api<Program>(`/academy/programs/${programId}`, PUBLIC);
/** Programmes, uncached: whether a class needs an application must be current. */
export const getPrograms = () => api<Paginated<Program>>("/academy/programs?limit=100", { cache: "no-store" });

export const getAvailability = (params: { serviceId: string; date: string; addonIds?: string[] }) => {
  const q = new URLSearchParams({
    location_id: STUDIO_LOCATION_ID,
    service_id: params.serviceId,
    target_date: params.date,
  });
  for (const id of params.addonIds ?? []) q.append("addon_ids", id);
  return api<Availability>(`/scheduling/availability?${q.toString()}`, { cache: "no-store" });
};

// ------------------------------------------------------------------ auth
export const login = (email: string, password: string) =>
  api<AuthResponse>("/auth/login", { method: "POST", body: { email, password } });
export const register = (body: { email: string; password: string; full_name: string; phone_e164: string; date_of_birth?: string }) =>
  api<AuthResponse>("/auth/register", { method: "POST", body });
export const me = () => api<User>("/auth/me", { auth: true, cache: "no-store" });

// ------------------------------------------------------------------ checkout
export type CheckoutRequest = {
  location_id: string;
  currency: "XOF";
  apply_store_credit_wallet?: boolean;
  appointment?: {
    service_id: string;
    staff_id?: string | null;
    service_start_utc: string;
    addons: { addon_id: string; quantity: number }[];
    pay_deposit_only?: boolean;
    precheckout_safety_confirmed?: boolean;
  };
  retail_order?: {
    fulfillment_mode: "STANDARD_STORE_PICKUP" | "APPOINTMENT_PICKUP" | "DELIVERY";
    items: { variant_id: string; quantity: number }[];
    shipping_address?: Record<string, string>;
  };
  academy_enrollment?: { cohort_id: string; kit_tier_id: string; payment_plan_mode: "FULL_UPFRONT" | "SPLIT_DEPOSIT" };
};

export const createCheckout = (body: CheckoutRequest, idempotencyKey: string) =>
  api<CheckoutSession>("/checkout/sessions", { method: "POST", auth: true, body, idempotencyKey });
export const verifyCheckout = (sessionId: string) =>
  api<CheckoutSession>(`/checkout/sessions/${sessionId}/verify`, { auth: true, cache: "no-store" });

// ------------------------------------------------------------------ customer area
export const myAppointments = () =>
  api<Paginated<Appointment>>("/scheduling/appointments?limit=50", { auth: true, cache: "no-store" });
/** Move one of the client's own bookings. The API refuses inside the studio's change cutoff (RESCHEDULE_TOO_LATE). */
export const rescheduleAppointment = (id: string, body: { new_service_start_utc: string; staff_id?: string }) =>
  api<Appointment>(`/scheduling/appointments/${id}/reschedule`, { method: "POST", auth: true, body });
export const getWallet = () => api<Wallet>("/billing/wallet", { auth: true, cache: "no-store" });
export const getAppointment = (id: string) =>
  api<Appointment>(`/scheduling/appointments/${id}`, { auth: true, cache: "no-store" });
export const getService = (id: string) => api<Service>(`/scheduling/services/${id}`, { cache: "no-store" });
export const getWaiverTemplate = (code: string) =>
  api<WaiverTemplate>(`/compliance/waivers/templates/by-code/${encodeURIComponent(code)}`, { auth: true });

/** Uploads a private compliance file (signature or ID) via the API's presigned flow; returns the storage key. */
export async function uploadComplianceFile(
  file: Blob,
  opts: { filename: string; contentType: string; purpose: "WAIVER_SIGNATURE" | "ID_DOCUMENT" },
): Promise<string> {
  const presigned = await api<{ object_key: string; upload_url: string }>("/compliance/waivers/upload-url", {
    method: "POST",
    auth: true,
    body: { filename: opts.filename, content_type: opts.contentType, purpose: opts.purpose },
  });
  const target = /^https?:\/\//.test(presigned.upload_url) ? presigned.upload_url : `${API_ORIGIN}${presigned.upload_url}`;
  const res = await fetch(target, { method: "PUT", body: file, headers: { "Content-Type": opts.contentType } });
  if (!res.ok) {
    throw new ApiError({ status: res.status, code: "UPLOAD_FAILED", detail: "The upload didn't finish. Check your connection and try again." });
  }
  return presigned.object_key;
}

/** PUT a file to a presigned URL from any upload-url endpoint (local storage path or R2/S3 absolute URL). */
export async function putPresigned(uploadUrl: string, file: Blob, contentType: string): Promise<void> {
  const target = /^https?:\/\//.test(uploadUrl) ? uploadUrl : `${API_ORIGIN}${uploadUrl}`;
  const res = await fetch(target, { method: "PUT", body: file, headers: { "Content-Type": contentType } });
  if (!res.ok) {
    throw new ApiError({ status: res.status, code: "UPLOAD_FAILED", detail: "The upload didn't finish. Check your connection and try again." });
  }
}

export const uploadSignature = (png: Blob) =>
  uploadComplianceFile(png, { filename: "signature.png", contentType: "image/png", purpose: "WAIVER_SIGNATURE" });

export async function sha256Hex(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type DocumentType = "CNI_NATIONAL_ID" | "INTERNATIONAL_PASSPORT" | "DRIVERS_LICENSE";

/** Stores the customer's photo ID for staff verification (status starts as pending). */
export async function submitIdDocument(file: File, documentType: DocumentType, dateOfBirth: string) {
  const contentType = file.type || "image/jpeg";
  const key = await uploadComplianceFile(file, { filename: file.name || "id.jpg", contentType, purpose: "ID_DOCUMENT" });
  return api<{ id: string; status: string }>("/compliance/id-verifications", {
    method: "POST",
    auth: true,
    body: {
      subject_role: "CLIENT_ADULT",
      document_type: documentType,
      encrypted_s3_key: key,
      file_sha256: await sha256Hex(file),
      extracted_dob: dateOfBirth,
    },
  });
}

export const submitWaiver = (body: {
  appointment_id: string;
  waiver_template_id: string;
  signer_full_name: string;
  signature_s3_key: string;
  answers: Record<string, boolean>;
  consent_acknowledged: true;
}) => api<{ submission_id: string; review_status: string; gate_status?: string; awaiting_id_review?: boolean }>("/compliance/waivers/submissions", {
  method: "POST",
  auth: true,
  body,
});
