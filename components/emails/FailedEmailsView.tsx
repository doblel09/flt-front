"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getFailedEmails } from "@/lib/api/client";
import type { FailedEmailDto } from "@/lib/api/types";
import { attemptsLabel, formatLastAttempt, templateLabel } from "@/lib/emails/format";

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; emails: FailedEmailDto[] };

async function fetchState(): Promise<State> {
  try {
    return { kind: "ready", emails: await getFailedEmails() };
  } catch (e) {
    return { kind: "error", message: e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo." };
  }
}

const HEADERS = ["Correo", "Para", "Motivo", "Intentos", "Último intento"];

/** «Correos no enviados» (diseño panel-correos-no-enviados): los que ya no se volverán a intentar. */
export function FailedEmailsView() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    void fetchState().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const retry = () => {
    setState({ kind: "loading" });
    void fetchState().then(setState);
  };

  return (
    <section data-testid="correos-pagina" className="flex flex-col gap-4">
      <Link href="/panel" data-testid="correos-volver" className="self-start py-1 font-medium text-azul underline hover:text-azul-oscuro">
        Volver a Hoy
      </Link>
      <h1 data-testid="correos-titulo" className="font-titulo text-3xl font-bold text-azul-oscuro">
        Correos no enviados
      </h1>
      <Body state={state} retry={retry} />
    </section>
  );
}

function Body({ state, retry }: { state: State; retry: () => void }) {
  if (state.kind === "loading") {
    return (
      <p data-testid="correos-cargando" role="status" className="text-gris">
        Cargando correos…
      </p>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="correos-error">{state.message}</ErrorMessage>
        <Button testId="correos-reintentar" onClick={retry}>
          Reintentar
        </Button>
      </div>
    );
  }

  if (state.emails.length === 0) {
    return (
      <div data-testid="correos-vacio" className="rounded-xl border border-borde bg-white p-6">
        <p className="font-semibold text-azul-oscuro">Todos los correos salieron</p>
        <p className="mt-1 text-gris">Si alguno falla después de varios intentos, aparecerá aquí.</p>
      </div>
    );
  }

  const now = new Date();
  return (
    <>
      <p data-testid="correos-intro" className="max-w-2xl text-gris">
        Ya no se volverán a intentar. Avisa a cada persona por otro medio o repite la acción que los generó.
      </p>

      {/* Computadora: tabla. */}
      <div className="hidden overflow-x-auto rounded-xl border border-borde bg-white md:block">
        <table data-testid="correos-tabla" className="w-full text-left">
          <thead>
            <tr className="border-b border-borde text-gris">
              {HEADERS.map((header) => (
                <th key={header} scope="col" className="px-6 py-4 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.emails.map((email) => (
              <tr key={email.id} data-testid={`correos-fila-${email.id}`} className="border-b border-borde last:border-b-0">
                <td className="px-6 py-4 font-semibold text-azul-oscuro">{templateLabel(email.template)}</td>
                <td className="px-6 py-4 text-azul-oscuro">{email.recipient}</td>
                <td className="px-6 py-4 text-rojo">{email.reason}</td>
                <td className="px-6 py-4 text-azul-oscuro">{email.attempts}</td>
                <td className="px-6 py-4 whitespace-nowrap text-azul-oscuro">{formatLastAttempt(email.lastAttemptAt, now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Celular: una tarjeta por correo. */}
      <ul data-testid="correos-tarjetas" className="flex flex-col gap-3 md:hidden">
        {state.emails.map((email) => (
          <li key={email.id} data-testid={`correos-tarjeta-${email.id}`} className="rounded-xl border border-borde bg-white p-5">
            <p className="font-semibold text-azul-oscuro">{templateLabel(email.template)}</p>
            <p className="break-all text-azul-oscuro">{email.recipient}</p>
            <p className="mt-3 text-rojo">{email.reason}</p>
            <p className="text-gris">
              {attemptsLabel(email.attempts)}. {formatLastAttempt(email.lastAttemptAt, now)}
            </p>
          </li>
        ))}
      </ul>

      <p data-testid="correos-pie" className="text-gris">
        Se muestran los 50 más recientes.<span className="hidden md:inline"> Solo el administrador ve esta página.</span>
      </p>
    </>
  );
}
