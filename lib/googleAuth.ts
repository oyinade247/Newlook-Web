import { api } from "@/lib/api";

const KEY = "nl_google_signin";

/** Only same-site paths, so a crafted link can't send someone to another website after sign-in. */
export const safePath = (p: string | null | undefined) => (p && p.startsWith("/") && !p.startsWith("//") ? p : null);

export const googleCallbackUrl = () => `${window.location.origin}/auth/google/callback`;

/** Starts Google sign-in: remembers where to come back to (and a one-time state value against forged
 *  callbacks), then sends the browser to Google's account chooser (a local stand-in during development). */
export async function startGoogleSignIn(next?: string | null): Promise<void> {
  const state = crypto.randomUUID();
  const back = safePath(next) ?? `${window.location.pathname}${window.location.search}`;
  sessionStorage.setItem(KEY, JSON.stringify({ state, next: back }));
  const q = new URLSearchParams({ redirect_uri: googleCallbackUrl(), state });
  const res = await api<{ authorization_url: string }>(`/auth/google/authorize?${q}`);
  window.location.assign(res.authorization_url);
}

/** Reads (and forgets) what startGoogleSignIn stored; null if the state doesn't match. */
export function takeGoogleSignIn(state: string | null): { next: string } | null {
  const raw = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (!raw || !state) return null;
  try {
    const saved = JSON.parse(raw) as { state: string; next: string };
    return saved.state === state ? { next: safePath(saved.next) ?? "/bookings" } : null;
  } catch {
    return null;
  }
}

export type GoogleAuthResult = { access_token: string; is_new_user: boolean; user: { phone_e164?: string | null } };

export const finishGoogleSignIn = (code: string) =>
  api<GoogleAuthResult>("/auth/google/callback", { method: "POST", body: { code, redirect_uri: googleCallbackUrl() } });

export const updateMyProfile = (body: { full_name?: string; phone_e164?: string }) =>
  api("/auth/me", { method: "PATCH", auth: true, body });
