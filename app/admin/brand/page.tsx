"use client";

import { RequireAccess } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/kit";
import { BrandingPanel } from "@/components/admin/setup/BrandingPanel";
import { PhotosPanel } from "@/components/admin/setup/PhotosPanel";
import { ServiceReelPanel } from "@/components/admin/setup/ServiceReelPanel";
import { useAdminT } from "@/lib/i18n/admin/client";

export default function BrandPage() {
  const { a } = useAdminT();
  return (
    <RequireAccess requires="ADMIN">
      <PageHeader title={a.brand.page.title} description={a.brand.page.description} />
      <div className="space-y-6">
        <BrandingPanel />
        <PhotosPanel />
        <ServiceReelPanel />
      </div>
    </RequireAccess>
  );
}
