"use client";

import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";

import { Btn, Field, InlineError, Input, MoneyInput, Panel, Select, Skeleton, Toggle, errorMessage, useResource, useToast } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { STUDIO_LOCATION_ID, fcfa } from "@/lib/format";
import type { AdminMessages } from "@/lib/i18n/admin";
import { useAdminT } from "@/lib/i18n/admin/client";

import type { NoShowFeeMode, RefundMode, StudioSettings } from "./types";

type Editable = Omit<StudioSettings, "location_id" | "updated_at_utc">;
const KEYS: (keyof Editable)[] = [
  "slot_grid_step_mins",
  "min_advance_booking_mins",
  "checkout_hold_ttl_seconds",
  "default_min_deposit_minor",
  "default_deposit_percentage",
  "noshow_charge_enabled",
  "noshow_fee_mode",
  "noshow_fee_percentage",
  "noshow_fixed_fee_minor",
  "block_booking_with_unpaid_noshow",
  "medical_credit_cutoff_hours",
  "noshow_retail_pickup_retention_days",
  "infill_override_extra_mins",
  "cancellation_refund_mode",
  "cancellation_refund_cutoff_hours",
  "cancellation_refund_percent",
  "reschedule_cutoff_hours",
];

/** Which keys each settings tab owns, so saving one tab never sends the other's unsaved edits. */
type Section = "booking" | "money" | "changes";
const SECTION_KEYS: Record<Section, (keyof Editable)[]> = {
  booking: ["slot_grid_step_mins", "min_advance_booking_mins", "checkout_hold_ttl_seconds", "infill_override_extra_mins"],
  money: [
    "default_min_deposit_minor",
    "default_deposit_percentage",
    "noshow_charge_enabled",
    "noshow_fee_mode",
    "noshow_fee_percentage",
    "noshow_fixed_fee_minor",
    "block_booking_with_unpaid_noshow",
    "medical_credit_cutoff_hours",
    "noshow_retail_pickup_retention_days",
  ],
  changes: ["cancellation_refund_mode", "cancellation_refund_cutoff_hours", "cancellation_refund_percent", "reschedule_cutoff_hours"],
};

const pick = (s: StudioSettings): Editable => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as Editable;

/** Whole-number input that keeps an empty string while typing. */
function NumberInput({ value, onChange, min, max, suffix, wideSuffix }: { value: number; onChange: (n: number) => void; min?: number; max?: number; suffix: string; wideSuffix?: boolean }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    // Sync from outside (load, discard) without clobbering an empty field while typing.
    if (Number.isFinite(value)) setText((t) => (t !== "" && Math.round(Number(t)) === value ? t : String(value)));
  }, [value]);
  return (
    <div className="relative">
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n)) onChange(Math.round(n));
          else onChange(Number.NaN);
        }}
        className={wideSuffix ? "pr-40" : "pr-20"}
      />
      <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-micro text-ash">{suffix}</span>
    </div>
  );
}

function Group({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="border-t border-glass pt-5 first:border-t-0 first:pt-0">
      <h3 className="font-display text-lg">{title}</h3>
      <p className="mb-4 text-micro text-ash">{description}</p>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </div>
  );
}

const inRange = (n: number, min: number, max = Infinity) => Number.isInteger(n) && n >= min && n <= max;

/** The example the live preview uses: a 20 000 FCFA treatment. */
const EXAMPLE_MINOR = 2_000_000;

type RulesCopy = AdminMessages["settings"]["rules"];

export function BookingRules({ section = "booking" }: { section?: Section }) {
  const settings = useResource(() => api<StudioSettings>(`/admin/studio-settings/${STUDIO_LOCATION_ID}`, { auth: true, cache: "no-store" }));
  const toast = useToast();
  const { a, t } = useAdminT();
  const m = a.settings.rules;
  const [form, setForm] = useState<Editable | null>(null);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (settings.data) setForm(pick(settings.data));
  }, [settings.data]);

  if (settings.loading && !settings.data) return <Panel><Skeleton rows={6} /></Panel>;
  if (settings.error || !settings.data || !form) {
    return (
      <Panel>
        <InlineError error={settings.error ?? m.loadError} onRetry={settings.reload} />
      </Panel>
    );
  }

  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const current = pick(settings.data);
  const owned = SECTION_KEYS[section];
  const changed = owned.filter((k) => form[k] !== current[k]);

  const errors: Partial<Record<keyof Editable, string>> = {
    min_advance_booking_mins: inRange(form.min_advance_booking_mins, 0) ? undefined : m.errMinutes,
    checkout_hold_ttl_seconds: inRange(form.checkout_hold_ttl_seconds, 180, 1200) ? undefined : m.errHold,
    default_deposit_percentage: inRange(form.default_deposit_percentage, 0, 100) ? undefined : m.errPercent,
    noshow_fee_percentage: inRange(form.noshow_fee_percentage, 0, 100) ? undefined : m.errPercent,
    medical_credit_cutoff_hours: inRange(form.medical_credit_cutoff_hours, 0) ? undefined : m.errHours,
    noshow_retail_pickup_retention_days: inRange(form.noshow_retail_pickup_retention_days, 1, 90) ? undefined : m.errDays,
    infill_override_extra_mins: inRange(form.infill_override_extra_mins, 0, 90) ? undefined : m.errInfill,
    cancellation_refund_cutoff_hours: inRange(form.cancellation_refund_cutoff_hours, 0, 720) ? undefined : m.errCutoff,
    cancellation_refund_percent: inRange(form.cancellation_refund_percent, 0, 100) ? undefined : m.errPercent,
    reschedule_cutoff_hours: inRange(form.reschedule_cutoff_hours, 0, 720) ? undefined : m.errCutoff,
  };
  const valid = owned.every((k) => !errors[k]);

  const save = async () => {
    if (!valid || !changed.length) return;
    setSaving(true);
    setApiError(null);
    const body = Object.fromEntries(changed.map((k) => [k, form[k]]));
    try {
      const saved = await api<StudioSettings>(`/admin/studio-settings/${STUDIO_LOCATION_ID}`, { method: "PATCH", auth: true, body });
      settings.setData(saved);
      toast(section === "booking" ? m.savedBooking : section === "money" ? m.savedMoney : m.savedChanges);
    } catch (e) {
      setApiError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };
  const discard = () => {
    setApiError(null);
    setForm((f) => (f ? { ...f, ...Object.fromEntries(owned.map((k) => [k, current[k]])) } : f));
  };

  const holdMins = form.checkout_hold_ttl_seconds / 60;

  return (
    <Panel>
      <div className="space-y-6">
        {section === "booking" ? (
          <>
            <Group title={m.timesTitle} description={m.timesDescription}>
              <Field label={m.step} hint={m.stepHint}>
                <Select value={form.slot_grid_step_mins} onChange={(e) => set("slot_grid_step_mins", Number(e.target.value))}>
                  {[5, 10, 15, 30, 60].map((n) => (
                    <option key={n} value={n}>
                      {m.stepOption({ m: n })}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={m.notice} hint={m.noticeHint} error={errors.min_advance_booking_mins}>
                <NumberInput value={form.min_advance_booking_mins} min={0} onChange={(n) => set("min_advance_booking_mins", n)} suffix={m.minutes} />
              </Field>
              <Field label={m.hold} hint={m.holdHint} error={errors.checkout_hold_ttl_seconds}>
                <NumberInput value={Number.isFinite(holdMins) ? Math.round(holdMins * 100) / 100 : holdMins} min={3} max={20} onChange={(n) => set("checkout_hold_ttl_seconds", Number.isFinite(n) ? n * 60 : n)} suffix={m.minutes} />
              </Field>
              <Field label={m.infill} hint={m.infillHint} error={errors.infill_override_extra_mins}>
                <NumberInput value={form.infill_override_extra_mins} min={0} max={90} onChange={(n) => set("infill_override_extra_mins", n)} suffix={m.minutes} />
              </Field>
            </Group>

            <Preview>
              {m.bookingPreview({
                step: form.slot_grid_step_mins,
                notice: Number.isFinite(form.min_advance_booking_mins) ? m.noticeLabel({ m: form.min_advance_booking_mins }) : "…",
                hold: Number.isFinite(holdMins) ? m.holdLabel({ m: Math.round(holdMins * 10) / 10 }) : "…",
              })}
            </Preview>
          </>
        ) : section === "changes" ? (
          <>
            <Group title={m.refundTitle} description={m.refundDescription}>
              <fieldset className="md:col-span-2">
                <legend className="mb-1.5 block text-small text-ash">{m.refundMode}</legend>
                <div role="radiogroup" aria-label={m.refundMode} className="grid gap-2 md:grid-cols-3">
                  {REFUND_MODES.map((mode) => {
                    const on = form.cancellation_refund_mode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        data-refund-mode={mode}
                        onClick={() => set("cancellation_refund_mode", mode)}
                        className={clsx(
                          "petal-sm flex min-h-11 flex-col items-start gap-0.5 border px-4 py-3 text-left transition-colors duration-200",
                          on ? "border-magenta bg-magenta/12 text-pearl" : "border-glass bg-charcoal-2 text-pearl/90 hover:border-glass-strong",
                        )}
                      >
                        <span className="flex items-center gap-2 text-small font-medium">
                          <span aria-hidden className={clsx("grid size-4 shrink-0 place-items-center rounded-full border", on ? "border-magenta" : "border-glass-strong")}>
                            {on ? <span className="size-2 rounded-full bg-magenta" /> : null}
                          </span>
                          {m.refundModes[mode]}
                        </span>
                        <span className="text-micro text-ash">{m.refundModeHints[mode]}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {form.cancellation_refund_mode !== "NONE" ? (
                <>
                  <Field label={m.refundCutoff} hint={m.refundCutoffHint} error={errors.cancellation_refund_cutoff_hours}>
                    <NumberInput value={form.cancellation_refund_cutoff_hours} min={0} max={720} onChange={(n) => set("cancellation_refund_cutoff_hours", n)} suffix={m.beforeStart} />
                  </Field>
                  <Field label={m.refundPercent} hint={m.refundPercentHint} error={errors.cancellation_refund_percent}>
                    <NumberInput value={form.cancellation_refund_percent} min={0} max={100} onChange={(n) => set("cancellation_refund_percent", n)} suffix={m.ofPaid} wideSuffix />
                  </Field>
                </>
              ) : null}
              <div className="md:col-span-2">
                <Preview>{refundPreview(form, m)}</Preview>
              </div>
              <p className="text-micro text-ash md:col-span-2">{m.studioRule}</p>
            </Group>

            <Group title={m.changesTitle} description={m.changesDescription}>
              <Field label={m.rescheduleCutoff} hint={m.rescheduleCutoffHint} error={errors.reschedule_cutoff_hours}>
                <NumberInput value={form.reschedule_cutoff_hours} min={0} max={720} onChange={(n) => set("reschedule_cutoff_hours", n)} suffix={m.beforeStart} />
              </Field>
              <div className="md:col-span-2">
                <Preview>{Number.isFinite(form.reschedule_cutoff_hours) ? m.reschedulePreview({ hours: form.reschedule_cutoff_hours }) : "…"}</Preview>
              </div>
            </Group>
          </>
        ) : (
          <>
            <Group title={m.depositsTitle} description={m.depositsDescription}>
              <Field label={m.defaultDeposit} hint={m.defaultDepositHint} error={errors.default_deposit_percentage}>
                <NumberInput value={form.default_deposit_percentage} min={0} max={100} onChange={(n) => set("default_deposit_percentage", n)} suffix="%" />
              </Field>
              <Field label={m.minDeposit} hint={m.minDepositHint}>
                <MoneyInput valueMinor={form.default_min_deposit_minor} onChange={(v) => set("default_min_deposit_minor", Math.max(0, v))} />
              </Field>
              <div className="md:col-span-2">
                <Preview>{depositPreview(form, m)}</Preview>
              </div>
            </Group>

            <Group title={m.noShowTitle} description={m.noShowDescription}>
              <div className="md:col-span-2">
                <Toggle checked={form.noshow_charge_enabled} onChange={(v) => set("noshow_charge_enabled", v)} label={m.charge} hint={m.chargeHint} />
              </div>
              {form.noshow_charge_enabled ? (
                <>
                  <Field label={m.howMuch} hint={m.howMuchHint}>
                    <Select value={form.noshow_fee_mode} onChange={(e) => set("noshow_fee_mode", e.target.value as NoShowFeeMode)}>
                      {(Object.keys(m.feeModes) as NoShowFeeMode[]).map((mode) => (
                        <option key={mode} value={mode}>
                          {m.feeModes[mode]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {form.noshow_fee_mode === "PERCENTAGE_OF_SERVICE" ? (
                    <Field label={m.share} error={errors.noshow_fee_percentage}>
                      <NumberInput value={form.noshow_fee_percentage} min={0} max={100} onChange={(n) => set("noshow_fee_percentage", n)} suffix="%" />
                    </Field>
                  ) : form.noshow_fee_mode === "FIXED_FEE_MINOR" ? (
                    <Field label={m.fixedFee}>
                      <MoneyInput valueMinor={form.noshow_fixed_fee_minor} onChange={(v) => set("noshow_fixed_fee_minor", Math.max(0, v))} />
                    </Field>
                  ) : (
                    <div />
                  )}
                </>
              ) : null}
              <div className="md:col-span-2">
                <Toggle checked={form.block_booking_with_unpaid_noshow} onChange={(v) => set("block_booking_with_unpaid_noshow", v)} label={m.block} hint={m.blockHint} />
              </div>
              <div className="md:col-span-2">
                <Preview>{noShowPreview(form, m)}</Preview>
              </div>
              <Field label={m.holdShop} hint={m.holdShopHint} error={errors.noshow_retail_pickup_retention_days}>
                <NumberInput value={form.noshow_retail_pickup_retention_days} min={1} max={90} onChange={(n) => set("noshow_retail_pickup_retention_days", n)} suffix={m.days} />
              </Field>
            </Group>

            <Group title={m.healthTitle} description={m.healthDescription}>
              <Field label={m.credit} hint={m.creditHint} error={errors.medical_credit_cutoff_hours}>
                <NumberInput value={form.medical_credit_cutoff_hours} min={0} onChange={(n) => set("medical_credit_cutoff_hours", n)} suffix={m.hours} />
              </Field>
            </Group>
          </>
        )}
      </div>

      {apiError ? (
        <p className="mt-5 text-small text-magenta" role="alert">
          {apiError}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-glass pt-5">
        {changed.length ? (
          <Btn variant="quiet" className="min-h-11" onClick={discard}>
            {m.discard}
          </Btn>
        ) : null}
        <Btn variant="primary" className="min-h-11" onClick={save} disabled={saving || !valid || !changed.length}>
          {saving ? t.common.saving : t.common.saveChanges}
        </Btn>
      </div>
    </Panel>
  );
}

function Preview({ children }: { children: ReactNode }) {
  return (
    <p className="petal-sm border border-rose/25 bg-magenta/8 px-4 py-3 text-small text-pearl/90" aria-live="polite">
      {children}
    </p>
  );
}

const REFUND_MODES: RefundMode[] = ["NONE", "STORE_CREDIT", "ORIGINAL_PAYMENT"];

/** Same rule the API applies to a client cancellation: mode, then cutoff, then percentage (floored). */
function refundPreview(f: Editable, m: RulesCopy): string {
  const price = fcfa(EXAMPLE_MINOR);
  const mode = f.cancellation_refund_mode;
  if (mode === "NONE") return m.refundPreviewNone({ price });
  const cutoff = f.cancellation_refund_cutoff_hours;
  const pct = f.cancellation_refund_percent;
  if (!Number.isFinite(cutoff) || !Number.isFinite(pct)) return "…";
  // Example: 3 days ahead, or a day past the cutoff when that's longer, so the example always qualifies.
  const aheadH = Math.max(72, Math.ceil((cutoff + 1) / 24) * 24);
  const ahead = m.aheadLabel({ h: aheadH });
  const amount = Math.floor((EXAMPLE_MINOR * pct) / 100);
  const first = amount > 0 ? m.refundPreviewGets({ price, ahead, amount: fcfa(amount), mode }) : m.refundPreviewZero({ price, ahead });
  return first + (cutoff > 0 ? m.refundPreviewLate({ hours: cutoff }) : m.refundPreviewAnyTime);
}

function depositPreview(f: Editable, m: RulesCopy): string {
  if (!Number.isFinite(f.default_deposit_percentage)) return m.depositEmpty;
  const pct = Math.round((EXAMPLE_MINOR * f.default_deposit_percentage) / 100);
  const due = Math.min(EXAMPLE_MINOR, Math.max(f.default_min_deposit_minor, pct));
  const price = fcfa(EXAMPLE_MINOR);
  if (due >= EXAMPLE_MINOR) return m.depositFull({ price });
  if (due === 0) return m.depositNone({ price });
  return m.depositSplit({ price, due: fcfa(due), rest: fcfa(EXAMPLE_MINOR - due) });
}

function noShowPreview(f: Editable, m: RulesCopy): string {
  if (!f.noshow_charge_enabled || f.noshow_fee_mode === "RETAIN_DEPOSIT_ONLY") {
    return m.noShowKeep;
  }
  const target =
    f.noshow_fee_mode === "FIXED_FEE_MINOR"
      ? f.noshow_fixed_fee_minor
      : f.noshow_fee_mode === "PERCENTAGE_OF_SERVICE"
        ? Math.floor((EXAMPLE_MINOR * (Number.isFinite(f.noshow_fee_percentage) ? f.noshow_fee_percentage : 0)) / 100)
        : EXAMPLE_MINOR;
  return m.noShowCharge({ price: fcfa(EXAMPLE_MINOR), fee: fcfa(target) });
}
