import { Suspense } from "react";
import { AppointmentPage } from "./AppointmentPage";

export default function Page() {
  return (
    <Suspense>
      <AppointmentPage />
    </Suspense>
  );
}
