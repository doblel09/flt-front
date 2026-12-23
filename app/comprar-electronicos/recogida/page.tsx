"use client";

import { useRouter } from "next/navigation";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StorePickupStep } from "@/components/store/StorePickupStep";
import { LinkButton } from "@/components/ui/LinkButton";

/** Recoge tu orden (025): punto, hora, datos y pago de la compra de electrónicos. */
export default function Page() {
  const router = useRouter();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StoreHeader back={<LinkButton testId="recogida-volver" onClick={() => router.back()}>Volver</LinkButton>} />
      <StorePickupStep />
    </main>
  );
}
