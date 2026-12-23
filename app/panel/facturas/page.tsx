import { AreaGate } from "@/components/auth/AreaGate";
import { InvoicesView } from "@/components/invoices/InvoicesView";

// Facturas (015): el servidor exige el permiso del área de intercomunicación.
export default function InvoicesPage() {
  return (
    <AreaGate area="intercom">
      <InvoicesView />
    </AreaGate>
  );
}
