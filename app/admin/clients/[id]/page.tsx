"use client";

import { useParams } from "next/navigation";

import { RequireAccess } from "@/components/admin/AdminShell";
import { ClientProfile } from "@/components/admin/clients/ClientProfile";

export default function ClientProfilePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireAccess requires="CAN_CREATE_CUSTOMER_BOOKING">
      <ClientProfile id={id} />
    </RequireAccess>
  );
}
