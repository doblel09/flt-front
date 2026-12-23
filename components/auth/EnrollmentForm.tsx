"use client";

import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, confirmEnrollment, startEnrollment } from "@/lib/api/client";
import type { EnrollmentDto, SessionDto } from "@/lib/api/types";
import { INCOMPLETE_CODE_MESSAGE, cleanCode, isCompleteCode } from "./CodeInput";

type Props = {
  onSuccess: (session: SessionDto) => void;
  /** El paso intermedio venció o ya no vale: hay que empezar por la contraseña. */
  onExpired: () => void;
};

type Load = { kind: "loading" } | { kind: "ready"; enrollment: EnrollmentDto } | { kind: "error"; message: string };

const spaced = (key: string) => key.replace(/(.{4})/g, "$1 ").trim();

const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");

/** Primer acceso: da de alta la app autenticadora (QR o clave escrita) y confirma con un código. */
export function EnrollmentForm({ onSuccess, onExpired }: Props) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Pedir la clave la cambia en el servidor: se pide una sola vez aunque React monte el componente dos veces (desarrollo).
  const requested = useRef(false);

  const fetchKey = useCallback(async () => {
    setLoad({ kind: "loading" });
    try {
      setLoad({ kind: "ready", enrollment: await startEnrollment() });
    } catch (e) {
      if (e instanceof ApiError && e.code === "SESION_INVALIDA") {
        onExpired();
        return;
      }
      setLoad({ kind: "error", message: messageOf(e) });
    }
  }, [onExpired]);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    void fetchKey();
  }, [fetchKey]);

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!isCompleteCode(code)) {
      setError(INCOMPLETE_CODE_MESSAGE);
      return;
    }

    setError(null);
    setConfirming(true);
    try {
      onSuccess(await confirmEnrollment(cleanCode(code)));
    } catch (e) {
      if (e instanceof ApiError && e.code === "SESION_INVALIDA") {
        onExpired();
        return;
      }
      setError(messageOf(e));
    } finally {
      setConfirming(false);
    }
  }

  if (load.kind === "loading") {
    return (
      <p data-testid="alta-cargando" role="status" className="text-gris">
        Preparando tu app autenticadora…
      </p>
    );
  }

  if (load.kind === "error") {
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="alta-error">{load.message}</ErrorMessage>
        <Button testId="alta-reintentar" onClick={() => void fetchKey()}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={confirm} noValidate className="flex flex-col gap-4">
      <p className="text-gris">
        Para entrar necesitas una app autenticadora (Google Authenticator, Microsoft Authenticator u otra). Escanea este código
        QR con ella, o escribe la clave a mano, y luego escribe el código de 6 dígitos que te muestre.
      </p>
      <div data-testid="alta-qr" className="self-center rounded-lg border border-borde bg-white p-3">
        <QRCodeSVG value={load.enrollment.authenticatorUri} size={176} title="Código QR para tu app autenticadora" />
      </div>
      <p className="text-center text-sm text-gris">
        Clave: <span data-testid="alta-clave" className="font-mono font-semibold tracking-wide text-azul-oscuro">{spaced(load.enrollment.secretKey)}</span>
      </p>
      <Field
        testId="alta-codigo"
        label="Código de 6 dígitos"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      {error ? <ErrorMessage testId="alta-error">{error}</ErrorMessage> : null}
      <Button testId="alta-confirmar" type="submit" loading={confirming}>
        Activar y entrar
      </Button>
    </form>
  );
}
