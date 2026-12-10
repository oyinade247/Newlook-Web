import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

/** Tags the backend sends (branding_service.py) and the public fetches use (lib/api.ts). */
const KNOWN_TAGS = new Set(["site-branding", "cms-media", "business-lines"]);

/**
 * Called by the backend (FRONTEND_REVALIDATE_URL) with `?tag=<tag>` and the `X-Revalidate-Secret` header
 * whenever an admin changes branding or CMS images, so public pages refresh immediately instead of
 * waiting out the 60 s cache window.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get("x-revalidate-secret") !== secret) {
    return NextResponse.json({ revalidated: false, detail: "Invalid revalidation secret." }, { status: 401 });
  }
  const tag = new URL(request.url).searchParams.get("tag");
  if (!tag || !KNOWN_TAGS.has(tag)) {
    return NextResponse.json({ revalidated: false, detail: `Unknown tag '${tag ?? ""}'.` }, { status: 400 });
  }
  revalidateTag(tag);
  return NextResponse.json({ revalidated: true, tag });
}
