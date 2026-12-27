import type { ReactNode } from "react";
import { SiteShell } from "@/components/site/SiteShell";
import { RepairDraftProvider } from "@/lib/repair/draft";

// Los 4 pasos comparten lo que el cliente va llenando, dentro del encabezado y el pie del sitio (017).
export default function RepairLayout({ children }: { children: ReactNode }) {
  return (
    <SiteShell>
      <RepairDraftProvider>{children}</RepairDraftProvider>
    </SiteShell>
  );
}
