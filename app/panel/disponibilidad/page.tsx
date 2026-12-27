import { Suspense } from "react";
import { AvailabilityRoute } from "@/components/availability/AvailabilityRoute";

// Disponibilidad (008, 024): cada área publica sus horas y, en electrónicos, cada punto de recogida las suyas. El servidor exige el permiso de cada una.
export default function AvailabilityPage() {
  return (
    <Suspense>
      <AvailabilityRoute />
    </Suspense>
  );
}
