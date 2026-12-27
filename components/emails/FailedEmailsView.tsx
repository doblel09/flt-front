"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ResponsiveList } from "@/components/panel/ResponsiveList";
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

      <ResponsiveList
        label="Correos no enviados"
        items={state.emails}
        getKey={(e) => e.id}
        rowTestId={(e) => `correos-fila-${e.id}`}
        cardTestId={(e) => `correos-tarjeta-${e.id}`}
        tableTestId="correos-tabla"
        columns={[
          { key: "template", header: "Correo", cell: (e) => templateLabel(e.template) },
          { key: "recipient", header: "Para", cell: (e) => e.recipient },
          { key: "reason", header: "Motivo", cell: (e) => <span className="text-rojo">{e.reason}</span> },
          { key: "attempts", header: "Intentos", cell: (e) => e.attempts },
          { key: "last", header: "Último intento", cell: (e) => <span className="whitespace-nowrap">{formatLastAttempt(e.lastAttemptAt, now)}</span> },
        ]}
        card={(e) => (
          <>
            <p className="font-semibold text-azul-oscuro">{templateLabel(e.template)}</p>
            <p className="break-all text-azul-oscuro">{e.recipient}</p>
            <p className="mt-3 text-rojo">{e.reason}</p>
            <p className="text-gris">
              {attemptsLabel(e.attempts)}. {formatLastAttempt(e.lastAttemptAt, now)}
            </p>
          </>
        )}
      />

      <p data-testid="correos-pie" className="text-gris">
        Se muestran los 50 más recientes.<span className="hidden md:inline"> Solo el administrador ve esta página.</span>
      </p>
    </>
  );
}
