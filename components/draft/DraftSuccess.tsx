"use client";

import Link from "next/link";
import { ContactNote, OrderLinkBox } from "@/components/repair/OrderLinkBox";
import type { DraftCompletedDto, DraftType } from "@/lib/api/types";
import { pesos } from "@/lib/visits/money";

/** Orden creada (BOR-05, diseños completar-borrador-exito): número, aviso, enlace privado de la orden con «Copiar enlace». Un segundo envío muestra esta misma pantalla. */
export function DraftSuccess({ type, order, withHold, phone, email, method }: { type: DraftType; order: DraftCompletedDto; withHold: boolean; phone: string; email: string | null; method: "Cash" | "Transfer" }) {
  const message =
    type === "Electronics"
      ? "Tu recogida está pendiente. Te escribiremos cuando la aprobemos."
      : withHold
        ? "Tu cita está pendiente. Te escribiremos cuando la aprobemos."
        : "Tu orden está pendiente. Te escribiremos para coordinar la visita.";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-5 py-6">
      <section data-testid="completar-listo" className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-6">
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Tu orden fue creada</h1>
        <p data-testid="completar-orden" className="text-xl font-bold text-azul-oscuro">Orden {order.number}</p>
        <p className="text-gris">{message}</p>
        <ContactNote prefix="completar" email={email} phone={phone} />
        {order.total !== null && type !== "Installation" ? (
          <p data-testid="completar-listo-total" className="text-gris">
            {type === "Electronics" ? (method === "Cash" ? "Pagas en efectivo al recoger: " : "Pagas por transferencia al recoger: ") : "Pagas después de recibir la visita: "}
            <strong className="text-azul-oscuro">{pesos(order.total)}</strong>
          </p>
        ) : null}
        {order.total !== null && type === "Installation" ? (
          <p data-testid="completar-listo-total" className="text-gris">
            Total del pedido: <strong className="text-azul-oscuro">{pesos(order.total)}</strong>. Después de aprobarlo acordamos contigo un pago inicial.
          </p>
        ) : null}
        <OrderLinkBox prefix="completar" trackingCode={order.trackingCode} />
        <Link data-testid="completar-ver-orden" href={`/mi-orden/${order.trackingCode}`} className="flex min-h-12 items-center justify-center rounded-md border border-azul bg-white font-semibold text-azul">
          Ver mi orden
        </Link>
        <p data-testid="completar-enlace-usado" className="text-gris">El enlace del chat ya no se puede usar.</p>
      </section>
    </main>
  );
}
