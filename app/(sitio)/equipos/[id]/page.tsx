import { Suspense } from "react";
import { EquipmentDetailPage } from "./EquipmentDetailPage";

export default function Page() {
  return (
    <Suspense>
      <EquipmentDetailPage />
    </Suspense>
  );
}
