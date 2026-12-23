"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, setPassword } from "@/lib/api/client";
import { useIsClient, useLocationHash } from "@/lib/browser/location";

const MIN_LENGTH = 12;
const INVALID_LINK = "El enlace venció o ya se usó. Pide otro.";

/** «Crea tu contraseña»: el token viaja en el # del enlace, que el navegador no manda al servidor. */
export function SetPasswordForm() {
  const router = useRouter();
  const ready = useIsClient();
  const token = useLocationHash();
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ first?: string; second?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [linkIsInvalid, setLinkIsInvalid] = useState(false);
  const [loading, setLoading] = useState(false);

  // Antes de leer la dirección no se sabe si hay enlace: no se pinta nada para no mostrar un error falso.
  if (!ready) return null;

  if (!token || linkIsInvalid) {
    return (
      <>
        <ErrorMessage testId="contrasena-enlace-invalido">{INVALID_LINK}</ErrorMessage>
        <Link href="/acceso/recuperar" data-testid="contrasena-otro" className="self-start py-1 font-medium text-azul underline hover:text-azul-oscuro">
          Pedir otro enlace
        </Link>
      </>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;

    const errors: { first?: string; second?: string } = {};
    if (first.length < MIN_LENGTH) errors.first = `Usa al menos ${MIN_LENGTH} caracteres.`;
    else if (second !== first) errors.second = "Las contraseñas no son iguales.";
    setFieldErrors(errors);
    setError(null);
    if (errors.first || errors.second) return;

    setLoading(true);
    try {
      await setPassword(token, first, second);
      // El enlace ya se gastó: no se queda en la barra de direcciones ni en el historial.
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      router.replace("/acceso?aviso=contrasena");
    } catch (e) {
      if (e instanceof ApiError && e.code === "ENLACE_INVALIDO") setLinkIsInvalid(true);
      else setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <p data-testid="contrasena-ayuda" className="text-gris">
        Usa al menos 12 caracteres. Puede ser una frase.
      </p>
      <Field
        testId="contrasena-nueva"
        label="Contraseña nueva"
        type="password"
        autoComplete="new-password"
        value={first}
        error={fieldErrors.first}
        onChange={(e) => setFirst(e.target.value)}
      />
      <Field
        testId="contrasena-repetir"
        label="Repite la contraseña"
        type="password"
        autoComplete="new-password"
        value={second}
        error={fieldErrors.second}
        onChange={(e) => setSecond(e.target.value)}
      />
      {error ? <ErrorMessage testId="contrasena-error">{error}</ErrorMessage> : null}
      <Button testId="contrasena-guardar" type="submit" loading={loading}>
        Guardar contraseña
      </Button>
      <p data-testid="contrasena-aviso-sesiones" className="text-[15px] text-gris">
        Al guardarla se cerrará tu sesión en todos los equipos.
      </p>
    </form>
  );
}
