import { Suspense } from "react";
import { AreaGate } from "@/components/auth/AreaGate";
import { NewInvoicePage } from "./NewInvoicePage";

export default function Page() {
  return (
    <AreaGate area="intercom">
      <Suspense>
        <NewInvoicePage />
      </Suspense>
    </AreaGate>
  );
}
