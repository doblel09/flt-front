"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, eraseCustomerData } from "@/lib/api/client";
import { momentText } from "@/lib/tracking/moment";

const GENERIC = "Ocurrió un error inesperado. Intenta de nuevo.";

type Props = {
  orderId: string;
  /** Solo el administrador puede borrar; los demás roles, si ya se borró, ven solo la fecha. */
  canErase: boolean;
  /** Cuándo se borraron los datos (UTC), o null si todavía no. */
  erasedAt: string | null;
  /** Se llama al borrar, para que el detalle recargue la orden ya anonimizada. */
  onErased: () => void;
};

/** 016: borrar los datos del cliente de una orden, con confirmación de identidad. Solo se muestra al administrador. */
export function EraseCustomerData({ orderId, canErase, erasedAt, onErased }: Props) {
  const [done, setDone] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const date = done ?? erasedAt;
  if (!date && !canErase) return null;

  const erase = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await eraseCustomerData(orderId);
      setDone(result.erasedAt);
      setOpen(false);
      onErased();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col rounded-xl border border-borde bg-white p-5">
      <h2 className="mb-2 font-titulo text-lg font-semibold text-azul-oscuro">Datos del cliente</h2>
      {date ? (
        <p data-testid="borrado-fecha" className="text-gris">
          Datos borrados el {momentText(date)}
        </p>
      ) : (
        <>
          {!open ? (
            <>
              <p className="text-gris">Borra las fotos, la dirección y los datos personales del cliente. Las facturas se conservan.</p>
              <Button testId="borrado-abrir" variant="outline" className="mt-3 self-start" onClick={() => { setOpen(true); setConfirmed(false); setError(null); }}>
                Borrar datos del cliente
              </Button>
            </>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-gris">Esto borra los datos de todas las órdenes del cliente y no se puede deshacer.</p>
              <label className="flex items-start gap-3 font-semibold text-azul-oscuro">
                <input type="checkbox" data-testid="borrado-identidad" checked={confirmed} disabled={busy} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 size-5 shrink-0 accent-azul" />
                Confirmé la identidad de la persona
              </label>
              {error ? <ErrorMessage testId="borrado-error">{error}</ErrorMessage> : null}
              <div className="flex flex-wrap gap-3">
                <Button testId="borrado-confirmar" loading={busy} disabled={!confirmed} onClick={() => void erase()}>
                  Borrar los datos
                </Button>
                <Button testId="borrado-volver" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
                  Volver
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
