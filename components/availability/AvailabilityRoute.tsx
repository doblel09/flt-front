"use client";

import { useSearchParams } from "next/navigation";
import { AvailabilityView } from "./AvailabilityView";

/** Lee ?punto= (el botón «Publicar horas» de Puntos de recogida) y abre la disponibilidad de ese punto. */
export function AvailabilityRoute() {
  const params = useSearchParams();
  return <AvailabilityView initialPointId={params.get("punto")} />;
}
