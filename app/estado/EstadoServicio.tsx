"use client";

import { useCallback, useEffect, useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { MensajeError } from "@/components/ui/MensajeError";
import { ApiError, obtenerSalud } from "@/lib/api/cliente";
import type { SaludDto } from "@/lib/api/tipos";

type Estado =
  | { tipo: "cargando" }
  | { tipo: "ok"; salud: SaludDto }
  | { tipo: "error"; mensaje: string };

/** Muestra la hora tal como la manda la API: ya viene en Santo Domingo. */
function formatearHora(iso: string) {
  return iso.slice(11, 16);
}

export function EstadoServicio() {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });

  const consultar = useCallback(async () => {
    setEstado({ tipo: "cargando" });
    try {
      setEstado({ tipo: "ok", salud: await obtenerSalud() });
    } catch (e) {
      setEstado({ tipo: "error", mensaje: e instanceof ApiError ? e.mensaje : "Ocurrió un error inesperado. Intenta de nuevo." });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void consultar();
  }, [consultar]);

  if (estado.tipo === "cargando") {
    return (
      <p data-testid="estado-cargando" role="status" className="text-gris">
        Consultando el servicio…
      </p>
    );
  }

  if (estado.tipo === "error") {
    return (
      <div className="flex flex-col items-start gap-4">
        <MensajeError testId="estado-error">{estado.mensaje}</MensajeError>
        <Boton testId="estado-reintentar" onClick={consultar}>
          Reintentar
        </Boton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <p data-testid="estado-ok" className="font-semibold text-verde">
        El servicio está disponible
      </p>
      <p className="text-sm text-gris">
        Hora en Santo Domingo: <span data-testid="estado-hora">{formatearHora(estado.salud.horaSantoDomingo)}</span>
      </p>
    </div>
  );
}
