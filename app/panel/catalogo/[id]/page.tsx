import { Suspense } from "react";
import { AreaGate } from "@/components/auth/AreaGate";
import { EditProductPage } from "./EditProductPage";

// El servidor decide si el rol puede con el área del producto; aquí basta con alguna.
export default function Page() {
  return (
    <AreaGate area={["intercom", "electronics"]}>
      <Suspense>
        <EditProductPage />
      </Suspense>
    </AreaGate>
  );
}
