"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, login } from "@/lib/api/client";
import type { LoginStep } from "@/lib/api/types";

export function LoginForm({ onStep }: { onStep: (step: LoginStep) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Escribe tu correo y tu contraseña.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const result = await login(email.trim(), password);
      onStep(result.step);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Field testId="acceso-correo" label="Correo" type="email" autoComplete="username" placeholder="nombre@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field
        testId="acceso-contrasena"
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error ? <ErrorMessage testId="acceso-error">{error}</ErrorMessage> : null}
      <Button testId="acceso-entrar" type="submit" loading={loading}>
        Continuar
      </Button>
      <p className="text-[15px] text-gris">Después te pediremos el código de tu aplicación.</p>
      <Link href="/acceso/recuperar" data-testid="acceso-olvide" className="self-start py-1 font-medium text-azul underline hover:text-azul-oscuro">
        Olvidé mi contraseña
      </Link>
    </form>
  );
}
