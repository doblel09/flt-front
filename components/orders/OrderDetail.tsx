"use client";

import Link from "next/link";
import { useContext, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { EraseCustomerData } from "@/components/privacy/EraseCustomerData";
import { Field } from "@/components/ui/Field";
import {
  addOrderNote, approveAppointment, ApiError, changeOrderStatus, closeOrder, evaluateOrder, findSlots, getOrder, proposeAppointment, registerInitialPayment, registerPayment,
  rejectAppointment,
} from "@/lib/api/client";
import type { OrderDetailDto, PaymentMethod, SlotDayDto } from "@/lib/api/types";
import { optionLabel, timeLabel } from "@/lib/availability/blocks";
import { SessionContext } from "@/lib/auth/SessionProvider";
import { appointmentText } from "@/lib/repair/appointmentText";
import { momentText } from "@/lib/tracking/moment";
import { pesos } from "@/lib/visits/money";
import { STATUS_LABEL as INVOICE_STATUS_LABEL } from "@/components/invoices/labels";
import { DeliverCard, PaymentProofCard } from "./ProofParts";
import { StoreCancelCard, StorePickupCard } from "./StoreOrderParts";
import { ChannelBadge } from "./ChannelBadge";
import { OrderNoticeCard } from "./OrderNoticeCard";
import { Card, Row } from "./parts";
import { PROPERTY_LABEL, STATUS_STYLE, statusLabel, SYMPTOM_LABEL } from "./labels";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; order: OrderDetailDto };
type Panel = "none" | "reject" | "propose";

/** Detalle de la orden (014, diseño panel-orden-detalle): responder la cita, notas internas, evaluar, cobrar y cerrar. */
export function OrderDetail({ id }: { id: string }) {
  const session = useContext(SessionContext);
  const isAdministrator = session?.user?.role === "Administrator";
  const [state, setState] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>("none");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [days, setDays] = useState<SlotDayDto[] | null>(null);
  const [day, setDay] = useState("");
  const [hour, setHour] = useState("");
  const [note, setNote] = useState("");
  const [visitNote, setVisitNote] = useState("");
  const [amount, setAmount] = useState("");
  const [initialAmount, setInitialAmount] = useState("");
  const [initialMethod, setInitialMethod] = useState<PaymentMethod>("Cash");
  const [initialError, setInitialError] = useState<string | undefined>();
  const [restAmount, setRestAmount] = useState("");
  const [restMethod, setRestMethod] = useState<PaymentMethod>("Cash");
  const [restError, setRestError] = useState<string | undefined>();

  useEffect(() => {
    let cancelled = false;
    getOrder(id).then(
      (order) => {
        if (!cancelled) setState({ kind: "ready", order });
      },
      (e: unknown) => {
        if (!cancelled) setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  /** Si <c>handled</c> devuelve true, el error ya se mostró en su campo y no se repite arriba. */
  const run = async (action: () => Promise<OrderDetailDto>, after?: () => void, handled?: (e: unknown) => boolean) => {
    setBusy(true);
    setError(null);
    try {
      const order = await action();
      setState({ kind: "ready", order });
      after?.();
    } catch (e) {
      if (!handled?.(e)) setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  if (state.kind === "loading")
    return (
      <p data-testid="detalle-cargando" role="status" className="text-gris">
        Cargando la orden…
      </p>
    );

  if (state.kind === "error")
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="detalle-error-carga">{state.message}</ErrorMessage>
        <Button testId="detalle-reintentar" onClick={() => { setState({ kind: "loading" }); setAttempt((n) => n + 1); }}>
          Reintentar
        </Button>
      </div>
    );

  const { order } = state;
  const appt = order.appointment;
  const pendingAppointment = appt?.status === "Pending";
  // 021: una compra de equipos no se evalúa ni se cierra aquí, y su pago inicial y saldo son de otro requerimiento (022).
  const isEquipment = order.type === "Equipment";
  // 025: una compra de electrónicos no lleva cita, dirección, distancia ni pago inicial: se recoge en un punto y se paga al recoger.
  const isStore = order.type === "Store";
  const lines = order.lines ?? [];
  // 022: el pago inicial, el avance y el saldo de una compra de equipos.
  const summary = isEquipment ? (order.paymentSummary ?? null) : null;
  const hasInitialPayment = summary !== null && summary.initialAmount !== null;
  const canRegisterInitial = summary !== null && !hasInitialPayment && order.status === "Confirmed";
  const advancing = summary !== null && (order.status === "Confirmed" || order.status === "EnRoute" || order.status === "Installed");
  const canPayRest = summary !== null && hasInitialPayment && advancing && summary.balance > 0;
  const closeReason = summary === null ? null : order.status !== "Installed" ? "Primero márcala como instalada." : summary.balance > 0 ? `Cobra el saldo de ${pesos(summary.balance)} antes de cerrar la orden.` : null;
  const canPay = !isEquipment && !isStore && (order.status === "Confirmed" || order.status === "Evaluated") && order.payments.length === 0;

  const openPropose = async () => {
    setPanel("propose");
    setError(null);
    if (days) return;
    try {
      const slots = await findSlots(order.latitude, order.longitude);
      setDays(slots.days.filter((d) => d.slots.length > 0));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
      setPanel("none");
    }
  };

  const sendReject = () => {
    if (reason.trim().length === 0) {
      setReasonError("Escribe el motivo para avisarle al cliente.");
      return;
    }
    setReasonError(undefined);
    void run(() => rejectAppointment(order.id, reason.trim()), () => { setPanel("none"); setReason(""); });
  };

  const sendPayment = () => {
    const value = Number(amount === "" ? order.total ?? "" : amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Escribe el monto recibido, mayor que cero.");
      return;
    }
    void run(() => registerPayment(order.id, value), () => setAmount(""));
  };

  const sendInitialPayment = () => {
    if (!summary) return;
    const value = Number(initialAmount);
    if (initialAmount.trim() === "" || !Number.isFinite(value) || value <= 0) {
      setInitialError("Escribe el monto acordado, mayor que cero.");
      return;
    }
    if (value > summary.total) {
      setInitialError(`El pago inicial no puede pasar del total (${pesos(summary.total)}).`);
      return;
    }
    setInitialError(undefined);
    void run(
      () => registerInitialPayment(order.id, value, initialMethod),
      () => setInitialAmount(""),
      (e) => {
        if (e instanceof ApiError && e.code === "PAGO_INVALIDO" && (e.data as { fields?: string[] } | undefined)?.fields?.includes("amount")) {
          setInitialError(e.message);
          return true;
        }
        return false;
      },
    );
  };

  const sendRest = () => {
    if (!summary) return;
    const value = Number(restAmount.trim() === "" ? summary.balance : restAmount);
    if (!Number.isFinite(value) || value <= 0) {
      setRestError("Escribe el monto recibido, mayor que cero.");
      return;
    }
    if (value > summary.balance) {
      setRestError(`El pago no puede pasar del saldo (${pesos(summary.balance)}).`);
      return;
    }
    setRestError(undefined);
    void run(
      () => registerPayment(order.id, value, restMethod),
      () => setRestAmount(""),
      (e) => {
        if (e instanceof ApiError && e.code === "PAGO_INVALIDO") {
          setRestError(e.message);
          return true;
        }
        return false;
      },
    );
  };

  const hours = days?.find((d) => d.date === day)?.slots ?? [];

  return (
    <div className="flex flex-col gap-6">
      <Link data-testid="detalle-volver" href="/panel/ordenes" className="w-fit py-1 font-medium text-azul underline">
        Volver a órdenes
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p data-testid="detalle-numero" className="text-gris">
            Orden {order.number}
          </p>
          <h1 data-testid="detalle-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro">
            {order.service} para {order.customer.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span data-testid="detalle-estado" className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_STYLE[order.status]}`}>
            {statusLabel(order.status, order.type)}
          </span>
          <ChannelBadge channel={order.channel} testId="orden-canal" />
        </div>
      </div>

      {error ? <ErrorMessage testId="detalle-error">{error}</ErrorMessage> : null}

      {/* Una columna en celular y tableta; dos desde 1024 px (RSP-04). */}
      <div data-testid="detalle-columnas" className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      {order.channel === "Chatbot" ? (
        <section data-testid="detalle-origen" className="flex flex-col rounded-xl border border-borde bg-white p-5">
          <h2 className="mb-2 font-titulo text-lg font-semibold text-azul-oscuro">Origen de la orden</h2>
          <div className="flex items-baseline justify-between gap-4 border-b border-borde py-2">
            <span className="text-gris">Canal</span>
            <span data-testid="orden-canal-texto" className="font-semibold text-azul-oscuro">Chatbot</span>
          </div>
          <p className="mt-2 text-sm text-gris">La preparó el chat y la completó el cliente en su enlace. Los datos los escribió él.</p>
        </section>
      ) : null}
      {order.channel === "Chatbot" && isAdministrator ? <OrderNoticeCard orderId={order.id} /> : null}
      {canRegisterInitial && summary ? (
        <section data-testid="detalle-pago-inicial" className="flex flex-col rounded-xl border-2 border-azul bg-white p-5 lg:col-span-2">
          <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Registrar el pago inicial</h2>
          <p className="mb-4 text-gris">Escribe el monto que acordaste con el cliente. El total es {pesos(summary.total)}.</p>
          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2">
            <Field testId="detalle-pago-inicial-monto" label="Monto acordado, RD$" inputMode="decimal" value={initialAmount} error={initialError} onChange={(e) => setInitialAmount(e.target.value)} />
            <MethodSelect testId="detalle-pago-inicial-metodo" value={initialMethod} onChange={setInitialMethod} />
          </div>
          <Button testId="detalle-pago-inicial-registrar" loading={busy} className="mt-4 self-start" onClick={sendInitialPayment}>
            Registrar pago inicial
          </Button>
        </section>
      ) : null}

      {isStore ? (
        <StorePickupCard order={order} onUpdated={(updated) => setState({ kind: "ready", order: updated })} />
      ) : appt ? (
        <Card title="Cita solicitada">
          <p data-testid="detalle-cita" className="text-lg">
            {appointmentText(appt.date, appt.start)} a {timeLabel(appt.end)}
          </p>
          <p data-testid="detalle-cita-estado" className="text-gris">
            {appt.status === "Pending" && "Pendiente de aprobar."}
            {appt.status === "Approved" && "Aprobada."}
            {appt.status === "Proposed" && `Se propuso otra hora${appt.requestedDate && appt.requestedStart ? ` (pidió ${appointmentText(appt.requestedDate, appt.requestedStart)})` : ""}. Esperando la respuesta del cliente${appt.proposalExpiresAt ? ` hasta ${momentText(appt.proposalExpiresAt)}` : ""}.`}
            {appt.status === "Rejected" && `Rechazada. Motivo: ${appt.reason ?? "sin motivo"}`}
            {appt.status === "Cancelled" && "Cancelada."}
          </p>
          {pendingAppointment ? (
            <div className="mt-3 flex flex-wrap gap-3">
              <Button testId="detalle-aprobar" loading={busy} onClick={() => void run(() => approveAppointment(order.id))}>
                Aprobar
              </Button>
              <Button testId="detalle-proponer" variant="outline" disabled={busy} onClick={() => void openPropose()}>
                Proponer otra hora
              </Button>
              <Button testId="detalle-rechazar" variant="outline" disabled={busy} onClick={() => { setPanel("reject"); setError(null); }}>
                Rechazar
              </Button>
            </div>
          ) : null}

          {pendingAppointment && panel === "reject" ? (
            <div className="mt-4 flex flex-col gap-3">
              <Field testId="detalle-rechazo-motivo" label="Motivo del rechazo" value={reason} error={reasonError} maxLength={300} onChange={(e) => setReason(e.target.value)} />
              <div className="flex gap-3">
                <Button testId="detalle-rechazo-confirmar" loading={busy} onClick={sendReject}>
                  Rechazar la cita
                </Button>
                <Button testId="detalle-rechazo-volver" variant="outline" disabled={busy} onClick={() => setPanel("none")}>
                  Volver
                </Button>
              </div>
            </div>
          ) : null}

          {pendingAppointment && panel === "propose" ? (
            <div className="mt-4 flex flex-col gap-3">
              {days === null ? (
                <p role="status" className="text-gris">
                  Buscando horas libres…
                </p>
              ) : days.length === 0 ? (
                <p data-testid="detalle-propuesta-vacia" className="text-gris">
                  No hay horas libres en los próximos días.
                </p>
              ) : (
                <>
                  <label className="flex flex-col gap-1.5 font-semibold text-azul-oscuro">
                    Día
                    <select data-testid="detalle-propuesta-dia" value={day} onChange={(e) => { setDay(e.target.value); setHour(""); }} className="h-12 rounded-md border border-borde-campo bg-white px-3 font-normal">
                      <option value="">Elige un día</option>
                      {days.map((d) => (
                        <option key={d.date} value={d.date}>
                          {optionLabel(d.date)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {day ? (
                    <div role="group" aria-label="Horas libres" className="flex flex-wrap gap-2">
                      {hours.map((s) => (
                        <button
                          key={s.start}
                          type="button"
                          data-testid={`detalle-propuesta-hora-${s.start}`}
                          aria-pressed={hour === s.start}
                          onClick={() => setHour(s.start)}
                          className={`min-h-11 rounded-md border px-4 font-semibold focus-visible:outline-2 focus-visible:outline-azul ${hour === s.start ? "border-azul bg-azul text-white" : "border-borde bg-white text-azul-oscuro"}`}
                        >
                          {timeLabel(s.start)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </>
              )}
              <div className="flex gap-3">
                <Button
                  testId="detalle-propuesta-enviar"
                  loading={busy}
                  disabled={!day || !hour}
                  onClick={() => void run(() => proposeAppointment(order.id, day, hour), () => { setPanel("none"); setDay(""); setHour(""); setDays(null); })}
                >
                  Proponer esta hora
                </Button>
                <Button testId="detalle-propuesta-volver" variant="outline" disabled={busy} onClick={() => setPanel("none")}>
                  Volver
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      ) : (
        <Card title="Sin cita">
          <p data-testid="detalle-sin-cita" className="text-gris">
            No se pudo medir la distancia al pedir la visita: coordina la hora con el cliente.
          </p>
        </Card>
      )}

      {isEquipment || isStore ? (
        <Card title={isStore ? "Productos" : "Equipos"}>
          <ul className="flex flex-col">
            {lines.map((l, i) => (
              <li key={`${l.name}-${i}`} data-testid={`detalle-linea-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-borde py-2 last:border-b-0">
                <span className="min-w-0 break-words">
                  {l.name} <span className="text-gris">{l.quantity} × {pesos(l.unitPrice)}</span>
                </span>
                <span className="font-semibold">{pesos(l.subtotal)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
      <Card title="Equipo">
        <Row testId="detalle-equipo" label="Marca y modelo" value={`${order.brand}${order.model ? `, ${order.model}` : ""}`} />
        <Row testId="detalle-sintomas" label="Síntomas" value={order.symptoms.map((s) => SYMPTOM_LABEL[s]).join("; ")} />
        {order.description ? <Row testId="detalle-descripcion" label="Descripción" value={order.description} /> : null}
        <Row testId="detalle-inmueble" label="Instalado en" value={PROPERTY_LABEL[order.propertyType] ?? order.propertyType} />
        {order.apartmentCount ? <Row testId="detalle-apartamentos" label="Apartamentos del edificio" value={String(order.apartmentCount)} /> : null}
        {order.photoUrls.length > 0 ? (
          <ul data-testid="detalle-fotos" className="mt-3 flex flex-wrap gap-3">
            {order.photoUrls.map((url, i) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- URL temporal firmada del almacén de archivos */}
                  <img src={url} alt={`Foto ${i + 1} del equipo`} className="size-24 rounded-md border border-borde object-cover" />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
      )}

      <Card title="Notas internas">
        <p className="text-gris">Solo las ve el equipo. El cliente nunca las ve.</p>
        <ul className="mt-3 flex flex-col gap-3">
          {order.notes.map((n) => (
            <li key={n.id} data-testid={`detalle-nota-${n.id}`} className="rounded-md bg-fondo p-3">
              <p>{n.text}</p>
              <p className="mt-1 text-sm text-gris">
                {n.author} · {momentText(n.createdAt)}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-3">
          <Field testId="detalle-nota" label="Nueva nota" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
          <Button testId="detalle-nota-guardar" variant="outline" loading={busy} disabled={note.trim().length === 0} className="self-start" onClick={() => void run(() => addOrderNote(order.id, note.trim()), () => setNote(""))}>
            Guardar nota
          </Button>
        </div>
      </Card>

      <Card title="Cliente">
        <Row testId="detalle-cliente-nombre" label="Nombre" value={order.customer.name} />
        <Row testId="detalle-cliente-celular" label="Celular" value={order.customer.phone} />
        <Row testId="detalle-cliente-correo" label="Correo" value={order.customer.email ?? "Sin correo"} />
        {isStore ? null : <Row testId="detalle-cliente-direccion" label="Dirección" value={`${order.address}, ${order.city}`} />}
        {order.reference && !isStore ? <Row testId="detalle-cliente-referencias" label="Referencias" value={order.reference} /> : null}
        {isStore ? null : <a
          data-testid="detalle-mapa"
          href={`https://www.openstreetmap.org/?mlat=${order.latitude}&mlon=${order.longitude}#map=17/${order.latitude}/${order.longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block py-1 font-medium text-azul underline"
        >
          Abrir en el mapa
        </a>}
      </Card>

      <Card title={isEquipment || isStore ? "Cobro" : "Cobro de la visita"}>
        {order.total !== null ? (
          <>
            {isEquipment || isStore ? (
              <Row testId="detalle-cobro-equipos" label={isStore ? "Productos" : "Equipos"} value={pesos(lines.reduce((sum, l) => sum + l.subtotal, 0))} />
            ) : (
              <Row testId="detalle-cobro-evaluacion" label="Evaluación" value={pesos(order.baseFee ?? 0)} />
            )}
            {isStore || (isEquipment && !order.distanceFee) ? null : <Row testId="detalle-cobro-distancia" label={`Distancia, ${order.distanceKm ?? 0} km`} value={pesos(order.distanceFee ?? 0)} />}
            <Row testId="detalle-cobro-total" label="Total" value={pesos(order.total)} />
          </>
        ) : (
          <p data-testid="detalle-sin-cobro" className="text-gris">
            Sin cobro: la distancia no se pudo medir.
          </p>
        )}
        <Row testId="detalle-pago-metodo" label="Pago" value={order.paymentMethod === "Cash" ? (isStore ? "Efectivo, al recoger" : isEquipment ? "Efectivo" : "Efectivo, después de recibir la visita") : "Transferencia"} />
        {order.payments.map((p) => (
          <Row key={p.id} testId={`detalle-pago-${p.id}`} label={`Pago registrado, ${momentText(p.createdAt)}`} value={pesos(p.amount)} />
        ))}
        {summary ? (
          <div className="mt-3">
            <Row testId="detalle-resumen-total" label="Total de la compra" value={pesos(summary.total)} />
            <Row testId="detalle-resumen-pagado" label="Pagado" value={pesos(summary.paid)} />
            <Row testId="detalle-resumen-saldo" label="Saldo contra entrega" value={pesos(summary.balance)} />
            {summary.invoiceId ? (
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
                <Link data-testid="detalle-factura-enlace" href={`/panel/facturas/${summary.invoiceId}`} className="py-1 font-medium text-azul underline">
                  Ver la factura {summary.invoiceNumber ?? ""}
                </Link>
                {summary.invoiceStatus ? <span data-testid="detalle-factura-estado" className="font-semibold text-azul-oscuro">{INVOICE_STATUS_LABEL[summary.invoiceStatus]}</span> : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {canPayRest && summary ? (
          <div className="mt-3 flex flex-col gap-3">
            <Field testId="detalle-resto-monto" label="Resto recibido (RD$)" inputMode="decimal" value={restAmount} placeholder={String(summary.balance)} error={restError} onChange={(e) => setRestAmount(e.target.value)} />
            <MethodSelect testId="detalle-resto-metodo" value={restMethod} onChange={setRestMethod} />
            <Button testId="detalle-resto-registrar" variant="outline" loading={busy} className="self-start" onClick={sendRest}>
              Registrar el resto
            </Button>
          </div>
        ) : null}
        {canPay ? (
          <div className="mt-3 flex flex-col gap-3">
            <Field testId="detalle-pago-monto" label="Monto recibido (RD$)" inputMode="decimal" value={amount} placeholder={order.total !== null ? String(order.total) : ""} onChange={(e) => setAmount(e.target.value)} />
            <Button testId="detalle-pago-registrar" variant="outline" loading={busy} className="self-start" onClick={sendPayment}>
              Registrar pago
            </Button>
          </div>
        ) : null}
      </Card>

      {advancing && summary ? (
        <Card title="Instalación">
          {order.status === "Confirmed" ? (
            <>
              <Button testId="detalle-en-camino" loading={busy} disabled={!hasInitialPayment} className="self-start" onClick={() => void run(() => changeOrderStatus(order.id, "EnRoute"))}>
                Marcar en camino
              </Button>
              {!hasInitialPayment ? (
                <p data-testid="detalle-en-camino-motivo" className="mt-2 text-gris">
                  Podrás marcarla en camino cuando registres el pago inicial.
                </p>
              ) : null}
            </>
          ) : order.status === "EnRoute" ? (
            <Button testId="detalle-instalada" loading={busy} className="self-start" onClick={() => void run(() => changeOrderStatus(order.id, "Installed"))}>
              Marcar instalada
            </Button>
          ) : (
            <p data-testid="detalle-instalada-aviso" className="text-gris">
              Los equipos ya están instalados.
            </p>
          )}
        </Card>
      ) : null}

      {advancing && hasInitialPayment ? (
        <Card title="Cerrar la orden">
          <Button testId="detalle-cerrar-orden" loading={busy} disabled={closeReason !== null} className="self-start" onClick={() => void run(() => closeOrder(order.id))}>
            Cerrar orden
          </Button>
          {closeReason ? (
            <p data-testid="detalle-cerrar-motivo" className="mt-2 text-gris">
              {closeReason}
            </p>
          ) : null}
        </Card>
      ) : null}

      {order.status === "Confirmed" && !isEquipment ? (
        <Card title="Visita">
          <p className="text-gris">Al terminar, deja tus notas y marca la visita como evaluada. La cotización se hace fuera de la aplicación.</p>
          <div className="mt-3 flex flex-col gap-3">
            <Field testId="detalle-evaluar-nota" label="Notas de la visita (internas)" value={visitNote} maxLength={1000} onChange={(e) => setVisitNote(e.target.value)} />
            <Button testId="detalle-evaluar" loading={busy} className="self-start" onClick={() => void run(() => evaluateOrder(order.id, visitNote.trim()), () => setVisitNote(""))}>
              Marcar visita como evaluada
            </Button>
          </div>
        </Card>
      ) : null}

      {(order.status === "Evaluated" || order.status === "Closed") && !isEquipment ? (
        <Card title="Factura">
          <p className="text-gris">Factura la reparación con la mano de obra y los repuestos. Si la visita está pagada, se descuenta completa.</p>
          <Link
            data-testid="detalle-crear-factura"
            href={`/panel/facturas/nueva?orderId=${order.id}`}
            className="mt-3 inline-flex min-h-[52px] w-fit items-center rounded-md border border-azul bg-white px-5 font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
          >
            Crear factura
          </Link>
        </Card>
      ) : null}

      {order.status === "Evaluated" && !isEquipment ? (
        <Card title="Cerrar la orden">
          <p className="text-gris">Para cerrarla, antes registra el pago recibido.</p>
          <Button testId="detalle-cerrar" loading={busy} className="mt-3 self-start" onClick={() => void run(() => closeOrder(order.id))}>
            Cerrar la orden
          </Button>
        </Card>
      ) : null}

      <PaymentProofCard order={order} onUpdated={(updated) => setState({ kind: "ready", order: updated })} />

      {isStore ? <DeliverCard order={order} onUpdated={(updated) => setState({ kind: "ready", order: updated })} /> : null}

      {isStore ? <StoreCancelCard order={order} onUpdated={(updated) => setState({ kind: "ready", order: updated })} /> : null}

      <EraseCustomerData
        orderId={order.id}
        canErase={isAdministrator}
        erasedAt={order.dataErasedAt}
        onErased={() => void getOrder(order.id).then((fresh) => setState({ kind: "ready", order: fresh }), () => {})}
      />
      </div>
    </div>
  );
}

function MethodSelect({ testId, value, onChange }: { testId: string; value: PaymentMethod; onChange: (value: PaymentMethod) => void }) {
  return (
    <label className="flex flex-col gap-1.5 font-semibold text-azul-oscuro">
      Forma de pago
      <select data-testid={testId} value={value} onChange={(e) => onChange(e.target.value as PaymentMethod)} className="h-12 rounded-md border border-borde-campo bg-white px-3 font-normal">
        <option value="Cash">Efectivo</option>
        <option value="Transfer">Transferencia</option>
      </select>
    </label>
  );
}
