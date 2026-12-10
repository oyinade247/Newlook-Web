"use client";

import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";

import { Badge, Btn, Field, InlineError, Input, Panel, Skeleton, Toggle, errorMessage, useResource, useToast } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

import { normalizeCiPhone } from "./shared";
import type { StudioFeatures } from "./types";

type Mode = StudioFeatures["whatsapp_mode"];
type Editable = Partial<Pick<StudioFeatures, "ai_assistant_enabled" | "whatsapp_mode" | "whatsapp_admin_numbers" | "notify_bookings" | "notify_orders">>;

const MAX_NUMBERS = 5;

/** Titles and descriptions live in a.settings.alerts.modes[mode]. */
const MODES: Mode[] = ["OFF", "MANUAL", "AUTO"];

/** "+2250700000000" -> "+225 07 00 00 00 00"; other countries are left as they are. */
export function prettyPhone(e164: string): string {
  const m = /^\+225(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  return m ? `+225 ${m.slice(1).join(" ")}` : e164;
}

/** Studio settings tab: WhatsApp alerts for new sales, and the AI assistant switch. Saves each change at once. */
export function AlertsPanel() {
  const toast = useToast();
  const { a, t } = useAdminT();
  const m = a.settings.alerts;
  const features = useResource(() => api<StudioFeatures>("/admin/studio-features", { auth: true, cache: "no-store" }));
  const [saving, setSaving] = useState<keyof Editable | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [number, setNumber] = useState("");
  const [numberError, setNumberError] = useState<string | null>(null);

  const f = features.data;

  const save = async (changes: Editable, success: string) => {
    if (!f) return false;
    const key = Object.keys(changes)[0] as keyof Editable;
    const before = f;
    features.setData({ ...f, ...changes });
    setSaving(key);
    try {
      features.setData(await api<StudioFeatures>("/admin/studio-features", { method: "PATCH", auth: true, body: changes }));
      toast(success);
      return true;
    } catch (e) {
      features.setData(before);
      if (key === "ai_assistant_enabled") setAiError(errorMessage(e));
      else toast(errorMessage(e), "error");
      return false;
    } finally {
      setSaving(null);
    }
  };

  if (features.loading && !f) {
    return (
      <Panel>
        <Skeleton rows={4} />
      </Panel>
    );
  }
  if (features.error || !f) {
    return <InlineError error={m.loadError({ detail: features.error ?? "" })} onRetry={features.reload} />;
  }

  const addNumber = async () => {
    const e164 = normalizeCiPhone(number);
    if (!e164) return setNumberError(m.badNumber);
    if (f.whatsapp_admin_numbers.includes(e164)) return setNumberError(m.duplicate);
    if (f.whatsapp_admin_numbers.length >= MAX_NUMBERS) return setNumberError(m.tooMany({ n: MAX_NUMBERS }));
    setNumberError(null);
    if (await save({ whatsapp_admin_numbers: [...f.whatsapp_admin_numbers, e164] }, m.added({ phone: prettyPhone(e164) }))) setNumber("");
  };

  const removeNumber = (n: string) => save({ whatsapp_admin_numbers: f.whatsapp_admin_numbers.filter((x) => x !== n) }, m.removed({ phone: prettyPhone(n) }));

  return (
    <div className="space-y-6">
      <Panel title={m.whatsappTitle} description={m.whatsappDescription}>
        <fieldset>
          <legend className="mb-2 block text-small text-ash">{m.howTheyReach}</legend>
          <div className="grid gap-2 md:grid-cols-3" role="radiogroup">
            {MODES.map((mode) => {
              const on = f.whatsapp_mode === mode;
              const copy = m.modes[mode];
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={saving === "whatsapp_mode"}
                  onClick={() => !on && void save({ whatsapp_mode: mode }, copy.toast)}
                  className={clsx(
                    "petal-sm min-h-11 border px-4 py-3.5 text-left transition-colors disabled:opacity-60",
                    on ? "border-magenta bg-magenta/12 text-pearl" : "border-glass bg-charcoal-2 text-ash hover:text-pearl",
                  )}
                >
                  <span className="flex items-center gap-2 text-small">
                    <span aria-hidden className={clsx("grid size-4 shrink-0 place-items-center rounded-full border", on ? "border-magenta" : "border-glass-strong")}>
                      {on ? <span className="size-2 rounded-full bg-magenta" /> : null}
                    </span>
                    {copy.title}
                  </span>
                  <span className="mt-1.5 block text-micro leading-relaxed text-ash">{copy.body}</span>
                </button>
              );
            })}
          </div>
          {f.whatsapp_mode === "AUTO" && !f.whatsapp_cloud_configured ? (
            <p className="petal-sm mt-3 border border-rose/30 bg-rose/[0.06] px-4 py-3 text-small text-pearl">
              {m.notConnected}
            </p>
          ) : f.whatsapp_mode === "AUTO" ? (
            <p className="mt-3 text-micro text-ash">
              <Badge tone="positive">{m.connected}</Badge>
            </p>
          ) : null}
        </fieldset>

        {f.whatsapp_mode !== "OFF" ? (
          <div className="mt-6 divide-y divide-glass border-y border-glass">
            <div className="py-2">
              <Toggle
                checked={f.notify_bookings}
                disabled={saving === "notify_bookings"}
                onChange={(v) => void save({ notify_bookings: v }, v ? m.bookingsOn : m.bookingsOff)}
                label={m.bookings}
                hint={m.bookingsHint}
              />
            </div>
            <div className="py-2">
              <Toggle
                checked={f.notify_orders}
                disabled={saving === "notify_orders"}
                onChange={(v) => void save({ notify_orders: v }, v ? m.ordersOn : m.ordersOff)}
                label={m.orders}
                hint={m.ordersHint}
              />
            </div>
          </div>
        ) : null}
      </Panel>

      <Panel
        title={m.numbersTitle}
        description={f.whatsapp_mode === "AUTO" ? m.numbersAuto : m.numbersManual}
      >
        {f.whatsapp_admin_numbers.length ? (
          <ul className="mb-5 divide-y divide-glass border-y border-glass">
            {f.whatsapp_admin_numbers.map((n, i) => (
              <li key={n} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0">
                  <span className="block text-small tabular-nums">{prettyPhone(n)}</span>
                  {i === 0 ? <span className="block text-micro text-ash">{m.firstNumber}</span> : null}
                </span>
                <Btn variant="quiet" className="h-11 shrink-0" disabled={saving === "whatsapp_admin_numbers"} onClick={() => void removeNumber(n)} aria-label={m.removeNumber({ phone: prettyPhone(n) })}>
                  {m.remove}
                </Btn>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-5 text-small text-ash">{m.noNumbers}</p>
        )}
        {f.whatsapp_admin_numbers.length < MAX_NUMBERS ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <Field label={m.addLabel} hint={m.addHint} error={numberError} className="flex-1">
              <Input
                type="tel"
                inputMode="tel"
                value={number}
                placeholder="+225 07 00 00 00 00"
                className="h-11"
                onChange={(e) => {
                  setNumber(e.target.value);
                  setNumberError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addNumber();
                  }
                }}
              />
            </Field>
            <Btn className="h-11 sm:mt-[1.875rem]" onClick={() => void addNumber()} disabled={!number.trim() || saving === "whatsapp_admin_numbers"}>
              {saving === "whatsapp_admin_numbers" ? t.common.saving : m.addBtn}
            </Btn>
          </div>
        ) : (
          <p className="text-micro text-ash">{m.maxReached}</p>
        )}
      </Panel>

      <Panel title={m.aiTitle} description={m.aiDescription}>
        <div className="border-y border-glass py-2">
          <Toggle
            checked={f.ai_assistant_enabled}
            disabled={!f.ai_assistant_configured || saving === "ai_assistant_enabled"}
            onChange={(v) => {
              setAiError(null);
              void save({ ai_assistant_enabled: v }, v ? m.aiOn : m.aiOff);
            }}
            label={m.aiLabel}
            hint={f.ai_assistant_configured ? m.aiHint : m.aiUnavailable}
          />
        </div>
        {aiError ? (
          <div className="mt-3">
            <InlineError error={aiError} />
          </div>
        ) : null}
        {f.ai_assistant_enabled && f.ai_assistant_configured ? (
          <Link href="/admin/assistant" className="mt-4 inline-flex min-h-11 items-center text-small text-magenta hover:text-rose">
            {m.aiOpen}
          </Link>
        ) : null}
      </Panel>
    </div>
  );
}
