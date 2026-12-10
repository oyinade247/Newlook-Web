import { api, ApiError, putPresigned } from "@/lib/api";

import type { UploadUrl } from "./types";

/** Accepts "07 00 00 00 00", "2250700000000" or "+225 07…" and returns E.164, or null if it can't. */
export function normalizeCiPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  let e164 = digits;
  if (/^\d{10}$/.test(digits)) e164 = `+225${digits}`; // 10-digit Ivorian number (mobile 0x or landline 2x)
  else if (/^225\d{10}$/.test(digits)) e164 = `+${digits}`;
  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

export const isConflict = (e: unknown) => e instanceof ApiError && e.status === 409;


export const ACCEPTED_IMAGES = "image/jpeg,image/png,image/webp,image/svg+xml,image/x-icon,image/vnd.microsoft.icon";

/** Upload a file to studio media storage and return its public path and storage key. */
export async function uploadStudioMedia(file: File, slotKey?: string): Promise<UploadUrl> {
  const contentType = file.type || "image/jpeg";
  if (!/^(image|video)\//.test(contentType)) {
    throw new ApiError({ status: 0, code: "UNSUPPORTED_FILE", detail: "That file isn't an image. Choose a JPEG, PNG, WebP or SVG." });
  }
  const filename = file.name.replace(/[^\w.-]+/g, "-").slice(-120) || "upload";
  const target = await api<UploadUrl>("/admin/cms-media/upload-url", {
    method: "POST",
    auth: true,
    body: { filename, content_type: contentType, ...(slotKey ? { slot_key: slotKey } : {}) },
  });
  await putPresigned(target.upload_url, file, contentType);
  return target;
}

/** "09:00:00" -> "09:00" */
export const hhmm = (t: string) => t.slice(0, 5);

/** Studio time is UTC+0 (Abidjan), so a datetime-local value maps directly to UTC. */
export const localToUtc = (v: string) => `${v.length === 16 ? `${v}:00` : v}Z`;
