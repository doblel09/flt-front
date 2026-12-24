"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { EmptyCart } from "@/app/comprar/EmptyCart";
import { AppointmentStep } from "@/components/appointment/AppointmentStep";
import { StepHeader } from "@/components/repair/StepHeader";
import { LinkButton } from "@/components/ui/LinkButton";
import { cartSignature, useCart } from "@/lib/cart/cart";
import { useRepairDraft } from "@/lib/repair/draft";

/**
 * Paso 3 de 4 de la compra de equipos (021): las horas duran lo que la instalación del carrito necesita (la duración la calcula el servidor).
 * Se guarda con qué carrito se apartó la hora: si luego cambia, la revisión pide elegirla otra vez.
 */
export function EquipmentAppointmentPage() {
  const router = useRouter();
  const params = useSearchParams();
  const lines = useCart("equipment");
  const { draft, update, ready } = useRepairDraft();
  const signature = cartSignature(lines);
  // Mismo contenido, misma lista: el paso no vuelve a pedir las horas en cada dibujo.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- la firma resume `lines`
  const items = useMemo(() => lines.map((l) => ({ productId: l.id, quantity: l.quantity })), [signature]);
  const fromUrl = params.has("lat") && params.has("lon") ? { latitude: Number(params.get("lat")), longitude: Number(params.get("lon")) } : null;
  const point = fromUrl ?? draft.location;
  const valid = point !== null && Number.isFinite(point.latitude) && Number.isFinite(point.longitude);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StepHeader testId="cita" step={3} back={<LinkButton testId="cita-volver" onClick={() => router.back()}>Volver</LinkButton>} />
      {!ready ? null : lines.length === 0 ? (
        <EmptyCart testId="cita-carrito-vacio" />
      ) : valid ? (
        <AppointmentStep
          latitude={point.latitude}
          longitude={point.longitude}
          city={draft.location?.city}
          items={items}
          kind="equipment"
          locationHref="/comprar/ubicacion"
          onContinue={(choice) => {
            update({ appointment: choice, cartSignature: signature });
            router.push("/comprar/confirmar");
          }}
        />
      ) : (
        <p data-testid="cita-sin-ubicacion" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
          Primero marca dónde es la instalación. <Link href="/comprar/ubicacion" className="font-semibold text-azul underline">Ir a la ubicación</Link>
        </p>
      )}
    </main>
  );
}
