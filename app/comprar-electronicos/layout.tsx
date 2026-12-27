"use client";

import type { ReactNode } from "react";
import { SiteShell } from "@/components/site/SiteShell";
import { RepairDraftProvider, STORE_STORAGE_KEY } from "@/lib/repair/draft";

// Lo que el cliente escribe al recoger electrónicos (025) tiene su propio borrador: no se mezcla con el de equipos ni el de reparaciones.
export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <SiteShell>
      <RepairDraftProvider storageKey={STORE_STORAGE_KEY}>{children}</RepairDraftProvider>
    </SiteShell>
  );
}
