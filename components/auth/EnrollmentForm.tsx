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

const STEP_TITLE = "m-0 text-[17px] font-semibold";

/** Primer acceso: da de alta la app autenticadora (QR o clave escrita) y confirma con un código. */
export function EnrollmentForm({ onSuccess, onExpired }: Props) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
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

  async function copyKey(secretKey: string) {
    try {
      await navigator.clipboard.writeText(secretKey);
      setCopied(true);
    } catch {
      // Sin permiso para el portapapeles (por ejemplo, sin HTTPS): la clave sigue a la vista para copiarla a mano.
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
      <div className="flex flex-col items-start gap-5">
        <ErrorMessage testId="alta-error">{load.message}</ErrorMessage>
        <Button testId="alta-reintentar" onClick={() => void fetchKey()}>
          Reintentar
        </Button>
      </div>
    );
  }

  const { enrollment } = load;
  return (
    <form onSubmit={confirm} noValidate className="flex flex-col gap-5">
      <p className="m-0 text-gris">Solo lo harás una vez. Después entrarás con tu contraseña y un código de tu celular.</p>

      <h2 className={STEP_TITLE}>1. Instala una aplicación de códigos</h2>
      <p className="m-0 text-gris">Sirve Google Authenticator, Microsoft Authenticator o una similar.</p>

      <h2 className={STEP_TITLE}>2. Escanea este código</h2>
      <div data-testid="alta-qr" className="self-center rounded-lg border border-borde bg-white text-azul-oscuro">
        <QRCodeSVG value={enrollment.authenticatorUri} size={182} marginSize={2} fgColor="currentColor" title="Código QR para tu app autenticadora" />
      </div>
      <a href={enrollment.authenticatorUri} data-testid="alta-abrir-app" className="font-medium text-azul underline hover:text-azul-oscuro">
        Estoy en el celular: abrir la aplicación
      </a>

      <div className="flex flex-col gap-2">
        <span className="text-gris">¿No puedes escanearlo? Escribe esta clave en la aplicación:</span>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <code data-testid="alta-clave" className="font-mono text-base font-semibold">
            {spaced(enrollment.secretKey)}
          </code>
          <Button testId="alta-copiar" variant="outline" className="min-h-[46px]" onClick={() => void copyKey(enrollment.secretKey)}>
            {copied ? "Clave copiada" : "Copiar clave"}
          </Button>
        </div>
      </div>

      <h2 className={STEP_TITLE}>3. Escribe el código que aparece</h2>
      <Field
        testId="alta-codigo"
        label="Código de 6 dígitos"
        code
        placeholder="000000"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      {error ? <ErrorMessage testId="alta-error">{error}</ErrorMessage> : null}
      <Button testId="alta-confirmar" type="submit" loading={confirming}>
        Activar y continuar
      </Button>
    </form>
  );
}
