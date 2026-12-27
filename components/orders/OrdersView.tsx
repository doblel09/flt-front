"use client";

import { useContext, useEffect, useState } from "react";
import { ResponsiveList } from "@/components/panel/ResponsiveList";
import type { ListColumn } from "@/components/panel/ResponsiveList";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getOrders } from "@/lib/api/client";
import type { OrderListItemDto } from "@/lib/api/types";
import { SessionContext } from "@/lib/auth/SessionProvider";
import { momentText } from "@/lib/tracking/moment";
import { pesos } from "@/lib/visits/money";
import { ChannelBadge } from "./ChannelBadge";
import { STATUS_STYLE, statusLabel } from "./labels";

/** El vendedor solo ve compras de electrónicos (025): sin confirmadas, en camino, instaladas ni evaluadas. */
const STORE_FILTERS = ["all", "pending", "closed", "cancelled"];

const TYPE_LABEL: Record<string, string> = { Repair: "Reparación", Equipment: "Compra de equipos", Store: "Compra de electrónicos" };

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";

const FILTERS = [
  { key: "all", label: "Todas", status: undefined },
  { key: "pending", label: "Pendientes", status: "Pending" },
  { key: "confirmed", label: "Confirmadas", status: "Confirmed" },
  { key: "enroute", label: "En camino", status: "EnRoute" },
  { key: "installed", label: "Instaladas", status: "Installed" },
  { key: "evaluated", label: "Evaluadas", status: "Evaluated" },
  { key: "closed", label: "Cerradas", status: "Closed" },
  { key: "cancelled", label: "Canceladas", status: "Cancelled" },
] as const;

function StatusBadge({ order: o }: { order: OrderListItemDto }) {
  return (
    <span data-testid={`ordenes-estado-${o.id}`} className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_STYLE[o.status]}`}>
      {statusLabel(o.status, o.type)}
    </span>
  );
}

/** Las columnas de la tabla (desde 768 px): los mismos datos de la tarjeta. */
const COLUMNS: ListColumn<OrderListItemDto>[] = [
  { key: "number", header: "Orden", cell: (o) => <span data-testid={`ordenes-numero-${o.id}`}>{o.number}</span> },
  { key: "customer", header: "Cliente", cell: (o) => o.customer },
  { key: "type", header: "Tipo", cell: (o) => <span data-testid={`ordenes-tipo-${o.id}`}>{TYPE_LABEL[o.type] ?? "Reparación"}</span> },
  { key: "channel", header: "Canal", cell: (o) => <ChannelBadge channel={o.channel} testId={`ordenes-canal-${o.id}`} /> },
  {
    key: "appointment",
    header: "Cita",
    cell: (o) =>
      o.type === "Store" ? (
        <span data-testid={`ordenes-recogida-${o.id}`}>{o.pickupStart ? `Recoge ${momentText(o.pickupStart)}${o.pickupPoint ? `, ${o.pickupPoint}` : ""}` : ""}</span>
      ) : o.appointmentStart ? (
        momentText(o.appointmentStart)
      ) : (
        "Sin cita"
      ),
  },
  { key: "total", header: "Total", align: "right", cell: (o) => (o.total !== null ? pesos(o.total) : "—") },
  { key: "status", header: "Estado", cell: (o) => <StatusBadge order={o} /> },
];

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; orders: OrderListItemDto[] };

/** Órdenes (014, diseño panel-ordenes): la lista con filtro por estado. */
export function OrdersView() {
  const role = useContext(SessionContext)?.user?.role;
  const storeOnly = role === "Salesperson";
  const filters = storeOnly ? FILTERS.filter((f) => STORE_FILTERS.includes(f.key)) : FILTERS;
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [state, setState] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const status = FILTERS.find((f) => f.key === filter)?.status;
    getOrders(status).then(
      (orders) => {
        if (!cancelled) setState({ kind: "ready", orders });
      },
      (e: unknown) => {
        if (!cancelled) setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [filter, attempt]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Órdenes</h1>
        <p data-testid="ordenes-subtitulo" className="mt-1 text-gris">
          {storeOnly ? "Compras de electrónicos para recoger" : role === "Administrator" ? "Reparaciones, compras de equipos y de electrónicos" : "Reparaciones de intercomunicación"}, de la más nueva a la más antigua.
        </p>
      </div>

      <div role="group" aria-label="Filtrar por estado" className="flex gap-2 overflow-x-auto">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            data-testid={`ordenes-filtro-${f.key}`}
            aria-pressed={filter === f.key}
            onClick={() => {
              setState({ kind: "loading" });
              setFilter(f.key);
            }}
            className={`min-h-11 shrink-0 rounded-full border px-4 font-semibold focus-visible:outline-2 focus-visible:outline-azul ${filter === f.key ? "border-azul bg-azul text-white" : "border-borde bg-white text-azul-oscuro"}`}
          >
            {storeOnly && f.key === "closed" ? "Entregadas" : f.label}
          </button>
        ))}
      </div>

      {state.kind === "loading" ? (
        <p data-testid="ordenes-cargando" role="status" className="text-gris">
          Cargando las órdenes…
        </p>
      ) : state.kind === "error" ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="ordenes-error">{state.message}</ErrorMessage>
          <Button testId="ordenes-reintentar" onClick={() => { setState({ kind: "loading" }); setAttempt((n) => n + 1); }}>
            Reintentar
          </Button>
        </div>
      ) : state.orders.length === 0 ? (
        <p data-testid="ordenes-vacio" className="rounded-lg border border-borde bg-white p-4 text-gris">
          No hay órdenes {filter === "all" ? "todavía" : "con ese estado"}.
        </p>
      ) : (
        <ResponsiveList
          label="Órdenes"
          items={state.orders}
          getKey={(o) => o.id}
          href={(o) => `/panel/ordenes/${o.id}`}
          rowTestId={(o) => `ordenes-fila-${o.id}`}
          columns={COLUMNS}
          card={(o) => (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-titulo text-lg font-bold text-azul-oscuro">
                    <span data-testid={`ordenes-numero-${o.id}`}>{o.number}</span> · {o.customer}
                  </p>
                  <ChannelBadge channel={o.channel} testId={`ordenes-canal-${o.id}`} />
                </div>
                <StatusBadge order={o} />
              </div>
              <p className="mt-1 text-gris">
                <span data-testid={`ordenes-tipo-${o.id}`}>{TYPE_LABEL[o.type] ?? "Reparación"}</span>
                {o.type === "Store" ? (
                  <span data-testid={`ordenes-recogida-${o.id}`}>{o.pickupStart ? ` · Recoge ${momentText(o.pickupStart)}${o.pickupPoint ? `, ${o.pickupPoint}` : ""}` : ""}</span>
                ) : o.appointmentStart ? ` · ${momentText(o.appointmentStart)}` : " · Sin cita"}
                {o.total !== null ? ` · ${pesos(o.total)}` : ""}
              </p>
            </>
          )}
        />
      )}
    </div>
  );
}
