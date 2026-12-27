"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, uploadProof } from "@/lib/api/client";
import type { TrackingDto, TrackingProofDto } from "@/lib/api/types";
import { proofProblem } from "@/lib/files/proof";
import { momentText } from "@/lib/tracking/moment";

const GENERIC = "No pudimos subir el comprobante. Inténtalo de nuevo.";

/**
 * El comprobante de la transferencia en Mi orden (026, TIE-03): el cliente sube una imagen o un PDF (se revisa tipo y tamaño en el
 * navegador; el servidor lo repite por su contenido). Muestra si está por revisar, aprobado o rechazado con su motivo.
 */
export function ProofCard({ code, proof, onUpdated }: { code: string; proof: TrackingProofDto; onUpdated: (order: TrackingDto) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (files: FileList | null) => {
    const file = files?.[0];
    if (input.current) input.current.value = "";
    if (!file) return;
    const problem = proofProblem(file);
    if (problem) {
      setError(problem);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      onUpdated(await uploadProof(code, file));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setUploading(false);
    }
  };

  const status = proof.status;
  const title =
    status === "Approved"
      ? "Aprobamos tu comprobante. Gracias por tu pago."
      : status === "PendingReview"
        ? "Recibimos tu comprobante. Lo estamos revisando."
        : status === "Rejected"
          ? "No pudimos aceptar tu comprobante."
          : "Sube el comprobante de tu transferencia.";
  const action = status === "PendingReview" ? "Reemplazar comprobante" : status === "Rejected" ? "Subir otro comprobante" : "Subir comprobante";
  const tone = status === "Approved" ? "text-verde" : status === "Rejected" ? "text-rojo" : "text-azul-oscuro";

  return (
    <section data-testid="orden-comprobante" data-status={status ?? "none"} className="flex flex-col gap-3 rounded-xl border border-borde bg-white p-5">
      <h2 className="font-titulo text-lg font-semibold text-azul-oscuro">Comprobante de pago</h2>
      <p data-testid="orden-comprobante-estado" className={`text-lg font-semibold ${tone}`}>
        {title}
      </p>
      {status === "PendingReview" && proof.uploadedAt ? (
        <p data-testid="orden-comprobante-fecha" className="text-gris">
          Lo subiste el {momentText(proof.uploadedAt).toLowerCase()}.
        </p>
      ) : null}
      {status === "Rejected" ? (
        <p data-testid="orden-comprobante-motivo" className="text-lg">
          Motivo: {proof.rejectionReason ?? "sin motivo"}
        </p>
      ) : null}
      {proof.canUpload ? (
        <>
          <p data-testid="orden-comprobante-ayuda" className="text-gris">
            JPG, PNG, WebP o PDF, de hasta 10 MB.
          </p>
          <input
            ref={input}
            data-testid="orden-comprobante-input"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => void choose(e.target.files)}
          />
          {uploading ? (
            <p data-testid="orden-comprobante-subiendo" role="status" className="text-gris">
              Subiendo el comprobante…
            </p>
          ) : null}
          {error ? <ErrorMessage testId="orden-comprobante-error">{error}</ErrorMessage> : null}
          <Button testId="orden-comprobante-subir" variant={status === null || status === "Rejected" ? "primary" : "outline"} disabled={uploading} className="self-start" onClick={() => input.current?.click()}>
            {action}
          </Button>
        </>
      ) : null}
    </section>
  );
}
