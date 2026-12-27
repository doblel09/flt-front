import Link from "next/link";

/** Los pasos de la compra necesitan equipos en el carrito. */
export function EmptyCart({ testId }: { testId: string }) {
  return (
    <section data-testid={testId} className="flex flex-col items-start gap-3 rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
      <p>Tu carrito está vacío.</p>
      <Link href="/equipos" className="font-semibold text-azul underline">
        Ver los equipos
      </Link>
    </section>
  );
}
