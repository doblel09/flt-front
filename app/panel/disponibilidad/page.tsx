import { AvailabilityView } from "@/components/availability/AvailabilityView";

// Disponibilidad (008): cada área publica sus horas. Quien no tiene ningún área no ve nada; el servidor exige el permiso de cada una.
export default function AvailabilityPage() {
  return <AvailabilityView />;
}
