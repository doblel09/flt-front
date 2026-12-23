"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { Field } from "@/components/ui/Field";
import { ApiError, requestPasswordLink } from "@/lib/api/client";

/** «Cambia tu contraseña»: pide el enlace. Siempre termina en «Revisa tu correo», tenga o no cuenta el correo. */
export function RecoverForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    if (!email.trim()) {
      setError("Escribe tu correo.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await requestPasswordLink(email.trim());
      router.push("/acceso/recuperar/enviado");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <p data-testid="contrasena-explicacion" className="text-gris">
        Escribe el correo con el que entras al panel. Te enviaremos un enlace para crear una nueva.
      </p>
      <Field testId="contrasena-correo" label="Correo" type="email" autoComplete="username" placeholder="nombre@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      {error ? <ErrorMessage testId="contrasena-error">{error}</ErrorMessage> : null}
      <Button testId="contrasena-enviar" type="submit" loading={loading}>
        Enviar enlace
      </Button>
      <Link href="/acceso" data-testid="contrasena-volver" className="self-start py-1 font-medium text-azul underline hover:text-azul-oscuro">
        Volver a entrar
      </Link>
    </form>
  );
}
