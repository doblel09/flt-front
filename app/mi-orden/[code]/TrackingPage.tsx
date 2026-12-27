"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { OrderTracking } from "@/components/tracking/OrderTracking";

/** Mi orden (013): se abre con el enlace privado del correo, `/mi-orden/{código}`. */
export function TrackingPage() {
  const { code } = useParams<{ code: string }>();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <header className="-mx-5 border-b border-borde bg-white px-5 py-3">
        <Link data-testid="orden-volver" href="/" className="py-1 font-medium text-azul underline">
          Volver
        </Link>
      </header>
      <OrderTracking code={code} />
    </main>
  );
}
