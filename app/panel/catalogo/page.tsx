import { AreaGate } from "@/components/auth/AreaGate";
import { ProductsPanelView } from "@/components/catalog/ProductsPanelView";

// Catálogo de intercomunicación (019): el servidor exige el permiso del área.
export default function PanelCatalogPage() {
  return (
    <AreaGate area="intercom">
      <ProductsPanelView />
    </AreaGate>
  );
}
