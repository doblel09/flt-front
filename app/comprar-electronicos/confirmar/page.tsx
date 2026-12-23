import { StoreConfirmation } from "@/components/store/StoreConfirmation";
import { StoreHeader } from "@/components/store/StoreHeader";
import Link from "next/link";

/** Orden recibida (025). */
export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pb-10">
      <StoreHeader back={<Link data-testid="confirmacion-volver" href="/electronicos" className="py-1 font-medium text-azul underline">Volver a la tienda</Link>} />
      <StoreConfirmation />
    </main>
  );
}
