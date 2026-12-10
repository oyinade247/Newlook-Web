"use client";

import { RequireAccess } from "@/components/admin/AdminShell";
import { TemplateList } from "@/components/admin/academy/certificates/TemplateList";

export default function CertificatesPage() {
  return (
    <RequireAccess requires="ACADEMY_VIEW">
      <TemplateList />
    </RequireAccess>
  );
}
