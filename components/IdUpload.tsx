"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

import { Button, ErrorNote } from "@/components/ui";
import { ApiError, submitIdDocument, type DocumentType } from "@/lib/api";
import { useT } from "@/lib/i18n/client";
import { transition } from "@/lib/motion";

const MAX_BYTES = 8 * 1024 * 1024;
const field =
  "petal-sm w-full border border-glass bg-charcoal-2 px-4 py-3 text-pearl transition-colors focus:border-magenta focus:outline-none";

/**
 * Photo ID for treatments with an age or ID rule (e.g. piercing). The file goes to private, encrypted
 * storage and a team member checks it; the customer signs the consent form once it's verified.
 */
export function IdUpload({ onUploaded }: { onUploaded?: () => void }) {
  const { t } = useT();
  const m = t.account.idUpload;
  const [docType, setDocType] = useState<DocumentType>("CNI_NATIONAL_ID");
  const [dob, setDob] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const upload = async () => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError(m.tooLarge);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await submitIdDocument(file, docType, dob);
      setDone(true);
      onUploaded?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : m.sendError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="petal-sm border border-rose/40 bg-rose/5 p-5">
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div key="done" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={transition.petal}>
            <p className="font-display text-xl">{m.doneTitle}</p>
            <p className="mt-2 text-small leading-relaxed text-ash">
              {m.doneText}
            </p>
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={transition.petal} className="space-y-4">
            <div>
              <p className="font-display text-xl">{m.title}</p>
              <p className="mt-1 text-small text-ash">
                {m.intro}
              </p>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-small text-ash">{m.document}</span>
              <select value={docType} onChange={(e) => setDocType(e.target.value as DocumentType)} className={field}>
                <option value="CNI_NATIONAL_ID">{m.docTypes.CNI_NATIONAL_ID}</option>
                <option value="INTERNATIONAL_PASSPORT">{m.docTypes.INTERNATIONAL_PASSPORT}</option>
                <option value="DRIVERS_LICENSE">{m.docTypes.DRIVERS_LICENSE}</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-small text-ash">{m.dob}</span>
              <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} className={field} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-small text-ash">{m.photo}</span>
              <input
                type="file"
                accept="image/*,application/pdf"
                capture="environment"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-small text-ash file:mr-4 file:rounded-full file:border-0 file:bg-magenta file:px-4 file:py-2 file:text-pearl"
              />
            </label>
            {error ? <ErrorNote message={error} /> : null}
            <Button onClick={upload} disabled={!file || !dob || busy}>
              {busy ? m.sending : m.send}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
