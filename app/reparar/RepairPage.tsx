"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EquipmentStep } from "@/components/repair/EquipmentStep";
import { StepHeader } from "@/components/repair/StepHeader";

/** Paso 1 de 4: ¿Qué le pasa a tu equipo? (012). */
export function RepairPage() {
  const router = useRouter();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StepHeader testId="reparar" step={1} back={<Link data-testid="reparar-volver" href="/" className="py-1 font-medium text-azul underline">Volver</Link>} />
      <EquipmentStep onContinue={() => router.push("/reparar/ubicacion")} />
    </main>
  );
}
