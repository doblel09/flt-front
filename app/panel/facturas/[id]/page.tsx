import { Suspense } from "react";
import { AreaGate } from "@/components/auth/AreaGate";
import { InvoiceDetailPage } from "./InvoiceDetailPage";

export default function Page() {
  return (
    <AreaGate area={["intercom", "electronics"]}>
      <Suspense>
        <InvoiceDetailPage />
      </Suspense>
    </AreaGate>
  );
}
