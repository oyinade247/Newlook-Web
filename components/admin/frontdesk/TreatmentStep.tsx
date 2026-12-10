"use client";

import clsx from "clsx";
import { useMemo, useRef, useState } from "react";

import { Btn, EmptyState, Field, Input, Panel, Skeleton, Tabs } from "@/components/admin/kit";
import { OptionPicker, type PickerHighlight } from "@/components/booking/OptionPicker";
import { choiceRules, choosePrompt, chosenAddons as pickAddons, missingGroups, selectionFrom, useServiceOptions } from "@/components/booking/options";
import type { ServiceOptions } from "@/lib/types";
import { fcfa, minutes } from "@/lib/format";
import { orderCodes } from "@/lib/businessLines";
import { useAdminT } from "@/lib/i18n/admin/client";
import { useBusinessLines } from "@/lib/useBusinessLines";

import { treatmentPrice, type FdAddon, type FdPackage, type FdService, type Treatment } from "./types";
import { VisitExtras, type ExtraBlock } from "./VisitExtras";

export function TreatmentStep({
  services,
  packages,
  addons,
  treatment,
  chosenAddons,
  onTreatment,
  onAddons,
  onBack,
  onNext,
}: {
  services: FdService[];
  packages: FdPackage[];
  addons: FdAddon[];
  treatment: Treatment | null;
  chosenAddons: FdAddon[];
  onTreatment: (t: Treatment) => void;
  onAddons: (a: FdAddon[]) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const { a, locale } = useAdminT();
  const m = a.frontdesk.treatment;
  const { lines, label: lineLabel } = useBusinessLines({ scope: "admin" });
  const [tab, setTab] = useState<"service" | "package">(treatment?.kind ?? "service");
  const [filter, setFilter] = useState("");

  const groups = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const map = new Map<string, Treatment[]>();
    const items: Treatment[] =
      tab === "service"
        ? services.filter((s) => s.is_active).map((item) => ({ kind: "service" as const, item }))
        : packages.filter((p) => p.is_active).map((item) => ({ kind: "package" as const, item }));
    for (const t of items) {
      if (f && !t.item.name.toLowerCase().includes(f)) continue;
      const d = t.kind === "service" ? t.item.discipline : t.item.primary_discipline;
      // A switched-off business line can't be booked, so its treatments leave the picker.
      if (lines?.some((l) => l.code === d && !l.is_active)) continue;
      map.set(d, [...(map.get(d) ?? []), t]);
    }
    // Grouped and ordered like the business lines, labelled in the current language.
    return orderCodes(map.keys(), lines).map((d) => [lineLabel(d), map.get(d)!] as [string, Treatment[]]);
  }, [tab, services, packages, filter, lines, lineLabel]);

  const allowed = useMemo(() => {
    if (!treatment) return [];
    const ids = new Set(treatment.item.allowed_addon_ids);
    return addons.filter((x) => x.is_active && ids.has(x.id));
  }, [treatment, addons]);

  const service = treatment?.kind === "service" ? treatment.item : null;
  const loaded = useServiceOptions(service?.id ?? null, allowed, true);
  // Packages have no option groups: their add-ons stay simple extras.
  const options: ServiceOptions = useMemo(() => (service ? loaded.options : { groups: [], extras: allowed }), [service, loaded.options, allowed]);
  const selection = useMemo(() => selectionFrom(chosenAddons), [chosenAddons]);
  const missing = useMemo(() => missingGroups(options, selection), [options, selection]);
  const rules = useMemo(() => choiceRules(options, selection, locale), [options, selection, locale]);
  const [highlight, setHighlight] = useState<PickerHighlight>(null);
  const [extraState, setExtraState] = useState<{ blocks: ExtraBlock[]; problems: string[] }>({ blocks: [], problems: [] });
  const optionsRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<HTMLDivElement>(null);

  // What stops this step, most urgent first: the first treatment's choices, then the others', then visit rules.
  const unmet = rules.unmet[0];
  const extraBlock = extraState.blocks.find(Boolean) ?? null;
  const notice = missing[0]
    ? m.beforeTime({ prompt: choosePrompt(missing[0].name, locale) })
    : unmet
      ? m.sentence({ message: unmet.message })
      : extraBlock
        ? m.beforeTime({ prompt: extraBlock.label })
        : (extraState.problems[0] ?? null);

  const next = () => {
    const groupId = missing[0]?.id ?? unmet?.groupId ?? extraBlock?.groupId ?? null;
    if (!notice) return onNext();
    if (!groupId) return;
    setHighlight({ groupId, nonce: Date.now() });
    stepRef.current?.querySelector(`[data-option-group="${groupId}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <Panel title={m.title} description={m.description}>
      <div ref={stepRef}>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "service", label: m.tabTreatments, count: services.filter((s) => s.is_active).length },
          { value: "package", label: m.tabPackages, count: packages.filter((p) => p.is_active).length },
        ]}
      />
      <Field label={m.find} className="mb-5">
        <Input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={m.findPlaceholder} />
      </Field>

      {groups.length === 0 ? (
        <EmptyState
          title={filter ? m.noMatch : tab === "package" ? m.noPackages : m.noTreatments}
          body={filter ? m.clearHint : m.emptyHint}
          action={filter ? <Btn onClick={() => setFilter("")}>{m.clearSearch}</Btn> : undefined}
        />
      ) : (
        <div className="space-y-6">
          {groups.map(([label, items]) => (
            <section key={label}>
              <h3 className="mb-2 text-small text-ash">{label}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {items.map((t) => {
                  const active = treatment?.kind === t.kind && treatment.item.id === t.item.id;
                  const dur = t.kind === "service" ? t.item.base_duration_mins : t.item.package_duration_mins;
                  return (
                    <li key={t.item.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (!active) {
                            onTreatment(t);
                            onAddons([]);
                          }
                        }}
                        className={clsx(
                          "petal-sm flex h-full w-full flex-col items-start gap-1 border px-4 py-3 text-left transition-colors",
                          active ? "border-magenta bg-magenta/10" : "border-glass bg-charcoal-2 hover:border-glass-strong",
                        )}
                      >
                        <span className="text-small">{t.item.name}</span>
                        <span className="text-micro text-ash tabular-nums">
                          {minutes(dur)}, {fcfa(treatmentPrice(t))}
                        </span>
                        {t.item.has_precheckout_safety_gate ? <span className="text-micro text-rose">{m.healthCheck}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {treatment && (service ? loaded.loading || options.groups.length || options.extras.length : allowed.length) ? (
        <div ref={optionsRef} className="mt-7 border-t border-glass pt-5">
          <p className="mb-4 text-small text-ash">{m.optionsFor({ name: treatment.item.name })}</p>
          {service && loaded.loading ? (
            <Skeleton rows={3} />
          ) : (
            <OptionPicker
              variant="desk"
              idPrefix={`fd-${treatment.item.id}`}
              options={options}
              value={selection}
              highlight={highlight}
              rules={rules}
              onChange={(sel) => onAddons(pickAddons(options, sel).map((x) => ({ ...x, is_active: x.is_active ?? true })))}
            />
          )}
        </div>
      ) : null}

      {treatment ? (
        <VisitExtras
          services={services}
          addons={addons}
          primary={treatment}
          highlight={highlight}
          onBlocks={(blocks, problems) => setExtraState({ blocks, problems })}
        />
      ) : null}

      {treatment && notice ? <p className="mt-5 text-right text-micro text-rose">{notice}</p> : null}
      <StepFooter onBack={onBack} onNext={next} nextLabel={m.chooseTime} disabled={!treatment || Boolean(notice && !(missing[0] || unmet || extraBlock))} />
      </div>
    </Panel>
  );
}

export function StepFooter({
  onBack,
  onNext,
  nextLabel,
  disabled,
  busy,
}: {
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  disabled?: boolean;
  busy?: boolean;
}) {
  const { t } = useAdminT();
  return (
    <div className="mt-7 flex items-center justify-between gap-3 border-t border-glass pt-5">
      {onBack ? (
        <Btn variant="quiet" onClick={onBack} disabled={busy}>
          {t.common.back}
        </Btn>
      ) : (
        <span />
      )}
      {onNext && nextLabel ? (
        <Btn variant="primary" onClick={onNext} disabled={disabled || busy}>
          {nextLabel}
        </Btn>
      ) : null}
    </div>
  );
}
