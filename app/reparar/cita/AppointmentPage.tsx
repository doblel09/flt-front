"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AppointmentStep } from "@/components/appointment/AppointmentStep";
import { LinkButton } from "@/components/ui/LinkButton";

/**
 * Paso 3 de 4 del formulario de reparación (010). El punto llega en la dirección (?lat=&lon=) desde el paso de ubicación.
 * Los demás pasos llegan con la solicitud (012): allí «Continuar» guardará la hora apartada y abrirá «Revisar y enviar».
 */
export function AppointmentPage() {
  const router = useRouter();
  const params = useSearchParams();
  const latitude = Number(params.get("lat"));
  const longitude = Number(params.get("lon"));
  const valid = params.has("lat") && params.has("lon") && Number.isFinite(latitude) && Number.isFinite(longitude);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <header className="-mx-5 border-b border-borde bg-white">
        <div className="flex items-center justify-between px-5 py-3">
          <LinkButton testId="cita-volver" onClick={() => router.back()}>
            Volver
          </LinkButton>
          <span data-testid="cita-paso" className="text-gris">
            Paso 3 de 4
          </span>
        </div>
        <div className="h-1 bg-borde" aria-hidden="true">
          <div className="h-full w-3/4 bg-azul" />
        </div>
      </header>
      {valid ? (
        <AppointmentStep latitude={latitude} longitude={longitude} onContinue={() => {}} />
      ) : (
        <p data-testid="cita-sin-ubicacion" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
          Primero marca dónde es la visita. <a href="/reparar/ubicacion" className="font-semibold text-azul underline">Ir a la ubicación</a>
        </p>
      )}
    </main>
  );
}
