"use client";

import clsx from "clsx";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/components/providers";
import { Button, ErrorNote } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { startGoogleSignIn } from "@/lib/googleAuth";
import { civPhoneToE164 } from "@/lib/guestCheckout";
import { useT } from "@/lib/i18n/client";

const input =
  "petal-sm w-full border border-glass bg-charcoal-2 px-4 py-3 text-pearl placeholder:text-ash/60 transition-colors focus:border-magenta focus:outline-none";

/** Sign in / create account in one place. Côte d'Ivoire numbers are typed locally (07 12 34 56 78). */
/** Customer sign-in / sign-up. `signInOnly` hides account creation (staff accounts are created by the admin). */
export function AuthForm({
  onDone,
  signInOnly = false,
  defaultEmail,
  focusPassword = false,
}: {
  onDone?: () => void;
  signInOnly?: boolean;
  /** Prefills the email (for example after a guest checkout finds an existing account). */
  defaultEmail?: string;
  /** Puts the cursor in the password field, for when the email is already known. */
  focusPassword?: boolean;
}) {
  const { signIn, signUp } = useAuth();
  const { t } = useT();
  const f = t.auth.form;
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const passwordRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusPassword) passwordRef.current?.focus({ preventScroll: false });
  }, [focusPassword]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const g = t.auth.google;

  const google = async () => {
    setGoogleBusy(true);
    setError(null);
    try {
      // Come back to this page (or the login page's ?next=) after Google.
      await startGoogleSignIn(new URLSearchParams(window.location.search).get("next"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.common.somethingWentWrong);
      setGoogleBusy(false);
    }
  };

  const submit = async (form: FormData) => {
    setBusy(true);
    setError(null);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    try {
      if (mode === "signin") {
        await signIn(email, password);
      } else {
        const phone = civPhoneToE164(String(form.get("phone") ?? ""));
        if (!phone) {
          setError(t.checkout.shop.invalid.phone);
          return;
        }
        await signUp({
          email,
          password,
          full_name: String(form.get("name") ?? "").trim(),
          phone_e164: phone,
          date_of_birth: String(form.get("dob") ?? "") || undefined,
        });
      }
      onDone?.();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.code === "INVALID_CREDENTIALS"
            ? signInOnly
              ? f.badCredentialsStaff
              : f.badCredentials
            : e.message
          : t.common.somethingWentWrong,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {signInOnly ? null : (
        <>
          <button
            type="button"
            onClick={google}
            disabled={googleBusy}
            className="petal-sm flex min-h-12 w-full items-center justify-center gap-3 border border-glass-strong bg-pearl px-4 text-small font-medium text-obsidian transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <svg aria-hidden width="18" height="18" viewBox="0 0 48 48">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            {googleBusy ? g.starting : g.continue}
          </button>
          <div className="my-6 flex items-center gap-3 text-micro text-ash" aria-hidden>
            <span className="h-px flex-1 bg-glass" />
            {g.or}
            <span className="h-px flex-1 bg-glass" />
          </div>
        </>
      )}
      {signInOnly ? null : (
        <div
          role="tablist"
          className="mb-6 inline-flex rounded-full border border-glass p-1"
        >
          {(
            [
              ["signin", f.signIn],
              ["signup", f.createAccount],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={clsx(
                "min-h-11 rounded-full px-4 py-2 text-small transition-colors duration-200",
                mode === m
                  ? "bg-magenta text-pearl"
                  : "text-ash hover:text-pearl",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <form action={submit} className="space-y-4">
        {mode === "signup" ? (
          <>
            <label className="block">
              <span className="mb-1.5 block text-small text-ash">
                {f.fullName}
              </span>
              <input
                name="name"
                required
                minLength={2}
                autoComplete="name"
                className={input}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-small text-ash">{f.phone}</span>
              <input
                name="phone"
                required
                inputMode="tel"
                autoComplete="tel"
                placeholder="07 12 34 56 78"
                className={input}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-small text-ash">{f.dob}</span>
              <input name="dob" type="date" required max={new Date().toISOString().slice(0, 10)} autoComplete="bday" className={input} />
              <span className="mt-1 block text-micro text-ash">{f.dobHint}</span>
            </label>
          </>
        ) : null}
        <label className="block">
          <span className="mb-1.5 block text-small text-ash">{f.email}</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={defaultEmail}
            className={input}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-small text-ash">{f.password}</span>
          <input
            ref={passwordRef}
            name="password"
            type="password"
            required
            minLength={mode === "signup" ? 8 : 1}
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
            className={input}
          />
          {mode === "signup" ? (
            <span className="mt-1.5 block text-micro text-ash">
              {f.passwordHint}
            </span>
          ) : null}
        </label>
        {error ? <ErrorNote message={error} /> : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy
            ? f.oneMoment
            : mode === "signin"
              ? f.signIn
              : f.createAccount}
        </Button>
      </form>
    </div>
  );
}
