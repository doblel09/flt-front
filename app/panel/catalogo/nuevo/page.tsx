import { Suspense } from "react";
import { AreaGate } from "@/components/auth/AreaGate";
import { NewProductPage } from "./NewProductPage";

export default function Page() {
  return (
    <AreaGate area={["intercom", "electronics"]}>
      <Suspense>
        <NewProductPage />
      </Suspense>
    </AreaGate>
  );
}
