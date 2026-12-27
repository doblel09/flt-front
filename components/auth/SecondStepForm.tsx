"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, verifySecondStep } from "@/lib/api/client";
import type { SessionDto } from "@/lib/api/types";
import { INCOMPLETE_CODE_MESSAGE, cleanCode, isCompleteCode } from "./CodeInput";

type Props = {
  onSuccess: (session: SessionDto) => void;
  /** El paso intermedio venció o ya no vale: hay que empezar por la contraseña. */
  onExpired: () => void;
};

export function SecondStepForm({ onSuccess, onExpired }: Props) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!isCompleteCode(code)) {
      setError(INCOMPLETE_CODE_MESSAGE);
      return;
    }

    setError(null);
    setLoading(true);
    try {
      onSuccess(await verifySecondStep(cleanCode(code)));
    } catch (e) {
      if (e instanceof ApiError && e.code === "SESION_INVALIDA") {
        onExpired();
        return;
      }
      setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <p className="text-gris">Abre tu aplicación de códigos y busca FLT Technologies.</p>
      <Field
        testId="segundo-paso-codigo"
        label="Código de 6 dígitos"
        code
        placeholder="000000"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      {error ? <ErrorMessage testId="segundo-paso-error">{error}</ErrorMessage> : null}
      <Button testId="segundo-paso-verificar" type="submit" loading={loading}>
        Verificar
      </Button>
    </form>
  );
}
