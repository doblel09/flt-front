"use client";

import { useEffect, useState } from "react";
import { ProofCard } from "@/components/tracking/ProofCard";
import { StoreTracking } from "@/components/tracking/StoreTracking";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, cancelAppointment, getTracking, respondToProposal } from "@/lib/api/client";
import type { TrackingDto } from "@/lib/api/types";
import { appointmentText } from "@/lib/repair/appointmentText";
import { momentText } from "@/lib/tracking/moment";
import { pesos } from "@/lib/visits/money";

type State = { kind: "loading" } | { kind: "notFound"; message: string } | { kind: "error"; message: string } | { kind: "ready"; order: TrackingDto };

const GENERIC = "No pudimos abrir tu orden. Intenta de nuevo.";

/** «miércoles 23 a las 11:00 a. m.», para la frase «No podemos llegar el…». */
function requestedText(date: string, start: string): string {
  const [text, time] = appointmentText(date, start).split(", ");
  return `${text.charAt(0).toLowerCase()}${text.slice(1)} a las ${time}`;
}

/** Mi orden (013 y 014, diseños mi-orden y mi-orden-hora-propuesta): el estado de la solicitud con el enlace privado. Nunca muestra notas internas. */
export function OrderTracking({ code }: { code: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getTracking(code).then(
      (order) => {
        if (!cancelled) setState({ kind: "ready", order });
      },
      (e: unknown) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.code === "ORDEN_NO_ENCONTRADA") setState({ kind: "notFound", message: e.message });
        else setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [code, attempt]);

  const act = async (run: () => Promise<TrackingDto>) => {
    setBusy(true);
    setActionError(null);
    try {
      const order = await run();
      setConfirmingCancel(false);
      setState({ kind: "ready", order });
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : GENERIC);
      setConfirmingCancel(false);
      // Si el servidor dice que ya no corresponde (plazo, vencimiento), se vuelve a leer la orden para mostrar lo vigente.
      if (e instanceof ApiError && ["CANCELACION_FUERA_DE_PLAZO", "PROPUESTA_VENCIDA", "SIN_PROPUESTA", "ESTADO_INVALIDO"].includes(e.code)) setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  if (state.kind === "loading")
    return (
      <p data-testid="orden-cargando" role="status" className="text-gris">
        Abriendo tu orden…
      </p>
    );

  if (state.kind === "notFound")
    return (
      <p data-testid="orden-no-encontrada" className="rounded-lg border border-borde bg-white p-4 text-azul-oscuro">
        {state.message}
      </p>
    );

  if (state.kind === "error")
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="orden-error">{state.message}</ErrorMessage>
        <Button testId="orden-reintentar" onClick={() => { setState({ kind: "loading" }); setAttempt((n) => n + 1); }}>
          Reintentar
        </Button>
      </div>
    );

  const { order } = state;
  // 025: una compra de electrónicos no tiene cita ni dirección; su seguimiento es otro.
  if (order.type === "Store") return <StoreTracking code={code} order={order} onUpdated={(updated) => setState({ kind: "ready", order: updated })} onStale={() => setAttempt((n) => n + 1)} />;
  const appt = order.appointment;
  const when = appt ? appointmentText(appt.date, appt.start) : null;
  const proposed = appt?.status === "Proposed";
  const expired = appt?.status === "Expired";
  const cancelled = appt?.status === "Cancelled";
  const rejected = appt?.status === "Rejected";
  const onTheWay = order.status === "EnRoute";
  const installed = order.status === "Installed";
  const closed = order.status === "Closed";
  // 022: En camino e Instalada ya pasaron por la cita aprobada; no se cancela desde aquí.
  const finished = order.status === "Evaluated" || closed || onTheWay || installed;
  const isEquipment = order.type === "Equipment";

  const headline = order.status === "Closed"
    ? { title: "Tu orden está cerrada", message: "Gracias por confiar en FLT Technologies." }
    : onTheWay
      ? { title: "Vamos en camino", message: "El técnico va hacia tu dirección para instalar tus equipos." }
      : installed
        ? { title: "Tus equipos están instalados", message: "Gracias por tu compra. Cerramos tu orden cuando todo quede listo." }
    : order.status === "Evaluated"
      ? { title: "Ya revisamos tu equipo", message: "Te contactaremos con los detalles." }
      : !appt
        ? { title: "Tu solicitud está pendiente", message: `Te escribiremos para coordinar ${isEquipment ? "la instalación" : "la visita"}.` }
        : proposed
          ? {
              title: "Te proponemos otra hora",
              message: appt.requestedDate && appt.requestedStart ? `No podemos llegar el ${requestedText(appt.requestedDate, appt.requestedStart)} ¿Te sirve esta?` : "No podemos llegar a la hora que pediste. ¿Te sirve esta?",
            }
          : expired
            ? { title: "La hora propuesta venció", message: "Escríbenos por WhatsApp para coordinar otra." }
            : rejected
              ? { title: "No pudimos atender tu cita", message: "Te escribimos el motivo por correo." }
              : cancelled
                ? { title: "Tu cita se canceló", message: "Si quieres otra hora, escríbenos y la coordinamos." }
                : appt.status === "Approved"
                  ? { title: "Tu cita está aprobada", message: `${when} Te esperamos.` }
                  : { title: "Tu cita está pendiente", message: `${when} Te avisamos por correo cuando la aprobemos.` };

  const appointmentStep = !appt
    ? { done: false, note: "Te escribiremos para coordinar" }
    : appt.status === "Approved" || finished
      ? { done: true, note: "Aprobada" }
      : proposed
        ? { done: false, note: "Esperamos tu respuesta" }
        : expired || cancelled || rejected
          ? { done: false, note: expired ? "La hora propuesta venció" : "La cita se canceló" }
          : { done: false, note: "La estamos revisando" };

  const active = appt !== null && (appt.status === "Pending" || appt.status === "Approved");
  const whatsAppHref = order.whatsApp ? `https://wa.me/${order.whatsApp.replace(/\D/g, "")}` : null;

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

      {proposed && appt ? (
        <section data-testid="orden-propuesta" className="rounded-xl border border-azul bg-white p-5">
          <p data-testid="orden-propuesta-hora" className="font-titulo text-2xl font-bold text-azul-oscuro">
            {appointmentText(appt.date, appt.start)}
          </p>
          <p className="mt-1 text-gris">Apartamos esta hora para ti durante 24 horas.</p>
          {actionError ? <ErrorMessage testId="orden-accion-error">{actionError}</ErrorMessage> : null}
          <div className="mt-4 flex flex-col gap-3">
            <Button testId="orden-aceptar" loading={busy} onClick={() => void act(() => respondToProposal(code, true))}>
              Aceptar esta hora
            </Button>
            <Button testId="orden-rechazar" variant="outline" disabled={busy} onClick={() => void act(() => respondToProposal(code, false))}>
              No me sirve esa hora
            </Button>
          </div>
        </section>
      ) : null}

      <section className="rounded-xl border border-borde bg-white p-5">
        <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Avance</h2>
        <ol className="mt-4 flex flex-col">
          <Step id="recibida" done title="Solicitud recibida" note={momentText(order.createdAt)} />
          <Step id="cita" done={appointmentStep.done} title="Cita aprobada" note={appointmentStep.note} />
          {isEquipment ? <Step id="camino" done={onTheWay || installed || closed} title="En camino" note="El técnico sale hacia tu dirección" /> : null}
          <Step
            id="visita"
            done={isEquipment ? installed || closed : finished}
            title={isEquipment ? "Instalación" : "Visita de evaluación"}
            note={isEquipment ? (installed || closed ? "Instalada" : "El técnico instala tus equipos") : "El técnico revisa tu equipo"}
          />
          <Step id="cerrada" done={closed} title="Orden cerrada" note="Pago registrado" last />
        </ol>
      </section>

      <section className="rounded-xl border border-borde bg-white p-5">
        <dl className="flex flex-col">
          <div data-testid="orden-servicio" className="border-b border-borde pb-3">
            <dt className="text-gris">Servicio</dt>
            <dd className="text-lg">{order.service}{order.brand ? ` ${order.brand}` : ""}</dd>
          </div>
          <div data-testid="orden-direccion" className="border-b border-borde py-3 last:border-b-0">
            <dt className="text-gris">Dirección</dt>
            <dd className="text-lg">{order.address}, {order.city}</dd>
          </div>
          {isEquipment && order.lines && order.lines.length > 0 ? (
            <div className="border-b border-borde py-3">
              <dt className="text-gris">Equipos</dt>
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
          {isEquipment && order.distanceFee != null ? (
            <div data-testid="orden-distancia" className="flex items-baseline justify-between border-b border-borde py-3">
              <dt className="text-gris">Tarifa por distancia{order.distanceKm != null ? `, ${order.distanceKm} km` : ""}</dt>
              <dd className="font-semibold">{pesos(order.distanceFee)}</dd>
            </div>
          ) : null}
          {order.total !== null ? (
            <div data-testid="orden-total" className="flex items-baseline justify-between pt-3">
              <dt className="font-semibold">{isEquipment ? "Total" : order.paymentMethod === "Cash" ? "Pagas al recibir la visita" : "Pagas por transferencia"}</dt>
              <dd className="text-xl font-bold">{pesos(order.total)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      {order.proof ? <ProofCard code={code} proof={order.proof} onUpdated={(updated) => setState({ kind: "ready", order: updated })} /> : null}

      {expired && whatsAppHref ? <WhatsAppLink href={whatsAppHref} /> : null}

      {active && !finished ? (
        <section className="flex flex-col items-start gap-2">
          {order.canCancel ? (
            <>
              {actionError && !proposed ? <ErrorMessage testId="orden-accion-error">{actionError}</ErrorMessage> : null}
              {confirmingCancel ? (
                <div className="flex flex-col gap-3" role="alertdialog" aria-label="Confirmar la cancelación">
                  <p className="font-semibold text-azul-oscuro">¿Seguro que quieres cancelar la cita?</p>
                  <div className="flex flex-wrap gap-3">
                    <Button testId="orden-cancelar-confirmar" loading={busy} onClick={() => void act(() => cancelAppointment(code))}>
                      Sí, cancelar la cita
                    </Button>
                    <Button testId="orden-cancelar-volver" variant="outline" disabled={busy} onClick={() => setConfirmingCancel(false)}>
                      No, mantenerla
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="orden-cancelar"
                  onClick={() => setConfirmingCancel(true)}
                  className="min-h-11 py-1 text-lg font-semibold text-rojo underline focus-visible:outline-2 focus-visible:outline-azul"
                >
                  Cancelar la cita
                </button>
              )}
              <p data-testid="orden-cancelar-ayuda" className="text-gris">
                Puedes cancelar hasta 6 horas antes.
              </p>
            </>
          ) : (
            <>
              <p data-testid="orden-cancelar-ayuda" className="text-gris">
                Ya no puedes cancelar desde aquí: faltan menos de 6 horas. Escríbenos por WhatsApp.
              </p>
              {whatsAppHref ? <WhatsAppLink href={whatsAppHref} /> : null}
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}

function WhatsAppLink({ href }: { href: string }) {
  return (
    <a
      data-testid="orden-whatsapp"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center rounded-md border border-azul bg-white px-5 font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-azul"
    >
      Escribir por WhatsApp
    </a>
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
