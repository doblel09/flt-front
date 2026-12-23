"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getTracking } from "@/lib/api/client";
import type { TrackingDto } from "@/lib/api/types";
import { appointmentText } from "@/lib/repair/appointmentText";
import { momentText } from "@/lib/tracking/moment";
import { pesos } from "@/lib/visits/money";

type State = { kind: "loading" } | { kind: "notFound"; message: string } | { kind: "error"; message: string } | { kind: "ready"; order: TrackingDto };

const GENERIC = "No pudimos abrir tu orden. Intenta de nuevo.";

/** Mi orden (013, diseño mi-orden): el estado de la solicitud con el enlace privado. Nunca muestra notas internas. */
export function OrderTracking({ code }: { code: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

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
  const appt = order.appointment;
  const when = appt ? appointmentText(appt.date, appt.start) : null;
  const closedAppt = appt?.status === "Cancelled" || appt?.status === "Rejected";

  const headline = !appt
    ? { title: "Tu solicitud está pendiente", message: "Te escribiremos para coordinar la visita." }
    : appt.status === "Approved"
      ? { title: "Tu cita está aprobada", message: `${when} Te esperamos.` }
      : closedAppt
        ? { title: "Tu cita se canceló", message: "Si quieres otra hora, escríbenos y la coordinamos." }
        : { title: "Tu cita está pendiente", message: `${when} Te avisamos por correo cuando la aprobemos.` };

  const appointmentStep = !appt
    ? { done: false, note: "Te escribiremos para coordinar" }
    : appt.status === "Approved"
      ? { done: true, note: "Aprobada" }
      : closedAppt
        ? { done: false, note: "La cita se canceló" }
        : { done: false, note: "La estamos revisando" };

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
          <Step id="recibida" done title="Solicitud recibida" note={momentText(order.createdAt)} />
          <Step id="cita" done={appointmentStep.done} title="Cita aprobada" note={appointmentStep.note} />
          <Step id="visita" done={false} title="Visita de evaluación" note="El técnico revisa tu equipo" />
          <Step id="cerrada" done={false} title="Orden cerrada" note="Pago registrado" last />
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
          {order.total !== null ? (
            <div data-testid="orden-total" className="flex items-baseline justify-between pt-3">
              <dt className="font-semibold">{order.paymentMethod === "Cash" ? "Pagas al recibir la visita" : "Pagas por transferencia"}</dt>
              <dd className="text-xl font-bold">{pesos(order.total)}</dd>
            </div>
          ) : null}
        </dl>
      </section>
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
