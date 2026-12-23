"use client";

import { useRouter } from "next/navigation";
import { LocationStep } from "@/components/location/LocationStep";
import { LinkButton } from "@/components/ui/LinkButton";

/**
 * Paso 2 de 4 del formulario de reparación (009). Los demás pasos llegan con la solicitud (012):
 * allí «Continuar» guardará esto y abrirá el calendario.
 */
export function LocationPage() {
  const router = useRouter();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <header className="-mx-5 border-b border-borde bg-white">
        <div className="flex items-center justify-between px-5 py-3">
          <LinkButton testId="ubicacion-volver" onClick={() => router.back()}>
            Volver
          </LinkButton>
          <span data-testid="ubicacion-paso" className="text-gris">
            Paso 2 de 4
          </span>
        </div>
        <div className="h-1 bg-borde" aria-hidden="true">
          <div className="h-full w-1/2 bg-azul" />
        </div>
      </header>
      <LocationStep onContinue={() => {}} />
    </main>
  );
}
