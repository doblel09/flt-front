import { Suspense } from "react";
import { AreaGate } from "@/components/auth/AreaGate";
import { InvoiceDetailPage } from "./InvoiceDetailPage";

export default function Page() {
  return (
    <AreaGate area="intercom">
      <Suspense>
        <InvoiceDetailPage />
      </Suspense>
    </AreaGate>
  );
}
