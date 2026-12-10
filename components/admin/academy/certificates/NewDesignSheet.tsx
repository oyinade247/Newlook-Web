"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Btn, Field, Input, InlineError, Select, Sheet, errorMessage, useToast } from "@/components/admin/kit";
import { api } from "@/lib/api";
import { useAdminT } from "@/lib/i18n/admin/client";

import { slugCode, type CertificateTemplate } from "../shared";
import { TemplateThumb } from "./TemplateThumb";

/** "New design" always starts from a copy of an existing design (wording, colours, layout). */
export function NewDesignSheet({ open, onClose, templates, startFrom }: { open: boolean; onClose: () => void; templates: CertificateTemplate[]; startFrom?: string | null }) {
  const { a, t: tr } = useAdminT();
  const m = a.certificates.newDesign;
  const router = useRouter();
  const toast = useToast();
  const sources = templates.filter((t) => t.status === "ACTIVE" || t.id === startFrom);
  const [sourceId, setSourceId] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const source = sources.find((t) => t.id === sourceId);

  useEffect(() => {
    if (!open) return;
    const initial = sources.find((t) => t.id === startFrom) ?? sources.find((t) => t.is_default) ?? sources[0];
    setSourceId(initial?.id ?? "");
    setName(initial ? m.copyName({ name: initial.name }) : "");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, startFrom]);

  const create = async () => {
    if (!source) return;
    setBusy(true);
    setError(null);
    try {
      const suffix = Date.now().toString(36).slice(-4).toUpperCase();
      const created = await api<CertificateTemplate>("/admin/academy/certificate-templates", {
        method: "POST",
        auth: true,
        body: { code: `${slugCode(name, 42) || "DESIGN"}-${suffix}`, name: name.trim(), orientation: source.orientation, design: source.design },
      });
      toast(m.created);
      router.push(`/admin/certificates/${created.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={m.title}
      description={m.description}
      footer={
        <>
          <Btn variant="quiet" onClick={onClose}>
            {tr.common.cancel}
          </Btn>
          <Btn variant="primary" disabled={!source || !name.trim() || busy} onClick={create}>
            {busy ? m.creating : m.submit}
          </Btn>
        </>
      }
    >
      {error ? <InlineError error={error} /> : null}
      <Field label={m.startFrom}>
        <Select
          value={sourceId}
          onChange={(e) => {
            const next = sources.find((t) => t.id === e.target.value);
            if (source && name === m.copyName({ name: source.name }) && next) setName(m.copyName({ name: next.name }));
            setSourceId(e.target.value);
          }}
        >
          {sources.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
              {t.is_default ? m.defaultSuffix : ""}
            </option>
          ))}
        </Select>
      </Field>
      {source ? (
        <div className="mx-auto max-w-sm">
          <TemplateThumb design={source.design} orientation={source.orientation} />
          {source.background ? <p className="mt-2 text-micro text-ash">{m.noArtworkCopy}</p> : null}
        </div>
      ) : null}
      <Field label={m.name} hint={m.nameHint}>
        <Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
      </Field>
    </Sheet>
  );
}
