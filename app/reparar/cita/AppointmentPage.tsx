"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AppointmentStep } from "@/components/appointment/AppointmentStep";
import { StepHeader } from "@/components/repair/StepHeader";
import { LinkButton } from "@/components/ui/LinkButton";
import { useRepairDraft } from "@/lib/repair/draft";

/**
 * Paso 3 de 4 del formulario de reparación (010). El punto llega en la dirección (?lat=&lon=) desde el paso de ubicación
 * o, si falta, del borrador. «Continuar» guarda la hora apartada y abre «Revisa y envía» (012).
 */
export function AppointmentPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { draft, update, ready } = useRepairDraft();
  const fromUrl = params.has("lat") && params.has("lon") ? { latitude: Number(params.get("lat")), longitude: Number(params.get("lon")) } : null;
  const point = fromUrl ?? draft.location;
  const valid = point !== null && Number.isFinite(point.latitude) && Number.isFinite(point.longitude);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StepHeader testId="cita" step={3} back={<LinkButton testId="cita-volver" onClick={() => router.back()}>Volver</LinkButton>} />
      {!ready ? null : valid ? (
        <AppointmentStep
          latitude={point.latitude}
          longitude={point.longitude}
          city={draft.location?.city}
          onContinue={(choice) => {
            update({ appointment: choice });
            router.push("/reparar/confirmar");
          }}
        />
      ) : (
        <p data-testid="cita-sin-ubicacion" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
          Primero marca dónde es la visita. <a href="/reparar/ubicacion" className="font-semibold text-azul underline">Ir a la ubicación</a>
        </p>
      )}
    </main>
  );
}
