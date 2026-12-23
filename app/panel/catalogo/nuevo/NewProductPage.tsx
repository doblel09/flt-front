"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AreaGate } from "@/components/auth/AreaGate";
import { ProductForm } from "@/components/catalog/ProductForm";

/** Next conserva la pantalla anterior oculta: sin la llave, «Agregar producto» volvería a mostrar lo escrito la vez pasada. */
export function NewProductPage() {
  const { bfcacheId } = useRouter();
  const electronics = useSearchParams().get("area") === "electronicos";
  return (
    <AreaGate area={electronics ? "electronics" : "intercom"}>
      <ProductForm key={`${bfcacheId}-${electronics}`} area={electronics ? "Electronics" : "Intercom"} />
    </AreaGate>
  );
}
