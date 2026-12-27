"use client";

import { useRouter } from "next/navigation";
import { LocationStep } from "@/components/location/LocationStep";
import { StepHeader } from "@/components/repair/StepHeader";
import { LinkButton } from "@/components/ui/LinkButton";
import { useRepairDraft } from "@/lib/repair/draft";

/**
 * Paso 2 de 4 del formulario de reparación (009). «Continuar» guarda dirección, ciudad, referencias y punto en el borrador
 * y abre el paso 3 con el punto en la dirección (010). Si el punto cambió, la hora apartada antes ya no sirve.
 */
export function LocationPage() {
  const router = useRouter();
  const { draft, update, ready } = useRepairDraft();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StepHeader testId="ubicacion" step={2} back={<LinkButton testId="ubicacion-volver" onClick={() => router.back()}>Volver</LinkButton>} />
      {ready ? (
        <LocationStep
          initial={draft.location}
          onContinue={(l) => {
            const moved = !draft.location || draft.location.latitude !== l.latitude || draft.location.longitude !== l.longitude;
            update({ location: l, ...(moved ? { appointment: null } : {}) });
            router.push(`/reparar/cita?lat=${l.latitude}&lon=${l.longitude}`);
          }}
        />
      ) : null}
    </main>
  );
}
