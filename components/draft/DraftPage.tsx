"use client";

import { useCallback, useEffect, useState } from "react";
import { CompleteDraft } from "@/components/draft/CompleteDraft";
import { DraftInvalid } from "@/components/draft/DraftInvalid";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getDraft } from "@/lib/api/client";
import type { PublicDraftDto } from "@/lib/api/types";

type Load = { kind: "loading" } | { kind: "invalid" } | { kind: "error"; message: string } | { kind: "ready"; draft: PublicDraftDto };

/**
 * `/completar/<código>` (028.5): abre el borrador del chat con el código de la ruta. El código no se guarda en ningún lado:
 * ni en el almacenamiento del navegador ni en la pantalla; solo va en la llamada a la API.
 * Un enlace vencido, usado, anulado o inexistente da siempre el mismo aviso. Un fallo de red no: ese se puede reintentar.
 */
export function DraftPage({ code }: { code: string }) {
  const [state, setState] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- «cargando» al abrir y al reintentar
    setState({ kind: "loading" });
    getDraft(code).then(
      (draft) => {
        if (!cancelled) setState({ kind: "ready", draft });
      },
      (e: unknown) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.code === "ENLACE_NO_VALIDO") setState({ kind: "invalid" });
        else setState({ kind: "error", message: e instanceof ApiError ? e.message : "No pudimos abrir tu orden. Intenta de nuevo." });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [code, attempt]);

  const onInvalid = useCallback(() => setState({ kind: "invalid" }), []);

  if (state.kind === "invalid") return <DraftInvalid />;

  if (state.kind === "ready") return <CompleteDraft code={code} draft={state.draft} onInvalid={onInvalid} />;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-5 py-8">
      {state.kind === "loading" ? (
        <p data-testid="completar-cargando" role="status" className="font-titulo text-2xl font-semibold text-azul-oscuro">
          Abriendo tu orden…
        </p>
      ) : (
        <div className="flex flex-col items-start gap-4">
          <ErrorMessage testId="completar-error">{state.message}</ErrorMessage>
          <Button testId="completar-reintentar" onClick={() => setAttempt((n) => n + 1)}>
            Reintentar
          </Button>
        </div>
      )}
    </main>
  );
}
