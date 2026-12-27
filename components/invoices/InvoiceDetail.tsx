"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import {
  ApiError, downloadInvoicePdf, getInvoice, issueInvoice, registerInvoicePayment, sendInvoice, voidInvoice,
} from "@/lib/api/client";
import type { InvoiceDto } from "@/lib/api/types";
import { momentText } from "@/lib/tracking/moment";
import { pesos } from "@/lib/visits/money";
import { InvoiceForm } from "./InvoiceForm";
import { shortDate, STATUS_LABEL, STATUS_STYLE, TYPE_LABEL, whatsAppLink } from "./labels";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; invoice: InvoiceDto };

/** Factura (015, diseño factura): líneas, totales, pagos, garantía y las acciones según su estado. La dirección completa solo sale en el PDF. */
export function InvoiceDetail({ id }: { id: string }) {
  const [state, setState] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [editing, setEditing] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"Cash" | "Transfer">("Cash");

  useEffect(() => {
    let cancelled = false;
    getInvoice(id).then(
      (invoice) => {
        if (!cancelled) setState({ kind: "ready", invoice });
      },
      (e: unknown) => {
        if (!cancelled) setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const run = async (action: () => Promise<InvoiceDto>, after?: () => void) => {
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      const invoice = await action();
      setState({ kind: "ready", invoice });
      after?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  if (state.kind === "loading")
    return (
      <p data-testid="factura-cargando" role="status" className="text-gris">
        Cargando la factura…
      </p>
    );

  if (state.kind === "error")
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="factura-error-carga">{state.message}</ErrorMessage>
        <Button testId="factura-reintentar" onClick={() => { setState({ kind: "loading" }); setAttempt((n) => n + 1); }}>
          Reintentar
        </Button>
      </div>
    );

  const { invoice } = state;
  const isDraft = invoice.status === "Draft";
  const isVoided = invoice.status === "Voided";
  const canPay = invoice.status === "Issued" || invoice.status === "PartiallyPaid";

  if (isDraft && editing) return <InvoiceForm invoice={invoice} onCancel={() => setEditing(false)} onSaved={(saved) => { setState({ kind: "ready", invoice: saved }); setEditing(false); }} />;

  const whatsApp =
    !isDraft && invoice.number && invoice.customerPhone
      ? whatsAppLink(invoice.customerPhone, invoice.number, pesos(invoice.total), pesos(invoice.balance))
      : null;

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const blob = await downloadInvoicePdf(invoice.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `factura-${invoice.number ?? invoice.id}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  const sendPayment = () => {
    const value = Number(amount.replace(",", "."));
    if (amount.trim() === "" || !Number.isFinite(value) || value <= 0) {
      setError("Escribe el monto recibido, mayor que cero.");
      return;
    }
    void run(() => registerInvoicePayment(invoice.id, value, method), () => setAmount(""));
  };

  const sendVoid = () => {
    if (reason.trim().length === 0) {
      setReasonError("Escribe el motivo de la anulación.");
      return;
    }
    setReasonError(undefined);
    void run(() => voidInvoice(invoice.id, reason.trim()), () => { setVoiding(false); setReason(""); });
  };

  return (
    <div className="flex flex-col gap-6">
      <Link data-testid="factura-volver" href="/panel/facturas" className="w-fit py-1 font-medium text-azul underline">
        Volver a facturas
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p data-testid="factura-tipo" className="text-gris">
            Factura de {TYPE_LABEL[invoice.type].toLowerCase()}
            {invoice.orderNumber ? ` · Orden ${invoice.orderNumber}` : ""}
          </p>
          <h1 data-testid="factura-numero" className="font-titulo text-3xl font-bold text-azul-oscuro">
            {invoice.number ? `Factura ${invoice.number}` : "Borrador, sin número"}
          </h1>
          <p data-testid="factura-fecha" className="text-gris">
            {shortDate(invoice.issuedAt ?? invoice.createdAt)}
          </p>
        </div>
        <span data-testid="factura-estado" className={`rounded-full border border-borde bg-white px-3 py-1 text-sm font-semibold ${STATUS_STYLE[invoice.status]}`}>
          {STATUS_LABEL[invoice.status]}
        </span>
      </div>

      {error ? <ErrorMessage testId="factura-error">{error}</ErrorMessage> : null}
      {sent ? (
        <p data-testid="factura-enviada" role="status" className="rounded-[10px] border border-verde bg-white px-5 py-3.5 font-semibold text-verde">
          Factura enviada a {invoice.customerEmail}.
        </p>
      ) : null}
      {isVoided ? (
        <p data-testid="factura-motivo-anulacion" className="rounded-lg border border-rojo bg-white px-4 py-3 text-rojo">
          Anulada. Motivo: {invoice.voidReason}
        </p>
      ) : null}

      {/* Una columna en celular y tableta; dos desde 1024 px: datos a la izquierda, acciones a la derecha (RSP-04). */}
      <div data-testid="factura-columnas" className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-6">
      <Card title="Cliente">
        <Row testId="factura-cliente" label="Nombre" value={invoice.customerName ?? "Sin nombre"} />
        {invoice.customerPhone ? <Row testId="factura-cliente-celular" label="Celular" value={invoice.customerPhone} /> : null}
        {invoice.customerEmail ? <Row testId="factura-cliente-correo" label="Correo" value={invoice.customerEmail} /> : null}
      </Card>

      <Card title="Detalle">
        {invoice.lines.length === 0 ? <p className="text-gris">Sin líneas.</p> : null}
        {invoice.lines.map((l) => (
          <div key={l.id} data-testid={`factura-linea-${l.id}`} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-borde py-2">
            <span className="text-azul-oscuro">{l.description}</span>
            <span className="text-gris">
              {l.quantity} × {pesos(l.unitPrice)} = <span className="font-semibold text-azul-oscuro">{pesos(l.total)}</span>
            </span>
          </div>
        ))}
        <Row testId="factura-subtotal" label="Subtotal" value={pesos(invoice.subtotal)} />
        {invoice.travelFee > 0 ? <Row testId="factura-distancia" label="Distancia" value={pesos(invoice.travelFee)} /> : null}
        {invoice.discount > 0 ? <Row testId="factura-descuento" label="Descuento" value={`−${pesos(invoice.discount)}`} /> : null}
        {invoice.evaluationDiscount > 0 ? (
          <Row testId="factura-descuento-evaluacion" label="Descuento por evaluación" value={`−${pesos(invoice.evaluationDiscount)}`} />
        ) : null}
        <Row testId="factura-total" label="Total" value={pesos(invoice.total)} />
        {!isDraft && !isVoided ? (
          <>
            <Row testId="factura-pagado" label="Pagado" value={pesos(invoice.paid)} />
            <Row testId="factura-saldo" label="Saldo pendiente" value={pesos(invoice.balance)} />
          </>
        ) : null}
      </Card>

      {invoice.payments.length > 0 ? (
        <Card title="Pagos">
          {invoice.payments.map((p) => (
            <Row
              key={p.id}
              testId={`factura-pago-${p.id}`}
              label={`${p.method === "Cash" ? "Efectivo" : "Transferencia"}, ${momentText(p.createdAt)}`}
              value={pesos(p.amount)}
            />
          ))}
        </Card>
      ) : null}

      <div data-testid="factura-garantia">
      <Card title={invoice.warranty.title}>
        <p className="text-gris">
          {invoice.warranty.included ? invoice.warranty.text ?? invoice.warranty.title : "Se vende sin garantía."}
          {!invoice.warranty.included && isDraft && !invoice.warranty.isConfigured ? " Configura la garantía en Ajustes." : ""}
        </p>
      </Card>
      </div>

      </div>
      <div className="flex flex-col gap-6">
      {canPay ? (
        <Card title="Registrar pago">
          <div className="flex flex-col gap-3">
            <Field testId="factura-pago-monto" label="Monto recibido (RD$)" inputMode="decimal" value={amount} placeholder={String(invoice.balance)} onChange={(e) => setAmount(e.target.value)} />
            <label className="flex flex-col gap-1.5 font-semibold text-azul-oscuro">
              Método
              <select data-testid="factura-pago-metodo" value={method} onChange={(e) => setMethod(e.target.value as "Cash" | "Transfer")} className="h-12 rounded-md border border-borde-campo bg-white px-3 font-normal">
                <option value="Cash">Efectivo</option>
                <option value="Transfer">Transferencia</option>
              </select>
            </label>
            <Button testId="factura-pago-registrar" variant="outline" loading={busy} className="self-start" onClick={sendPayment}>
              Registrar pago
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {isDraft ? (
          <>
            <Button testId="factura-emitir" loading={busy} onClick={() => void run(() => issueInvoice(invoice.id))}>
              Emitir factura
            </Button>
            <Button testId="factura-editar" variant="outline" disabled={busy} onClick={() => setEditing(true)}>
              Editar borrador
            </Button>
          </>
        ) : (
          <>
            <Button testId="factura-pdf" variant="outline" disabled={busy} onClick={() => void download()}>
              Descargar PDF
            </Button>
            {!isVoided && invoice.customerEmail ? (
              <Button testId="factura-enviar" variant="outline" loading={busy} onClick={() => void run(() => sendInvoice(invoice.id), () => setSent(true))}>
                Enviar por correo
              </Button>
            ) : null}
            {!isVoided && whatsApp ? (
              <a
                data-testid="factura-whatsapp"
                href={whatsApp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[52px] items-center rounded-md border border-azul bg-white px-5 font-semibold text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
              >
                Enviar por WhatsApp
              </a>
            ) : null}
          </>
        )}
        {!isVoided && !voiding ? (
          <Button testId="factura-anular" variant="outline" disabled={busy} onClick={() => { setVoiding(true); setError(null); }}>
            Anular factura
          </Button>
        ) : null}
      </div>

      {voiding && !isVoided ? (
        <Card title="Anular la factura">
          <p className="mb-3 text-gris">La factura conserva su número y sale de los totales.</p>
          <Field testId="factura-anular-motivo" label="Motivo de la anulación" value={reason} error={reasonError} maxLength={300} onChange={(e) => setReason(e.target.value)} />
          <div className="mt-3 flex gap-3">
            <Button testId="factura-anular-confirmar" loading={busy} onClick={sendVoid}>
              Anular la factura
            </Button>
            <Button testId="factura-anular-volver" variant="outline" disabled={busy} onClick={() => setVoiding(false)}>
              Volver
            </Button>
          </div>
        </Card>
      ) : null}
      </div>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-xl border border-borde bg-white p-5">
      <h2 className="mb-2 font-titulo text-lg font-semibold text-azul-oscuro">{title}</h2>
      {children}
    </section>
  );
}

function Row({ testId, label, value }: { testId: string; label: string; value: string }) {
  return (
    <div data-testid={testId} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-borde py-2 last:border-b-0">
      <span className="text-gris">{label}</span>
      <span className="font-semibold text-azul-oscuro">{value}</span>
    </div>
  );
}
