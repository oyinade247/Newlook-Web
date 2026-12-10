"use client";

import { useParams } from "next/navigation";

import { RequireAccess } from "@/components/admin/AdminShell";
import { Designer } from "@/components/admin/academy/certificates/Designer";

export default function CertificateDesignerPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireAccess requires="ACADEMY_VIEW">
      <Designer id={id} />
    </RequireAccess>
  );
}
