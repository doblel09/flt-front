"use client";

import { useState } from "react";
import { TransferAccountsList } from "@/components/store/TransferAccountsList";
import { ProofCard } from "@/components/tracking/ProofCard";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, cancelAppointment } from "@/lib/api/client";
import type { TrackingDto } from "@/lib/api/types";
import { timeLabel } from "@/lib/availability/blocks";
import { appointmentText } from "@/lib/repair/appointmentText";
import { momentText } from "@/lib/tracking/moment";
import { pesos } from "@/lib/visits/money";

const GENERIC = "No pudimos cancelar tu orden. Intenta de nuevo.";

/**
 * Mi orden de una compra de electrónicos (025): el punto y la hora de recogida, los productos, el total y, si paga por transferencia,
 * las cuentas. No hay cita ni dirección. Se cancela hasta 6 horas antes de la hora de recogida (con la existencia devuelta).
 */
export function StoreTracking({ code, order, onUpdated, onStale }: { code: string; order: TrackingDto; onUpdated: (order: TrackingDto) => void; onStale: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickup = order.pickup ?? null;
  const pending = order.status === "Pending";
  const cancelled = order.status === "Cancelled";
  const closed = order.status === "Closed";
  const whatsAppHref = order.whatsApp ? `https://wa.me/${order.whatsApp.replace(/\D/g, "")}` : null;
  const accounts = order.transferAccounts?.accounts ?? [];

  const headline = cancelled
    ? { title: "Tu orden se canceló", message: "Los productos volvieron a la tienda. Si aún los quieres, puedes ordenar de nuevo." }
    : closed
      ? { title: "Tu orden fue entregada", message: "Gracias por confiar en FLT Technologies." }
      : { title: "Tu orden espera que la recojas", message: pickup ? `Recógela el ${appointmentText(pickup.date, pickup.start).toLowerCase()}.` : "Te esperamos en el punto de recogida." };

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      onUpdated(await cancelAppointment(code));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
      // Si el plazo pasó o la orden cambió, se vuelve a leer para mostrar lo vigente.
      if (e instanceof ApiError && ["CANCELACION_FUERA_DE_PLAZO", "ESTADO_INVALIDO"].includes(e.code)) onStale();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p data-testid="orden-numero" className="text-lg text-gris">
          Orden {order.number}
        </p>
        <h1 data-testid="orden-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro">
          {headline.title}
        </h1>
        <p data-testid="orden-mensaje" className="mt-2 text-lg">
          {headline.message}
        </p>
      </div>

      <section className="rounded-xl border border-borde bg-white p-5">
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Avance</h2>
        <ol className="mt-4 flex flex-col">
          <Step id="recibida" done title="Orden recibida" note={momentText(order.createdAt)} />
          <Step id="recogida" done={closed} title="Recogida" note={cancelled ? "La orden se canceló" : closed ? "Entregada" : "Pendiente de recoger"} last />
        </ol>
      </section>

      <section className="rounded-xl border border-borde bg-white p-5">
        <dl className="flex flex-col">
          <div data-testid="orden-servicio" className="border-b border-borde pb-3">
            <dt className="text-gris">Servicio</dt>
            <dd className="text-lg">{order.service}</dd>
          </div>
          {pickup ? (
            <div data-testid="orden-recogida" className="border-b border-borde py-3">
              <dt className="text-gris">Punto de recogida</dt>
              <dd className="break-words text-lg">
                <span data-testid="orden-punto" className="block font-semibold">{pickup.pointName}</span>
                <span data-testid="orden-punto-direccion" className="block text-gris">{pickup.pointAddress}</span>
                <span data-testid="orden-hora-recogida" className="mt-1 block">
                  {appointmentText(pickup.date, pickup.start)} a {timeLabel(pickup.end)}
                </span>
              </dd>
            </div>
          ) : null}
          {order.lines && order.lines.length > 0 ? (
            <div className="border-b border-borde py-3">
              <dt className="text-gris">Productos</dt>
              <dd>
                <ul className="mt-1 flex flex-col gap-2">
                  {order.lines.map((l, i) => (
                    <li key={`${l.name}-${i}`} data-testid={`orden-linea-${i}`} className="flex items-baseline justify-between gap-4">
                      <span className="min-w-0 break-words text-lg">
                        {l.name} <span className="text-gris">{l.quantity} × {pesos(l.unitPrice)}</span>
                      </span>
                      <span className="font-semibold">{pesos(l.subtotal)}</span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ) : null}
          <div data-testid="orden-pago" className="border-b border-borde py-3">
            <dt className="text-gris">Pago</dt>
            <dd className="text-lg">{order.paymentMethod === "Transfer" ? "Transferencia" : "Efectivo, al recoger"}</dd>
          </div>
          {order.total !== null ? (
            <div data-testid="orden-total" className="flex items-baseline justify-between pt-3">
              <dt className="font-semibold">Total</dt>
              <dd className="text-xl font-bold">{pesos(order.total)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      {pending && order.paymentMethod === "Transfer" && accounts.length > 0 ? (
        <section className="rounded-xl border border-borde bg-white p-5">
          <TransferAccountsList prefix="orden" accounts={accounts} />
        </section>
      ) : null}

      {order.proof ? <ProofCard code={code} proof={order.proof} onUpdated={onUpdated} /> : null}

      {pending ? (
        <section className="flex flex-col items-start gap-2">
          {order.canCancel ? (
            <>
              {error ? <ErrorMessage testId="orden-accion-error">{error}</ErrorMessage> : null}
              {confirming ? (
                <div className="flex flex-col gap-3" role="alertdialog" aria-label="Confirmar la cancelación">
                  <p className="font-semibold text-azul-oscuro">¿Seguro que quieres cancelar la orden?</p>
                  <div className="flex flex-wrap gap-3">
                    <Button testId="orden-cancelar-confirmar" loading={busy} onClick={() => void cancel()}>
                      Sí, cancelar la orden
                    </Button>
                    <Button testId="orden-cancelar-volver" variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
                      No, mantenerla
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="orden-cancelar"
                  onClick={() => setConfirming(true)}
                  className="min-h-11 py-1 text-lg font-semibold text-rojo underline focus-visible:outline-2 focus-visible:outline-azul"
                >
                  Cancelar la orden
                </button>
              )}
              <p data-testid="orden-cancelar-ayuda" className="text-gris">
                Puedes cancelar hasta 6 horas antes de la hora de recogida.
              </p>
            </>
          ) : (
            <>
              {error ? <ErrorMessage testId="orden-accion-error">{error}</ErrorMessage> : null}
              <p data-testid="orden-cancelar-ayuda" className="text-gris">
                Ya no puedes cancelar desde aquí: faltan menos de 6 horas para la recogida. Escríbenos por WhatsApp.
              </p>
              {whatsAppHref ? (
                <a
                  data-testid="orden-whatsapp"
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center rounded-md border border-azul bg-white px-5 font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-azul"
                >
                  Escribir por WhatsApp
                </a>
              ) : null}
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}

function Step({ id, done, title, note, last = false }: { id: string; done: boolean; title: string; note: string; last?: boolean }) {
  return (
    <li data-testid={`orden-paso-${id}`} data-done={done} className="flex gap-4">
      <div className="flex flex-col items-center">
        <span className={`mt-1 size-5 shrink-0 rounded-full border-2 ${done ? "border-verde bg-verde" : "border-gris bg-white"}`} aria-hidden="true" />
        {last ? null : <span className="my-1 w-0.5 grow bg-borde" aria-hidden="true" />}
      </div>
      <div className={last ? "" : "pb-5"}>
        <p className="font-semibold text-azul-oscuro">{title}</p>
        <p className="text-gris">{note}</p>
      </div>
    </li>
  );
}
