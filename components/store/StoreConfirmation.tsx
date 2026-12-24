"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { appointmentText } from "@/lib/repair/appointmentText";
import { timeLabel } from "@/lib/availability/blocks";
import { momentText } from "@/lib/tracking/moment";
import { readStoreResult } from "@/lib/store/result";
import { pesos } from "@/lib/visits/money";
import type { StoreResult } from "@/lib/store/result";
import { ContactNote, OrderLinkBox } from "@/components/repair/OrderLinkBox";
import { TransferAccountsList } from "./TransferAccountsList";

/**
 * Orden recibida (025): número, punto y hora de recogida, total y, si eligió transferencia, las cuentas donde pagar (TIE-02).
 * Lee la orden que dejó la pantalla anterior; sin ella no hay nada que confirmar.
 */
export function StoreConfirmation() {
  const [order, setOrder] = useState<StoreResult | null | undefined>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage solo existe en el navegador
    setOrder(readStoreResult());
  }, []);

  if (order === undefined) return null;

  if (order === null)
    return (
      <section data-testid="confirmacion-vacia" className="flex flex-col items-start gap-3 rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
        <p>No hay una orden reciente que mostrar.</p>
        <Link data-testid="confirmacion-catalogo" href="/electronicos" className="font-semibold text-azul underline">
          Ver los electrónicos
        </Link>
      </section>
    );

  const { pickup } = order;
  return (
    <section data-testid="confirmacion-listo" className="flex flex-col gap-4 rounded-xl border border-borde bg-white p-6">
      <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Recibimos tu orden</h1>
      <p data-testid="confirmacion-orden" className="text-xl font-bold text-azul-oscuro">
        Orden {order.number}
      </p>
      <div data-testid="confirmacion-recogida" className="rounded-lg bg-azul-claro p-4">
        <p className="text-gris">Recógela en</p>
        <p data-testid="confirmacion-punto" className="break-words font-semibold text-azul-oscuro">{pickup.pointName}</p>
        <p data-testid="confirmacion-direccion" className="break-words text-gris">{pickup.pointAddress}</p>
        <p data-testid="confirmacion-hora" className="mt-2 font-semibold text-azul-oscuro">
          {appointmentText(pickup.date, pickup.start)} a {timeLabel(pickup.end)}
        </p>
      </div>
      <ul className="flex flex-col">
        {order.lines.map((l, i) => (
          <li key={`${l.name}-${i}`} data-testid={`confirmacion-linea-${i}`} className="flex items-baseline justify-between gap-4 border-b border-borde py-2">
            <span className="min-w-0 break-words">
              {l.name} <span className="text-gris">{l.quantity} × {pesos(l.unitPrice)}</span>
            </span>
            <span className="font-semibold">{pesos(l.subtotal)}</span>
          </li>
        ))}
      </ul>
      <p data-testid="confirmacion-total" className="flex justify-between text-xl font-bold text-azul-oscuro">
        <span>Total</span>
        <span>{pesos(order.total)}</span>
      </p>
      {order.paymentMethod === "Transfer" && order.transferAccounts ? (
        <TransferAccountsList prefix="confirmacion" accounts={order.transferAccounts.accounts} />
      ) : (
        <p data-testid="confirmacion-pago" className="text-gris">Pagas en efectivo al recoger.</p>
      )}
      <p data-testid="confirmacion-plazo" className="text-ocre">
        Si no la recoges, la orden se cancela el {momentText(order.releaseAt).toLowerCase()}, 48 horas después de la hora elegida.
      </p>
      {order.contact ? <ContactNote prefix="confirmacion" email={order.contact.email} phone={order.contact.phone} /> : null}
      <OrderLinkBox prefix="confirmacion" trackingCode={order.trackingCode} />
      <Link data-testid="confirmacion-ver-orden" href={`/mi-orden/${order.trackingCode}`} className="flex min-h-12 items-center justify-center rounded-md border border-azul bg-white font-semibold text-azul">
        Ver mi orden
      </Link>
    </section>
  );
}
