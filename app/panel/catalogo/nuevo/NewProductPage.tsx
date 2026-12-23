"use client";

import { useRouter } from "next/navigation";
import { ProductForm } from "@/components/catalog/ProductForm";

/** Next conserva la pantalla anterior oculta: sin la llave, «Agregar producto» volvería a mostrar lo escrito la vez pasada. */
export function NewProductPage() {
  const { bfcacheId } = useRouter();
  return <ProductForm key={bfcacheId} />;
}
