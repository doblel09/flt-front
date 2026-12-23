import { AreaGate } from "@/components/auth/AreaGate";
import { InvoicesView } from "@/components/invoices/InvoicesView";

// Facturas (015, 020): el servidor exige el área del tipo de cada factura; aquí basta tener alguna.
export default function InvoicesPage() {
  return (
    <AreaGate area={["intercom", "electronics"]}>
      <InvoicesView />
    </AreaGate>
  );
}
