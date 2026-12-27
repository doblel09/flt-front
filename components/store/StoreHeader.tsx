import type { ReactNode } from "react";

/** El encabezado de la compra de electrónicos: solo «Volver» (el diseño recogida no lleva pasos). */
export function StoreHeader({ back }: { back: ReactNode }) {
  return (
    <header className="-mx-5 border-b border-borde bg-white">
      <div className="flex items-center justify-between px-5 py-3">{back}</div>
    </header>
  );
}
