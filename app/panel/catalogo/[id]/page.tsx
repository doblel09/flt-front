import { Suspense } from "react";
import { AreaGate } from "@/components/auth/AreaGate";
import { EditProductPage } from "./EditProductPage";

export default function Page() {
  return (
    <AreaGate area="intercom">
      <Suspense>
        <EditProductPage />
      </Suspense>
    </AreaGate>
  );
}
