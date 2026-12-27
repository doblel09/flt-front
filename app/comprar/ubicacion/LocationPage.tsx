"use client";

import { useRouter } from "next/navigation";
import { EmptyCart } from "@/app/comprar/EmptyCart";
import { LocationStep } from "@/components/location/LocationStep";
import { StepHeader } from "@/components/repair/StepHeader";
import { LinkButton } from "@/components/ui/LinkButton";
import { useCart } from "@/lib/cart/cart";
import { useRepairDraft } from "@/lib/repair/draft";

/**
 * Paso 2 de 4 de la compra de equipos (021): la misma dirección y ubicación de la reparación. «Continuar» guarda el punto
 * en el borrador de la compra y abre las horas; si el punto cambió, la hora apartada antes ya no sirve.
 */
export function EquipmentLocationPage() {
  const router = useRouter();
  const lines = useCart("equipment");
  const { draft, update, ready } = useRepairDraft();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StepHeader testId="ubicacion" step={2} back={<LinkButton testId="ubicacion-volver" onClick={() => router.back()}>Volver</LinkButton>} />
      {!ready ? null : lines.length === 0 ? (
        <EmptyCart testId="ubicacion-carrito-vacio" />
      ) : (
        <LocationStep
          purpose="Equipment"
          initial={draft.location}
          onContinue={(l) => {
            const moved = !draft.location || draft.location.latitude !== l.latitude || draft.location.longitude !== l.longitude;
            update({ location: l, ...(moved ? { appointment: null } : {}) });
            router.push(`/comprar/cita?lat=${l.latitude}&lon=${l.longitude}`);
          }}
        />
      )}
    </main>
  );
}
