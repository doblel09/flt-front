"use client";

import type { ReactNode } from "react";
import { SiteShell } from "@/components/site/SiteShell";
import { EQUIPMENT_STORAGE_KEY, RepairDraftProvider } from "@/lib/repair/draft";

// Dirección, hora y revisión de la compra de equipos (021) comparten su borrador, que no se mezcla con el de una reparación.
export default function BuyLayout({ children }: { children: ReactNode }) {
  return (
    <SiteShell>
      <RepairDraftProvider storageKey={EQUIPMENT_STORAGE_KEY}>{children}</RepairDraftProvider>
    </SiteShell>
  );
}
