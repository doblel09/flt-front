"use client";

import { useRouter } from "next/navigation";
import { EquipmentConfirmStep } from "@/components/equipment/EquipmentConfirmStep";
import { StepHeader } from "@/components/repair/StepHeader";
import { LinkButton } from "@/components/ui/LinkButton";

/** Paso 4 de 4 de la compra de equipos: Revisa y envía (021). */
export function EquipmentConfirmPage() {
  const router = useRouter();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StepHeader testId="confirmar" step={4} back={<LinkButton testId="confirmar-volver" onClick={() => router.back()}>Volver</LinkButton>} />
      <EquipmentConfirmStep />
    </main>
  );
}
