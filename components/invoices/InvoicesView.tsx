"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ResponsiveList } from "@/components/panel/ResponsiveList";
import type { ListColumn } from "@/components/panel/ResponsiveList";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getInvoices } from "@/lib/api/client";
import type { InvoiceListDto, InvoiceListItemDto } from "@/lib/api/types";
import { pesos } from "@/lib/visits/money";
import { shortDate, STATUS_LABEL, STATUS_STYLE, TYPE_LABEL } from "./labels";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";

const FILTERS = [
  { key: "all", label: "Todas", status: undefined },
  { key: "unpaid", label: "Por cobrar", status: "Unpaid" },
  { key: "paid", label: "Pagadas", status: "Paid" },
  { key: "draft", label: "Borradores", status: "Draft" },
  { key: "voided", label: "Anuladas", status: "Voided" },
] as const;

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

const monthText = (month: string) => {
  const [year, number] = month.split("-");
  return `${MONTHS[Number(number) - 1] ?? month} de ${year}`;
};

type Item = InvoiceListItemDto;

const hasBalance = (i: Item) => i.status !== "Draft" && i.status !== "Voided";

function NumberText({ item: i }: { item: Item }) {
  return (
    <span data-testid={`facturas-numero-${i.id}`} className={i.number ? "text-azul underline" : "text-gris"}>
      {i.number ?? "Sin número"}
    </span>
  );
}

function StatusText({ item: i }: { item: Item }) {
  return (
    <span data-testid={`facturas-estado-${i.id}`} className={`font-semibold ${STATUS_STYLE[i.status]}`}>
      {STATUS_LABEL[i.status]}
    </span>
  );
}

/** Las columnas de la tabla (desde 768 px): los mismos datos de la tarjeta. */
const COLUMNS: ListColumn<Item>[] = [
  { key: "number", header: "Factura", cell: (i) => <NumberText item={i} /> },
  { key: "customer", header: "Cliente", cell: (i) => i.customerName ?? "Sin cliente" },
  { key: "date", header: "Fecha", cell: (i) => <span data-testid={`facturas-fecha-${i.id}`}>{shortDate(i.date)}</span> },
  { key: "type", header: "Tipo", cell: (i) => <span data-testid={`facturas-tipo-${i.id}`}>{TYPE_LABEL[i.type]}</span> },
  { key: "total", header: "Total", align: "right", cell: (i) => <span data-testid={`facturas-total-${i.id}`}>{pesos(i.total)}</span> },
  { key: "balance", header: "Saldo", align: "right", cell: (i) => (hasBalance(i) ? <span data-testid={`facturas-saldo-${i.id}`}>{pesos(i.balance)}</span> : "—") },
  { key: "status", header: "Estado", cell: (i) => <StatusText item={i} /> },
];

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: InvoiceListDto };

/** Facturas (015, diseño panel-facturas): resumen del mes, pestañas por estado, búsqueda y tabla. */
export function InvoicesView() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [state, setState] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    let cancelled = false;
    const status = FILTERS.find((f) => f.key === filter)?.status;
    getInvoices(status, search || undefined).then(
      (data) => {
        if (!cancelled) setState({ kind: "ready", data });
      },
      (e: unknown) => {
        if (!cancelled) setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [filter, search, attempt]);

  const summary = state.kind === "ready" ? state.data.summary : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-titulo text-3xl font-bold text-azul-oscuro">Facturas</h1>
          <p data-testid="facturas-mes" className="mt-1 text-gris">
            {summary ? monthText(summary.month) : "Mes en curso"}
          </p>
        </div>
        <Link
          href="/panel/facturas/nueva"
          data-testid="facturas-crear"
          className="inline-flex min-h-[52px] items-center rounded-md border border-azul bg-azul px-5 font-semibold text-white hover:bg-azul-oscuro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
        >
          Crear factura
        </Link>
      </div>

      <dl className="grid grid-cols-1 gap-4 rounded-xl border border-borde bg-white p-5 sm:grid-cols-3">
        <Figure testId="facturas-resumen-facturado" label="Facturado" value={summary ? pesos(summary.billed) : "—"} />
        <Figure testId="facturas-resumen-cobrado" label="Cobrado" value={summary ? pesos(summary.collected) : "—"} />
        <Figure testId="facturas-resumen-por-cobrar" label="Por cobrar" value={summary ? pesos(summary.pending) : "—"} />
      </dl>

      <div className="flex flex-col gap-3">
        <div role="group" aria-label="Filtrar por estado" className="flex gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              data-testid={`facturas-filtro-${f.key}`}
              aria-pressed={filter === f.key}
              onClick={() => {
                setState({ kind: "loading" });
                setFilter(f.key);
              }}
              className={`min-h-11 shrink-0 rounded-full border px-4 font-semibold focus-visible:outline-2 focus-visible:outline-azul ${filter === f.key ? "border-azul bg-azul text-white" : "border-borde bg-white text-azul-oscuro"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          data-testid="facturas-buscar"
          type="search"
          aria-label="Buscar cliente o factura"
          placeholder="Buscar cliente o factura"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="h-12 w-full rounded-md border border-borde-campo bg-white px-3.5 text-azul-oscuro focus-visible:outline-2 focus-visible:outline-azul"
        />
      </div>

      {state.kind === "loading" ? (
        <p data-testid="facturas-cargando" role="status" className="text-gris">
          Cargando las facturas…
        </p>
      ) : state.kind === "error" ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="facturas-error">{state.message}</ErrorMessage>
          <Button testId="facturas-reintentar" onClick={() => { setState({ kind: "loading" }); setAttempt((n) => n + 1); }}>
            Reintentar
          </Button>
        </div>
      ) : state.data.items.length === 0 ? (
        <p data-testid="facturas-vacio" className="rounded-lg border border-borde bg-white p-4 text-gris">
          No hay facturas {filter === "all" && !search ? "todavía" : "con ese filtro"}.
        </p>
      ) : (
        <ResponsiveList
          label="Facturas"
          items={state.data.items}
          getKey={(i) => i.id}
          href={(i) => `/panel/facturas/${i.id}`}
          rowTestId={(i) => `facturas-fila-${i.id}`}
          columns={COLUMNS}
          card={(i) => (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-titulo text-lg font-bold text-azul-oscuro">
                  <NumberText item={i} /> · {i.customerName ?? "Sin cliente"}
                </p>
                <StatusText item={i} />
              </div>
              <p className="mt-1 text-gris">
                <span data-testid={`facturas-fecha-${i.id}`}>{shortDate(i.date)}</span> ·{" "}
                <span data-testid={`facturas-tipo-${i.id}`}>{TYPE_LABEL[i.type]}</span> · Total{" "}
                <span data-testid={`facturas-total-${i.id}`}>{pesos(i.total)}</span>
                {hasBalance(i) ? (
                  <>
                    {" "}· Saldo <span data-testid={`facturas-saldo-${i.id}`}>{pesos(i.balance)}</span>
                  </>
                ) : null}
              </p>
            </>
          )}
        />
      )}
    </div>
  );
}

function Figure({ testId, label, value }: { testId: string; label: string; value: string }) {
  return (
    <div data-testid={testId}>
      <dt className="text-gris">{label}</dt>
      <dd className="font-titulo text-2xl font-bold text-azul-oscuro">{value}</dd>
    </div>
  );
}
