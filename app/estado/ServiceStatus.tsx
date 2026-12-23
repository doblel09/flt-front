"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { ApiError, getHealth } from "@/lib/api/client";
import type { HealthDto } from "@/lib/api/types";

type State =
  | { kind: "loading" }
  | { kind: "ok"; health: HealthDto }
  | { kind: "error"; message: string };

/** Muestra la hora tal como la manda la API: ya viene en Santo Domingo. */
function formatTime(iso: string) {
  return iso.slice(11, 16);
}

export function ServiceStatus() {
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "ok", health: await getHealth() });
    } catch (e) {
      setState({ kind: "error", message: e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo." });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void load();
  }, [load]);

  if (state.kind === "loading") {
    return (
      <p data-testid="estado-cargando" role="status" className="text-gris">
        Consultando el servicio…
      </p>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorMessage testId="estado-error">{state.message}</ErrorMessage>
        <Button testId="estado-reintentar" onClick={load}>
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <p data-testid="estado-ok" className="font-semibold text-verde">
        El servicio está disponible
      </p>
      <p className="text-sm text-gris">
        Hora en Santo Domingo: <span data-testid="estado-hora">{formatTime(state.health.santoDomingoTime)}</span>
      </p>
    </div>
  );
}
