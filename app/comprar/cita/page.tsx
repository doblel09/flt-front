import { Suspense } from "react";
import { EquipmentAppointmentPage } from "./AppointmentPage";

export default function Page() {
  return (
    <Suspense>
      <EquipmentAppointmentPage />
    </Suspense>
  );
}
