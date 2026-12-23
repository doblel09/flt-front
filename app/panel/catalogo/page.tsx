import { Suspense } from "react";
import { AreaGate } from "@/components/auth/AreaGate";
import { CatalogPanel } from "@/components/catalog/CatalogPanel";

// Catálogo del panel (019 intercomunicación, 023 electrónicos): el servidor exige el permiso de cada área.
export default function PanelCatalogPage() {
  return (
    <AreaGate area={["intercom", "electronics"]}>
      <Suspense>
        <CatalogPanel />
      </Suspense>
    </AreaGate>
  );
}
