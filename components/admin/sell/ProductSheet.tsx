"use client";

import { useEffect, useState } from "react";

import { Badge, Btn, ConfirmButton, Field, Input, MoneyInput, Select, Sheet, Textarea, Toggle, errorMessage, useToast } from "@/components/admin/kit";
import { ApiError } from "@/lib/api";
import { api } from "@/lib/api";
import { fcfa, STUDIO_LOCATION_ID } from "@/lib/format";
import { useAdminT } from "@/lib/i18n/admin/client";

import {
  BRAND_LINES,
  codeFrom,
  isDeleteBlocked,
  isMissingRoute,
  slugify,
  type AdminProduct,
  type BrandLine,
  type InventoryView,
  type ProductVariant,
  type StockPool,
} from "./shared";
import { ProductPhotos } from "./ProductPhotos";
import { StockBadge } from "./StockBadge";

type DraftVariant = { key: string; variant_name: string; sku: string; skuTouched: boolean; price_minor: number };
const blankVariant = (): DraftVariant => ({ key: Math.random().toString(36).slice(2), variant_name: "", sku: "", skuTouched: false, price_minor: 0 });

export function ProductSheet({
  open,
  product,
  onClose,
  onSaved,
  onCreated,
  onDeleted,
}: {
  open: boolean;
  product: AdminProduct | null;
  onClose: () => void;
  /** Called after any change; passes the updated product when the API returned one. */
  onSaved: (updated?: AdminProduct) => void;
  /** A new product was added: the page should open it so photos can be added straight away. */
  onCreated: (created: AdminProduct) => void;
  onDeleted: () => void;
}) {
  const { a } = useAdminT();
  const m = a.products;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={product ? product.name : m.addProduct}
      description={product ? `${m.brandLine[product.brand_line] ?? product.brand_line}, ${product.slug}` : m.sheet.createDescription}
    >
      {open ? product ? <EditProduct key={product.id} product={product} onSaved={onSaved} onDeleted={onDeleted} /> : <CreateProduct onCreated={onCreated} onClose={onClose} /> : null}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ create */

function CreateProduct({ onCreated, onClose }: { onCreated: (p: AdminProduct) => void; onClose: () => void }) {
  const { a, t } = useAdminT();
  const m = a.products;
  const s = m.sheet;
  const toast = useToast();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [brand, setBrand] = useState<BrandLine>("NEWLOOK_SIGNATURE");
  const [description, setDescription] = useState("");
  const [variants, setVariants] = useState<DraftVariant[]>([blankVariant()]);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const effectiveSlug = slugTouched ? slug : slugify(name);
  const setVariant = (key: string, patch: Partial<DraftVariant>) => setVariants((vs) => vs.map((v) => (v.key === key ? { ...v, ...patch } : v)));

  const nameError = tried && !name.trim() ? s.nameRequired : null;
  const slugError = tried && effectiveSlug.length < 2 ? s.slugShort : null;
  const variantErrors = variants.map((v) => (tried && !v.variant_name.trim() ? s.variantNameRequired : null));
  const valid = name.trim() && effectiveSlug.length >= 2 && variants.every((v) => v.variant_name.trim());

  const save = async () => {
    setTried(true);
    if (!valid) return;
    setBusy(true);
    try {
      const created = await api<AdminProduct>("/admin/commerce/products", {
        method: "POST",
        auth: true,
        body: {
          name: name.trim(),
          slug: effectiveSlug,
          brand_line: brand,
          description: description.trim(),
          variants: variants.map((v) => ({
            variant_name: v.variant_name.trim(),
            sku: (v.skuTouched ? v.sku : codeFrom(`${name} ${v.variant_name}`, 64)).trim(),
            price_minor: v.price_minor,
          })),
        },
      });
      toast(s.added);
      onCreated(created);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Field label={s.name} error={nameError}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={s.namePlaceholder} />
      </Field>
      <Field label={s.webAddress} hint={`newlook.studio/shop/${effectiveSlug || "…"}`} error={slugError}>
        <Input
          value={effectiveSlug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(slugify(e.target.value) || e.target.value.toLowerCase());
          }}
        />
      </Field>
      <Field label={s.brandLine} hint={brand === "ACADEMY_SUPPLY" ? s.academySupplyHint : undefined}>
        <Select value={brand} onChange={(e) => setBrand(e.target.value as BrandLine)}>
          {BRAND_LINES.map((b) => (
            <option key={b} value={b}>
              {m.brandLine[b]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={s.description} hint={s.descriptionHint}>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>

      <div>
        <h3 className="mb-3 text-small text-ash">{s.options}</h3>
        <div className="space-y-3">
          {variants.map((v, i) => (
            <fieldset key={v.key} className="petal-sm space-y-3 border border-glass p-4">
              <legend className="sr-only">{s.optionN({ n: i + 1 })}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={s.optionName} hint={s.optionNameHint} error={variantErrors[i]}>
                  <Input value={v.variant_name} onChange={(e) => setVariant(v.key, { variant_name: e.target.value })} placeholder="50 ml" />
                </Field>
                <Field label={s.price}>
                  <MoneyInput valueMinor={v.price_minor} onChange={(m) => setVariant(v.key, { price_minor: m })} />
                </Field>
              </div>
              <Field label={s.sku} hint={v.skuTouched ? undefined : s.skuHint}>
                <Input value={v.sku} onChange={(e) => setVariant(v.key, { sku: e.target.value.toUpperCase(), skuTouched: e.target.value.trim() !== "" })} placeholder={s.skuPlaceholder} />
              </Field>
              {variants.length > 1 ? (
                <div className="flex justify-end">
                  <Btn variant="quiet" onClick={() => setVariants((vs) => vs.filter((x) => x.key !== v.key))}>
                    {s.removeThisOption}
                  </Btn>
                </div>
              ) : null}
            </fieldset>
          ))}
        </div>
        <Btn className="mt-3" onClick={() => setVariants((vs) => [...vs, blankVariant()])}>
          {s.addAnotherOption}
        </Btn>
      </div>

      <div className="flex justify-end gap-2 border-t border-glass pt-4">
        <Btn variant="quiet" onClick={onClose}>
          {t.common.cancel}
        </Btn>
        <Btn variant="primary" onClick={save} disabled={busy}>
          {busy ? s.adding : m.addProduct}
        </Btn>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ edit */

/** A 409 from DELETE that says "hide it instead": show the API's words and a one-click hide. */
function HideInstead({ message, onHide, onDismiss, busy }: { message: string; onHide: () => void; onDismiss: () => void; busy: boolean }) {
  const s = useAdminT().a.products.sheet;
  return (
    <div role="alert" className="petal-sm space-y-3 border border-magenta/40 bg-magenta/10 px-4 py-3 text-small">
      <p>{message}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Btn variant="quiet" onClick={onDismiss}>
          {s.keepAsIs}
        </Btn>
        <Btn variant="primary" onClick={onHide} disabled={busy}>
          {busy ? s.hiding : s.hideInstead}
        </Btn>
      </div>
    </div>
  );
}

function EditProduct({ product, onSaved, onDeleted }: { product: AdminProduct; onSaved: (p?: AdminProduct) => void; onDeleted: () => void }) {
  const { a, t } = useAdminT();
  const m = a.products;
  const s = m.sheet;
  const toast = useToast();
  const [name, setName] = useState(product.name);
  const [brand, setBrand] = useState<BrandLine>(product.brand_line);
  const [description, setDescription] = useState(product.description);
  const [active, setActive] = useState(product.is_active);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  useEffect(() => setActive(product.is_active), [product.is_active]);

  const changes: Record<string, unknown> = {};
  if (name.trim() !== product.name) changes.name = name.trim();
  if (brand !== product.brand_line) changes.brand_line = brand;
  if (description.trim() !== product.description) changes.description = description.trim();
  if (active !== product.is_active) changes.is_active = active;
  const dirty = Object.keys(changes).length > 0;

  const save = async () => {
    if (!name.trim()) return toast(s.nameBeforeSave, "error");
    setBusy(true);
    try {
      const updated = await api<AdminProduct>(`/admin/commerce/products/${product.id}`, { method: "PATCH", auth: true, body: changes });
      toast(s.detailsSaved);
      onSaved(updated);
    } catch (e) {
      toast(isMissingRoute(e) ? s.editUnavailable : errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const setShown = async (shown: boolean) => {
    setBusy(true);
    try {
      const updated = await api<AdminProduct>(`/admin/commerce/products/${product.id}`, { method: "PATCH", auth: true, body: { is_active: shown } });
      setActive(shown);
      setBlocked(null);
      toast(shown ? s.shownInShop : s.hiddenFromShop);
      onSaved(updated);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBlocked(null);
    try {
      await api(`/admin/commerce/products/${product.id}`, { method: "DELETE", auth: true });
      toast(s.deleted);
      onDeleted();
    } catch (e) {
      if (isDeleteBlocked(e)) setBlocked(errorMessage(e));
      else if (e instanceof ApiError && e.status === 404) {
        toast(s.alreadyDeleted);
        onDeleted();
      } else toast(errorMessage(e), "error");
    }
  };

  return (
    <>
      <ProductPhotos product={product} onSaved={onSaved} />

      <div className="space-y-5 border-t border-glass pt-5">
        <div>
          <h3 className="font-display text-lg">{s.details}</h3>
          <p className="text-micro text-ash">{s.detailsHint}</p>
        </div>
        <Field label={s.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={s.brandLine} hint={brand === "ACADEMY_SUPPLY" ? s.academySupplyHint : undefined}>
          <Select value={brand} onChange={(e) => setBrand(e.target.value as BrandLine)}>
            {BRAND_LINES.map((b) => (
              <option key={b} value={b}>
                {m.brandLine[b]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={s.description} hint={s.descriptionHint}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        {!product.is_active ? (
          <div className="petal-sm flex flex-wrap items-center justify-between gap-3 border border-glass p-4">
            <span className="flex items-center gap-2 text-small">
              <Badge tone="negative">{m.hidden}</Badge> {s.hiddenNotice}
            </span>
            <Btn variant="primary" onClick={() => setShown(true)} disabled={busy}>
              {s.showInShop}
            </Btn>
          </div>
        ) : null}
        <Toggle checked={active} onChange={setActive} label={s.showInShop} hint={s.showInShopHint} />
        <div className="flex items-center justify-end gap-3">
          {dirty ? <span className="text-micro text-ash">{s.unsaved}</span> : null}
          <Btn variant="primary" onClick={save} disabled={!dirty || busy}>
            {busy ? t.common.saving : s.saveDetails}
          </Btn>
        </div>
      </div>

      <div className="border-t border-glass pt-5">
        <h3 className="font-display text-lg">{s.optionsAndStock}</h3>
        <p className="mb-3 text-micro text-ash">{s.optionsHint}</p>
        <div className="space-y-3">
          {product.variants.map((v) => (
            <VariantCard key={v.id} variant={v} onSaved={onSaved} />
          ))}
        </div>
        {adding ? (
          <NewVariant productId={product.id} productName={product.name} onDone={(added) => { setAdding(false); if (added) onSaved(); }} />
        ) : (
          <Btn className="mt-3" onClick={() => setAdding(true)}>
            {s.addAnOption}
          </Btn>
        )}
      </div>

      <div className="space-y-3 border-t border-glass pt-5">
        <div>
          <h3 className="font-display text-lg">{s.deleteProduct}</h3>
          <p className="text-micro text-ash">{s.deleteHint}</p>
        </div>
        {blocked ? (
          <HideInstead message={blocked} busy={busy} onDismiss={() => setBlocked(null)} onHide={() => setShown(false)} />
        ) : (
          <div className="flex justify-end">
            <ConfirmButton onConfirm={remove} confirmLabel={s.clickAgainToDelete}>
              {s.deleteProduct}
            </ConfirmButton>
          </div>
        )}
      </div>
    </>
  );
}

function NewVariant({ productId, productName, onDone }: { productId: string; productName: string; onDone: (added: boolean) => void }) {
  const { a, t } = useAdminT();
  const s = a.products.sheet;
  const v = a.products.variant;
  const toast = useToast();
  const [draft, setDraft] = useState<DraftVariant>(blankVariant());
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!draft.variant_name.trim()) return toast(v.nameRequired, "error");
    setBusy(true);
    try {
      await api(`/admin/commerce/products/${productId}/variants`, {
        method: "POST",
        auth: true,
        body: { variant_name: draft.variant_name.trim(), sku: draft.skuTouched ? draft.sku.trim() : codeFrom(`${productName} ${draft.variant_name}`, 64), price_minor: draft.price_minor },
      });
      toast(v.added);
      onDone(true);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="petal-sm mt-3 space-y-3 border border-magenta/40 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={s.optionName}>
          <Input value={draft.variant_name} onChange={(e) => setDraft({ ...draft, variant_name: e.target.value })} placeholder={v.newPlaceholder} />
        </Field>
        <Field label={s.price}>
          <MoneyInput valueMinor={draft.price_minor} onChange={(m) => setDraft({ ...draft, price_minor: m })} />
        </Field>
      </div>
      <Field label={s.sku} hint={s.skuHint}>
        <Input value={draft.sku} onChange={(e) => setDraft({ ...draft, sku: e.target.value.toUpperCase(), skuTouched: e.target.value.trim() !== "" })} placeholder={s.skuPlaceholder} />
      </Field>
      <div className="flex justify-end gap-2">
        <Btn variant="quiet" onClick={() => onDone(false)}>
          {t.common.cancel}
        </Btn>
        <Btn variant="primary" onClick={save} disabled={busy}>
          {busy ? s.adding : v.addOption}
        </Btn>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ one option: edit, adjust, move, remove */

type Panel = null | "edit" | "adjust" | "move";
/** Labels and toasts live in a.products.adjust (reasons / done), keyed by code. */
const REASONS = [
  { code: "RESTOCK_RECEIPT", sign: 1 },
  { code: "SHRINKAGE_ADJUSTMENT", sign: -1 },
  { code: "RETURN_RESTOCK", sign: 1 },
] as const;
const POOLS: StockPool[] = ["RETAIL_FLOOR", "ACADEMY_VAULT"];

function VariantCard({ variant, onSaved }: { variant: ProductVariant; onSaved: (p?: AdminProduct) => void }) {
  const { a, t } = useAdminT();
  const m = a.products;
  const v = m.variant;
  const toast = useToast();
  const shop = variant.stock?.RETAIL_FLOOR?.available ?? variant.available_qty ?? 0;
  const academyQty = variant.stock?.ACADEMY_VAULT?.available ?? variant.academy_available_qty ?? 0;
  const [working, setWorking] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  const setShown = async (shown: boolean) => {
    setWorking(true);
    try {
      await api(`/admin/commerce/variants/${variant.id}`, { method: "PATCH", auth: true, body: { is_active: shown } });
      setBlocked(null);
      toast(shown ? m.sheet.shownInShop : v.hidden);
      onSaved();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setWorking(false);
    }
  };
  const remove = async () => {
    setBlocked(null);
    try {
      const updated = await api<AdminProduct>(`/admin/commerce/variants/${variant.id}`, { method: "DELETE", auth: true });
      toast(v.removed);
      onSaved(updated);
    } catch (e) {
      if (isDeleteBlocked(e)) setBlocked(errorMessage(e));
      else toast(errorMessage(e), "error");
    }
  };
  const [panel, setPanel] = useState<Panel>(null);
  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));
  return (
    <div className="petal-sm border border-glass bg-charcoal-2/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-small font-medium">{variant.variant_name}</p>
          <p className="text-micro text-ash">
            {v.meta({ price: fcfa(variant.price_minor), grams: variant.weight_grams ?? 0, sku: variant.sku })}
          </p>
        </div>
        {!variant.is_active ? <Badge tone="negative">{v.hiddenBadge}</Badge> : <StockBadge qty={shop} />}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-small">
        <div>
          <dt className="text-micro text-ash">{m.pool.RETAIL_FLOOR}</dt>
          <dd className="tabular-nums">{shop ?? v.notReported}</dd>
        </div>
        <div>
          <dt className="text-micro text-ash">{m.pool.ACADEMY_VAULT}</dt>
          <dd className="tabular-nums">{academyQty}</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        {!variant.is_active ? (
          <Btn variant="primary" onClick={() => setShown(true)} disabled={working}>
            {working ? t.common.working : m.sheet.showInShop}
          </Btn>
        ) : null}
        <Btn variant={panel === "edit" ? "primary" : "ghost"} onClick={() => toggle("edit")} aria-expanded={panel === "edit"}>
          {t.common.edit}
        </Btn>
        <Btn variant={panel === "adjust" ? "primary" : "ghost"} onClick={() => toggle("adjust")} aria-expanded={panel === "adjust"}>
          {v.adjustStock}
        </Btn>
        <Btn variant={panel === "move" ? "primary" : "ghost"} onClick={() => toggle("move")} aria-expanded={panel === "move"}>
          {v.moveBetween}
        </Btn>
        <ConfirmButton onConfirm={remove} confirmLabel={v.clickAgainToRemove}>
          {v.removeOption}
        </ConfirmButton>
      </div>
      {blocked ? (
        <div className="mt-3">
          <HideInstead message={blocked} busy={working} onDismiss={() => setBlocked(null)} onHide={() => setShown(false)} />
        </div>
      ) : null}
      {panel === "edit" ? <EditVariant variant={variant} onDone={(saved) => { setPanel(null); if (saved) onSaved(); }} /> : null}
      {panel === "adjust" ? <AdjustStock variant={variant} onDone={() => { setPanel(null); onSaved(); }} /> : null}
      {panel === "move" ? <MoveStock variant={variant} onDone={() => { setPanel(null); onSaved(); }} /> : null}
    </div>
  );
}

function EditVariant({ variant, onDone }: { variant: ProductVariant; onDone: (saved: boolean) => void }) {
  const { a, t } = useAdminT();
  const s = a.products.sheet;
  const v = a.products.variant;
  const toast = useToast();
  const [name, setName] = useState(variant.variant_name);
  const [price, setPrice] = useState(variant.price_minor);
  const [weight, setWeight] = useState(String(variant.weight_grams ?? 0));
  const [active, setActive] = useState(variant.is_active);
  const [busy, setBusy] = useState(false);
  useEffect(() => setPrice(variant.price_minor), [variant.price_minor]);

  const changes: Record<string, unknown> = {};
  if (name.trim() !== variant.variant_name) changes.variant_name = name.trim();
  if (price !== variant.price_minor) changes.price_minor = price;
  if (Number(weight) !== (variant.weight_grams ?? 0)) changes.weight_grams = Math.max(0, Number(weight) || 0);
  if (active !== variant.is_active) changes.is_active = active;

  const save = async () => {
    if (!name.trim()) return toast(v.nameBeforeSave, "error");
    setBusy(true);
    try {
      await api<AdminProduct>(`/admin/commerce/variants/${variant.id}`, { method: "PATCH", auth: true, body: changes });
      toast(v.saved);
      onDone(true);
    } catch (e) {
      toast(isMissingRoute(e) ? s.editUnavailable : errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 space-y-3 border-t border-glass pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={s.optionName}>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={s.price}>
          <MoneyInput valueMinor={price} onChange={setPrice} />
        </Field>
      </div>
      <Field label={v.weight} hint={v.weightHint}>
        <Input inputMode="numeric" value={weight} onChange={(e) => setWeight(e.target.value.replace(/\D/g, ""))} />
      </Field>
      <Toggle checked={active} onChange={setActive} label={s.showInShop} />
      <div className="flex justify-end gap-2">
        <Btn variant="quiet" onClick={() => onDone(false)}>
          {t.common.cancel}
        </Btn>
        <Btn variant="primary" onClick={save} disabled={busy || !Object.keys(changes).length}>
          {busy ? t.common.saving : v.saveOption}
        </Btn>
      </div>
    </div>
  );
}

function AdjustStock({ variant, onDone }: { variant: ProductVariant; onDone: () => void }) {
  const { a, t } = useAdminT();
  const m = a.products;
  const s = m.adjust;
  const toast = useToast();
  const [reason, setReason] = useState<(typeof REASONS)[number]["code"]>("RESTOCK_RECEIPT");
  const [pool, setPool] = useState<StockPool>("RETAIL_FLOOR");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const r = REASONS.find((x) => x.code === reason)!;
  const n = Number(qty);

  const save = async () => {
    if (!n || n < 1) return toast(s.unitsRequired, "error");
    setBusy(true);
    try {
      await api<InventoryView>("/admin/commerce/inventory/adjust", {
        method: "POST",
        auth: true,
        body: { variant_id: variant.id, location_id: STUDIO_LOCATION_ID, stock_pool: pool, reason_code: reason, delta_on_hand: r.sign * n },
      });
      toast(s.done[reason]({ n, pool: m.pool[pool].toLowerCase() }));
      onDone();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 space-y-3 border-t border-glass pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={s.whatHappened}>
          <Select value={reason} onChange={(e) => setReason(e.target.value as typeof reason)}>
            {REASONS.map((x) => (
              <option key={x.code} value={x.code}>
                {s.reasons[x.code]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={s.whichStock}>
          <Select value={pool} onChange={(e) => setPool(e.target.value as StockPool)}>
            {POOLS.map((p) => (
              <option key={p} value={p}>
                {m.pool[p]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={s.units} hint={r.sign < 0 ? s.unitsOff : s.unitsOn}>
        <Input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} placeholder="0" />
      </Field>
      <div className="flex justify-end">
        {r.sign < 0 ? (
          <ConfirmButton onConfirm={save} disabled={busy} confirmLabel={s.confirmRemove({ n: n || 0 })}>
            {s.removeFromStock}
          </ConfirmButton>
        ) : (
          <Btn variant="primary" onClick={save} disabled={busy}>
            {busy ? t.common.saving : s.addToStock}
          </Btn>
        )}
      </div>
    </div>
  );
}

function MoveStock({ variant, onDone }: { variant: ProductVariant; onDone: () => void }) {
  const { a } = useAdminT();
  const m = a.products;
  const s = m.move;
  const toast = useToast();
  const [from, setFrom] = useState<StockPool>("RETAIL_FLOOR");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const to: StockPool = from === "RETAIL_FLOOR" ? "ACADEMY_VAULT" : "RETAIL_FLOOR";
  const n = Number(qty);

  const save = async () => {
    if (!n || n < 1) return toast(s.unitsRequired, "error");
    setBusy(true);
    try {
      await api<{ source: InventoryView; target: InventoryView }>("/admin/commerce/inventory/transfer", {
        method: "POST",
        auth: true,
        body: { variant_id: variant.id, location_id: STUDIO_LOCATION_ID, from_pool: from, to_pool: to, quantity: n },
      });
      toast(s.moved({ n, pool: m.pool[to].toLowerCase() }));
      onDone();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 space-y-3 border-t border-glass pt-4">
      <Field label={s.direction}>
        <Select value={from} onChange={(e) => setFrom(e.target.value as StockPool)}>
          <option value="RETAIL_FLOOR">{s.fromShop}</option>
          <option value="ACADEMY_VAULT">{s.fromAcademy}</option>
        </Select>
      </Field>
      <Field label={s.unitsToMove}>
        <Input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} placeholder="0" />
      </Field>
      <div className="flex justify-end">
        <Btn variant="primary" onClick={save} disabled={busy}>
          {busy ? s.moving : s.moveTo({ pool: m.pool[to].toLowerCase() })}
        </Btn>
      </div>
    </div>
  );
}
