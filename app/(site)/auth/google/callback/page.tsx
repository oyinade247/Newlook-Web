"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { LotusMark } from "@/components/LotusMark";
import { useAuth } from "@/components/providers";
import { Button, ErrorNote } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { finishGoogleSignIn, startGoogleSignIn, takeGoogleSignIn, updateMyProfile } from "@/lib/googleAuth";
import { civPhoneToE164 } from "@/lib/guestCheckout";
import { useT } from "@/lib/i18n/client";
import { isStaff } from "@/lib/permissions";

const input =
  "petal-sm w-full border border-glass bg-charcoal-2 px-4 py-3 text-pearl placeholder:text-ash/60 transition-colors focus:border-magenta focus:outline-none";

type Stage = { kind: "working" } | { kind: "failed"; message?: string } | { kind: "phone"; next: string; name: string };

/** Google sends people back here with ?code=&state=. We check the state, finish sign-in, ask a brand-new
 *  account for its phone number (needed for bookings and pickup), then return to where they started. */
export default function GoogleCallbackPage() {
  const router = useRouter();
  const { acceptSession, refreshUser } = useAuth();
  const { t, err } = useT();
  const g = t.auth.google;
  const [stage, setStage] = useState<Stage>({ kind: "working" });
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; // React strict mode runs effects twice in development; a code works once.
    ran.current = true;
    const q = new URLSearchParams(window.location.search);
    const code = q.get("code");
    const saved = takeGoogleSignIn(q.get("state"));
    if (!code || !saved) {
      setStage({ kind: "failed" });
      return;
    }
    (async () => {
      try {
        const res = await finishGoogleSignIn(code);
        const me = await acceptSession(res.access_token);
        if (!me) throw new Error("profile");
        if (!me.phone_e164) {
          setStage({ kind: "phone", next: saved.next, name: me.full_name.split(" ")[0] ?? "" });
          return;
        }
        router.replace(isStaff(me) && saved.next === "/bookings" ? "/admin" : saved.next);
      } catch (e) {
        setStage({ kind: "failed", message: e instanceof ApiError ? err(e) : undefined });
      }
    })();
  }, [acceptSession, router, err]);

  const savePhone = async (form: FormData) => {
    if (stage.kind !== "phone") return;
    setSaving(true);
    setPhoneError(null);
    const phone = civPhoneToE164(String(form.get("phone") ?? ""));
    if (!phone) {
      setPhoneError(t.checkout.shop.invalid.phone);
      setSaving(false);
      return;
    }
    try {
      await updateMyProfile({ phone_e164: phone });
      await refreshUser();
      router.replace(stage.next);
    } catch (e) {
      setPhoneError(err(e));
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-5 pt-14 md:pt-20">
      <LotusMark size={64} />
      {stage.kind === "working" ? (
        <p role="status" className="mt-8 text-ash">
          {g.finishing}
        </p>
      ) : stage.kind === "failed" ? (
        <div className="mt-6">
          <h1 className="text-display-s">{g.failedTitle}</h1>
          <p className="mt-2 text-ash">{stage.message ?? g.failedBody}</p>
          <Button className="mt-6" onClick={() => void startGoogleSignIn("/bookings")}>
            {g.tryAgain}
          </Button>
        </div>
      ) : (
        <div className="mt-6">
          <h1 className="text-display-s">{stage.name ? g.welcome({ name: stage.name }) : g.phoneTitle}</h1>
          <p className="mt-2 text-ash">{g.phoneBody}</p>
          <form action={savePhone} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-small text-ash">{g.phoneLabel}</span>
              <input name="phone" required inputMode="tel" autoComplete="tel" placeholder="07 12 34 56 78" className={input} />
            </label>
            {phoneError ? <ErrorNote message={phoneError} /> : null}
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? t.auth.form.oneMoment : g.savePhone}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
