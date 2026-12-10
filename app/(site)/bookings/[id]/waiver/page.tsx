"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { use, useCallback, useEffect, useRef, useState } from "react";

import { IdUpload } from "@/components/IdUpload";
import { LotusMark } from "@/components/LotusMark";
import { useAuth } from "@/components/providers";
import { Button, ButtonLink, ErrorNote } from "@/components/ui";
import { ApiError, api, getAppointment, getService, getWaiverTemplate, submitWaiver, uploadSignature } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { stepVariants } from "@/lib/motion";
import type { Appointment, Service, WaiverTemplate } from "@/lib/types";

type Step = 0 | 1 | 2 | 3;

export default function WaiverPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading, refreshUser } = useAuth();
  // Treatments with a minimum age need the client's date of birth once (saved to the account).
  const [dob, setDob] = useState("");
  const needsDob = Boolean(user && !user.date_of_birth);
  const { t, fmt } = useT();
  const w = t.account.waiver;
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [template, setTemplate] = useState<WaiverTemplate | null>(null);
  const [answers, setAnswers] = useState<Record<string, boolean | undefined>>({});
  const [step, setStep] = useState<Step>(0);
  const [dir, setDir] = useState(1);
  const [signerName, setSignerName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [needsId, setNeedsId] = useState(false);
  useEffect(() => {
    if (needsId) document.getElementById("id-needed")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [needsId]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // The sign step mounts only after the previous step finishes animating out, so listeners must attach
  // when the canvas element itself mounts (callback ref), not when `step` changes.
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const attachCanvas = useCallback((el: HTMLCanvasElement | null) => {
    canvasRef.current = el;
    setCanvasEl(el);
  }, []);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const appt = await getAppointment(id);
        const svc = await getService(appt.service_id);
        setAppointment(appt);
        setService(svc);
        if (svc.required_waiver_code) setTemplate(await getWaiverTemplate(svc.required_waiver_code));
      } catch (e) {
        setError(e instanceof ApiError ? e.message : w.loadError);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload on id/user only, not on language change
  }, [id, user]);

  useEffect(() => {
    if (user?.full_name) setSignerName(user.full_name);
  }, [user]);

  const questions = template?.questions_schema_json?.questions ?? [];
  const allAnswered = questions.every((q) => typeof answers[q.key] === "boolean");
  const go = (to: Step) => {
    setDir(to > step ? 1 : -1);
    setStep(to);
  };

  // ---------------------------------------------------------------- signature pad (pointer events)
  useEffect(() => {
    const canvas = canvasEl;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#F7F5F7";
    let drawing = false;
    const point = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as const;
    };
    const down = (e: PointerEvent) => {
      drawing = true;
      canvas.setPointerCapture(e.pointerId);
      const [x, y] = point(e);
      ctx.beginPath();
      ctx.moveTo(x, y);
    };
    const move = (e: PointerEvent) => {
      if (!drawing) return;
      const [x, y] = point(e);
      ctx.lineTo(x, y);
      ctx.stroke();
      setHasInk(true);
    };
    const up = () => {
      drawing = false;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [canvasEl]);

  const clearSignature = () => {
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setHasInk(false);
  };

  const submit = async () => {
    if (!appointment || !template || !canvasRef.current) return;
    if (needsDob && !dob) {
      setError(w.dobMissing);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (needsDob) {
        await api("/auth/me", { method: "PATCH", auth: true, body: { date_of_birth: dob } });
        await refreshUser();
      }
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvasRef.current!.toBlob((b) => (b ? resolve(b) : reject(new Error("empty"))), "image/png"),
      );
      const key = await uploadSignature(blob);
      const res = await submitWaiver({
        appointment_id: appointment.id,
        waiver_template_id: template.id,
        signer_full_name: signerName.trim(),
        signature_s3_key: key,
        answers: Object.fromEntries(questions.map((q) => [q.key, Boolean(answers[q.key])])),
        consent_acknowledged: true,
      });
      // Signed while the uploaded ID waits for the studio: it clears on its own once they check the ID.
      setOutcome(res.awaiting_id_review && res.review_status !== "CONTRAINDICATED_REJECTED" ? "AWAITING_ID" : res.review_status);
      setNeedsId(false);
      go(3);
    } catch (e) {
      if (e instanceof ApiError && e.code === "ID_VERIFICATION_REQUIRED") {
        setNeedsId(true); // shown as the ID panel below, not as a red error
      } else {
        setError(e instanceof ApiError ? e.message : w.sendError);
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="mx-auto max-w-2xl px-5 pt-16 text-ash">{t.common.loading}</p>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-5 pt-16">
        <h1 className="text-display-s">{w.signInTitle}</h1>
        <ButtonLink href={`/login?next=${encodeURIComponent(`/bookings/${id}/waiver`)}`} className="mt-6">
          {w.signIn}
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-12 md:pt-16">
      <h1 className="text-display-m">{w.title}</h1>
      {appointment && service ? (
        <p className="mt-2 text-ash">
          {service.name}, {fmt.longDate(appointment.service_start_utc)}
        </p>
      ) : null}

      {step < 3 ? (
        <ol className="mt-8 flex gap-2" aria-label={w.progress}>
          {w.steps.map((name, i) => (
            <li key={name} className="flex-1" aria-current={i === step ? "step" : undefined}>
              <span
                className={clsx(
                  "block h-1 rounded-full transition-colors duration-500",
                  i < step ? "bg-rose" : i === step ? "bg-magenta shadow-[0_0_10px_rgb(255_30_138/0.8)]" : "bg-charcoal-2",
                )}
              />
              <span className={clsx("mt-2 block text-micro", i <= step ? "text-pearl" : "text-ash")}>{name}</span>
            </li>
          ))}
        </ol>
      ) : null}

      {error ? (
        <div className="mt-6">
          <ErrorNote message={error} />
        </div>
      ) : null}
      {!template && !error ? <p className="mt-10 text-ash">{w.loadingForm}</p> : null}

      {template ? (
        <div className="relative mt-8 overflow-hidden">
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.section key={step} custom={dir} variants={stepVariants} initial="enter" animate="center" exit="leave">
              {step === 0 ? (
                <div className="petal border border-glass bg-charcoal p-6 md:p-8">
                  <h2 className="text-2xl">{template.title}</h2>
                  <div className="mt-4 max-h-[50dvh] space-y-3 overflow-y-auto pr-2 font-display text-[1.05rem] leading-[1.75] text-pearl/90">
                    {(template.body_markdown ?? "").split(/\n{2,}/).map((para, i) => (
                      <p key={i}>{para.replace(/^#+\s*/, "")}</p>
                    ))}
                  </div>
                  <div className="mt-6 flex justify-end">
                    <Button onClick={() => go(1)}>{w.readDone}</Button>
                  </div>
                </div>
              ) : null}

              {step === 1 ? (
                <div className="petal border border-glass bg-charcoal p-6 md:p-8">
                  <h2 className="text-2xl">{w.healthTitle}</h2>
                  <p className="mt-2 text-small text-ash">{w.healthIntro}</p>
                  <ul className="mt-6 space-y-5">
                    {questions.map((q) => (
                      <li key={q.key}>
                        <p className="text-small leading-relaxed">{q.label}</p>
                        <div className="mt-2 flex gap-2" role="radiogroup" aria-label={q.label}>
                          {[
                            [true, t.common.yes],
                            [false, t.common.no],
                          ].map(([value, label]) => (
                            <button
                              key={label as string}
                              type="button"
                              role="radio"
                              aria-checked={answers[q.key] === value}
                              onClick={() => setAnswers((a) => ({ ...a, [q.key]: value as boolean }))}
                              className={clsx(
                                "rounded-full border px-5 py-2 text-small transition-colors duration-200",
                                answers[q.key] === value ? "border-magenta bg-magenta/15 text-pearl" : "border-glass text-ash hover:text-pearl",
                              )}
                            >
                              {label as string}
                            </button>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-8 flex justify-between">
                    <Button variant="quiet" onClick={() => go(0)}>
                      {t.common.back}
                    </Button>
                    <Button disabled={!allAnswered} onClick={() => go(2)}>
                      {w.continueToSign}
                    </Button>
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="petal border border-glass bg-charcoal p-6 md:p-8">
                  <h2 className="text-2xl">{w.signTitle}</h2>
                  <label className="mt-5 block">
                    <span className="mb-1.5 block text-small text-ash">{w.fullName}</span>
                    <input
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      className="petal-sm w-full border border-glass bg-charcoal-2 px-4 py-3 focus:border-magenta focus:outline-none"
                    />
                  </label>
                  {needsDob ? (
                    <label className="mt-5 block">
                      <span className="mb-1.5 block text-small text-ash">{w.dob}</span>
                      <input
                        type="date"
                        value={dob}
                        max={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setDob(e.target.value)}
                        className="petal-sm min-h-12 w-full border border-glass bg-charcoal-2 px-4 py-3 focus:border-magenta focus:outline-none"
                      />
                      <span className="mt-1 block text-micro text-ash">{w.dobHint}</span>
                    </label>
                  ) : null}
                  <div className="mt-5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-small text-ash">{w.signHint}</span>
                      <button type="button" onClick={clearSignature} className="text-micro text-ash hover:text-pearl">
                        {w.clear}
                      </button>
                    </div>
                    <canvas
                      ref={attachCanvas}
                      aria-label={w.signaturePad}
                      className="petal-sm h-40 w-full touch-none border border-dashed border-glass-strong bg-charcoal-2"
                    />
                  </div>
                  <label className="mt-5 flex gap-3 text-small leading-relaxed">
                    <input type="checkbox" className="mt-1 accent-magenta" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                    {w.agree}
                  </label>
                  {needsId ? (
                    <div id="id-needed" className="petal-sm mt-6 border border-magenta/50 bg-magenta/10 p-4" role="alert">
                      <p className="font-medium">{w.idNeededTitle}</p>
                      <p className="mt-1 text-small text-ash">{w.idNeededBody}</p>
                      <div className="mt-4">
                        {/* Once the ID is uploaded, send the signed form straight away (it clears when the studio checks the ID). */}
                      <IdUpload onUploaded={() => void submit()} />
                      </div>
                    </div>
                  ) : null}
                  <div className="mt-8 flex justify-between">
                    <Button variant="quiet" onClick={() => go(1)}>
                      {t.common.back}
                    </Button>
                    <Button disabled={!agreed || !hasInk || signerName.trim().length < 2 || busy} onClick={submit}>
                      {busy ? w.sending : w.signAndSend}
                    </Button>
                  </div>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="py-10 text-center">
                  <div className="mx-auto grid w-fit place-items-center">
                    <LotusMark size={110} bloom />
                  </div>
                  {outcome === "CONTRAINDICATED_REJECTED" ? (
                    <>
                      <h2 className="mt-6 text-display-s">{w.rejectedTitle}</h2>
                      <p className="mx-auto mt-3 max-w-[46ch] text-ash">
                        {w.rejectedText}
                      </p>
                    </>
                  ) : outcome === "AWAITING_ID" ? (
                    <>
                      <h2 className="mt-6 text-display-s">{w.awaitingIdTitle}</h2>
                      <p className="mx-auto mt-3 max-w-[46ch] text-ash">{w.awaitingIdText}</p>
                    </>
                  ) : (
                    <>
                      <h2 className="mt-6 text-display-s">{w.signedTitle}</h2>
                      <p className="mx-auto mt-3 max-w-[46ch] text-ash">
                        {w.signedText}
                      </p>
                    </>
                  )}
                  <ButtonLink href="/bookings" className="mt-8">
                    {w.backToBookings}
                  </ButtonLink>
                </div>
              ) : null}
            </motion.section>
          </AnimatePresence>
        </div>
      ) : null}
    </div>
  );
}
