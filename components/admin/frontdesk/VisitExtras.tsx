"use client";

import { useEffect, useMemo, useState } from "react";

import { Btn, Field, Select, Skeleton } from "@/components/admin/kit";
import { OptionPicker, type PickerHighlight } from "@/components/booking/OptionPicker";
import { choiceRules, choosePrompt, chosenAddons as pickAddons, missingGroups, selectionFrom, useServiceOptions, visitBlockReason, visitProblems } from "@/components/booking/options";
import { MAX_TREATMENTS_PER_VISIT } from "@/components/booking/visit";
import { fcfa, minutes } from "@/lib/format";
import { orderCodes } from "@/lib/businessLines";
import { useAdminT } from "@/lib/i18n/admin/client";
import { useBusinessLines } from "@/lib/useBusinessLines";

import { deskVisit, useDeskVisit, type DeskExtra, type RuledFdService } from "./visit";
import type { FdAddon, FdService, Treatment } from "./types";

export type ExtraBlock = { key: string; groupId: string | null; label: string } | null;

/**
 * "Also in this visit": more treatments booked back to back with the first, each with its own
 * choices. Treatment rules (can't be with / needs one of) are applied before the API has to refuse.
 */
export function VisitExtras({
  services,
  addons,
  primary,
  highlight,
  onBlocks,
}: {
  services: FdService[];
  addons: FdAddon[];
  primary: Treatment;
  highlight: PickerHighlight;
  onBlocks: (blocks: ExtraBlock[], problems: string[]) => void;
}) {
  const { a, t, locale } = useAdminT();
  const m = a.frontdesk.extras;
  const visit = useDeskVisit();
  const [adding, setAdding] = useState(false);
  const [blocks, setBlocks] = useState<Record<string, ExtraBlock>>({});
  const ruled = services as RuledFdService[];
  const inVisit = useMemo(
    () => [primary.item, ...visit.extras.map((e) => e.treatment.item)].map((i) => ruled.find((s) => s.id === i.id) ?? { id: i.id, name: i.name }),
    [primary, visit.extras, ruled],
  );
  const problems = useMemo(() => visitProblems(inVisit, ruled, locale), [inVisit, ruled, locale]);
  const full = visit.extras.length + 1 >= MAX_TREATMENTS_PER_VISIT;

  useEffect(() => {
    onBlocks(
      visit.extras.map((e) => blocks[e.key] ?? null),
      problems.map((p) => p.message),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks, problems, visit.extras]);

  const { lines, label: lineLabel } = useBusinessLines({ scope: "admin" });
  const candidates = useMemo(() => {
    const ids = new Set(inVisit.map((s) => s.id));
    const map = new Map<string, RuledFdService[]>();
    for (const s of ruled) {
      if (!s.is_active || ids.has(s.id)) continue;
      if (lines?.some((l) => l.code === s.discipline && !l.is_active)) continue;
      map.set(s.discipline, [...(map.get(s.discipline) ?? []), s]);
    }
    return orderCodes(map.keys(), lines).map((d) => [lineLabel(d), map.get(d)!] as [string, RuledFdService[]]);
  }, [ruled, inVisit, lines, lineLabel]);

  return (
    <section aria-labelledby="fd-visit-extras" className="mt-7 border-t border-glass pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="fd-visit-extras" className="text-small text-pearl">
          {m.title}
        </h3>
        <p className="text-micro text-ash">{m.hint({ name: primary.item.name })}</p>
      </div>

      {visit.extras.length ? (
        <ul className="mt-4 space-y-4">
          {visit.extras.map((e) => (
            <ExtraCard
              key={e.key}
              extra={e}
              addons={addons}
              highlight={highlight}
              conflict={visitBlockReason(ruled.find((s) => s.id === e.treatment.item.id) ?? e.treatment.item, inVisit.filter((s) => s.id !== e.treatment.item.id), locale)}
              onBlock={(b) => setBlocks((m) => (JSON.stringify(m[e.key]) === JSON.stringify(b) ? m : { ...m, [e.key]: b }))}
            />
          ))}
        </ul>
      ) : null}

      {problems.map((p) => (
        <p key={p.message} role="status" className="mt-3 text-small text-magenta">
          {p.message}
        </p>
      ))}

      <div className="mt-4">
        {adding && !full ? (
          <Field label={m.toAdd} hint={m.toAddHint}>
            <Select
              autoFocus
              value=""
              onChange={(ev) => {
                const s = ruled.find((x) => x.id === ev.target.value);
                if (s) deskVisit.add({ kind: "service", item: s });
                setAdding(false);
              }}
            >
              <option value="">{m.choose}</option>
              {candidates.map(([label, list]) => (
                <optgroup key={label} label={label}>
                  {list.map((s) => {
                    const why = visitBlockReason(s, inVisit, locale);
                    return (
                      <option key={s.id} value={s.id} disabled={Boolean(why)}>
                        {s.name}, {fcfa(s.base_price_minor)}
                        {why ? ` (${why.toLowerCase()})` : ""}
                      </option>
                    );
                  })}
                </optgroup>
              ))}
            </Select>
          </Field>
        ) : (
          <Btn onClick={() => setAdding(true)} disabled={full}>
            {full ? m.full : m.addAnother}
          </Btn>
        )}
      </div>
    </section>
  );
}

function ExtraCard({
  extra,
  addons,
  highlight,
  conflict,
  onBlock,
}: {
  extra: DeskExtra;
  addons: FdAddon[];
  highlight: PickerHighlight;
  conflict: string | null;
  onBlock: (b: ExtraBlock) => void;
}) {
  const { a, t, locale } = useAdminT();
  const item = extra.treatment.item;
  const allowed = useMemo(() => addons.filter((x) => x.is_active && item.allowed_addon_ids.includes(x.id)), [addons, item]);
  const loaded = useServiceOptions(extra.treatment.kind === "service" ? item.id : null, allowed, true);
  const options = loaded.options;
  const selection = useMemo(() => selectionFrom(extra.addons), [extra.addons]);
  const rules = useMemo(() => choiceRules(options, selection, locale), [options, selection, locale]);
  const missing = missingGroups(options, selection)[0];
  const unmet = rules.unmet[0];
  const price = extra.treatment.kind === "service" ? extra.treatment.item.base_price_minor : extra.treatment.item.package_price_minor;
  const dur = extra.treatment.kind === "service" ? extra.treatment.item.base_duration_mins : extra.treatment.item.package_duration_mins;

  useEffect(() => {
    if (loaded.loading) return onBlock(null);
    if (missing) return onBlock({ key: extra.key, groupId: missing.id, label: a.frontdesk.extras.promptFor({ prompt: choosePrompt(missing.name, locale), name: item.name }) });
    if (unmet) return onBlock({ key: extra.key, groupId: unmet.groupId, label: unmet.message });
    onBlock(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded.loading, missing?.id, unmet?.message]);

  return (
    <li className="petal-sm border border-glass bg-charcoal-2/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-small text-pearl">{item.name}</p>
          <p className="text-micro text-ash tabular-nums">
            {minutes(dur)}, {fcfa(price)}
          </p>
          {conflict ? <p className="mt-1 text-micro text-magenta">{conflict}</p> : null}
        </div>
        <Btn variant="quiet" onClick={() => deskVisit.remove(extra.key)}>
          {t.common.remove}
        </Btn>
      </div>
      {loaded.loading ? (
        <div className="mt-4">
          <Skeleton rows={2} />
        </div>
      ) : options.groups.length || options.extras.length ? (
        <div className="mt-4 border-t border-glass pt-4">
          <OptionPicker
            variant="desk"
            idPrefix={`fdx-${extra.key}`}
            options={options}
            value={selection}
            highlight={highlight}
            rules={rules}
            onChange={(sel) => deskVisit.setAddons(extra.key, pickAddons(options, sel).map((x) => ({ ...x, is_active: x.is_active ?? true })))}
          />
        </div>
      ) : null}
    </li>
  );
}
