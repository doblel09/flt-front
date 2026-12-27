"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, deliverOrder, getProofFile, verifyProof } from "@/lib/api/client";
import type { OrderDetailDto, ProofStatus } from "@/lib/api/types";
import { momentText } from "@/lib/tracking/moment";
import { pesos } from "@/lib/visits/money";
import { Card, Row } from "./parts";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";
const PROOF_LABEL: Record<ProofStatus, string> = { PendingReview: "Por revisar", Approved: "Aprobado", Rejected: "Rechazado" };

function sizeText(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Comprobante de una transferencia en el panel (026, TIE-03): se abre con una URL temporal en otra pestaña y quien tiene el área
 * lo aprueba o lo rechaza con un motivo obligatorio. Solo en órdenes que se pagan por transferencia.
 */
export function PaymentProofCard({ order, onUpdated }: { order: OrderDetailDto; onUpdated: (order: OrderDetailDto) => void }) {
  const proof = order.proof ?? null;
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (order.paymentMethod !== "Transfer") return null;

  if (!proof)
    return (
      <Card title="Comprobante">
        <p data-testid="detalle-comprobante-vacio" className="text-gris">
          El cliente todavía no subió el comprobante.
        </p>
      </Card>
    );

  const view = async () => {
    setError(null);
    try {
      const file = await getProofFile(proof.id);
      window.open(file.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    }
  };

  const verify = async (approve: boolean) => {
    const text = reason.trim();
    if (!approve && !text) {
      setReasonError("Escribe el motivo del rechazo.");
      return;
    }
    setBusy(true);
    setError(null);
    setReasonError(undefined);
    try {
      onUpdated(await (approve ? verifyProof(proof.id, true) : verifyProof(proof.id, false, text)));
      setRejecting(false);
      setReason("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Comprobante">
      <div data-testid="detalle-comprobante" data-status={proof.status} className="flex flex-col">
        <Row testId="detalle-comprobante-estado" label="Estado" value={PROOF_LABEL[proof.status]} />
        <Row testId="detalle-comprobante-archivo" label="Archivo" value={`${proof.fileName} (${sizeText(proof.size)})`} />
        <Row testId="detalle-comprobante-subido" label="Subido" value={momentText(proof.uploadedAt)} />
        {proof.status === "Rejected" ? <Row testId="detalle-comprobante-rechazo" label="Motivo del rechazo" value={proof.rejectionReason ?? "sin motivo"} /> : null}
        {proof.verifiedAt ? <Row testId="detalle-comprobante-verificado" label={`Verificado${proof.verifiedBy ? ` por ${proof.verifiedBy}` : ""}`} value={momentText(proof.verifiedAt)} /> : null}
      </div>
      {error ? <ErrorMessage testId="detalle-comprobante-error">{error}</ErrorMessage> : null}
      <div className="mt-3 flex flex-wrap gap-3">
        <Button testId="detalle-comprobante-ver" variant="outline" disabled={busy} onClick={() => void view()}>
          Ver comprobante
        </Button>
        {proof.status === "PendingReview" && !rejecting ? (
          <>
            <Button testId="detalle-comprobante-aprobar" loading={busy} onClick={() => void verify(true)}>
              Aprobar
            </Button>
            <Button testId="detalle-comprobante-rechazar" variant="outline" disabled={busy} onClick={() => { setRejecting(true); setError(null); }}>
              Rechazar
            </Button>
          </>
        ) : null}
      </div>
      {proof.status === "PendingReview" && rejecting ? (
        <div role="group" aria-label="Rechazar el comprobante" className="mt-4 flex flex-col gap-3">
          <Field testId="detalle-comprobante-motivo" label="Motivo del rechazo" value={reason} maxLength={300} error={reasonError} onChange={(e) => setReason(e.target.value)} />
          <div className="flex flex-wrap gap-3">
            <Button testId="detalle-comprobante-rechazo-confirmar" loading={busy} onClick={() => void verify(false)}>
              Rechazar el comprobante
            </Button>
            <Button testId="detalle-comprobante-rechazo-volver" variant="outline" disabled={busy} onClick={() => { setRejecting(false); setReasonError(undefined); }}>
              Volver
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/**
 * Entrega de una orden de tienda (026, TIE-04): con efectivo, el vendedor confirma que recibió el total; con transferencia,
 * el comprobante debe estar aprobado. Mientras falte el pago, el botón queda deshabilitado con el motivo.
 */
export function DeliverCard({ order, onUpdated }: { order: OrderDetailDto; onUpdated: (order: OrderDetailDto) => void }) {
  const [cashReceived, setCashReceived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (order.status !== "Pending") return null;

  const cash = order.paymentMethod === "Cash";
  const reason = cash
    ? cashReceived ? null : "Confirma que recibiste el efectivo para entregarla."
    : order.proof?.status === "Approved" ? null : "Verifica el comprobante de la transferencia para entregarla.";

  const deliver = async () => {
    setBusy(true);
    setError(null);
    try {
      onUpdated(await deliverOrder(order.id, cash ? true : undefined));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Entrega">
      <p className="text-gris">Al entregarla, la orden queda como entregada y ya no se cancela ni se libera.</p>
      {cash ? (
        <label data-testid="detalle-efectivo" className="mt-3 flex min-h-11 items-center gap-3 font-semibold text-azul-oscuro">
          <input data-testid="detalle-efectivo-confirmar" type="checkbox" checked={cashReceived} onChange={(e) => setCashReceived(e.target.checked)} className="size-5 accent-azul" />
          Recibí {pesos(order.total ?? 0)} en efectivo
        </label>
      ) : null}
      {error ? <ErrorMessage testId="detalle-entregar-error">{error}</ErrorMessage> : null}
      <Button testId="detalle-entregar" loading={busy} disabled={reason !== null} className="mt-3 self-start" onClick={() => void deliver()}>
        Marcar entregada
      </Button>
      {reason ? (
        <p data-testid="detalle-entregar-motivo" className="mt-2 text-gris">
          {reason}
        </p>
      ) : null}
    </Card>
  );
}
