"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, getPickupHours } from "@/lib/api/client";
import type { PickupDayDto } from "@/lib/api/types";

export type PickupHoursState = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; days: PickupDayDto[] };

const GENERIC = "No pudimos cargar las horas. Intenta de nuevo.";

/** Las horas con cupo de un punto de recogida en los próximos 14 días (solo los días que tienen alguna). `reload` vuelve a pedirlas. */
export function usePickupHours(pointId: string | null): { state: PickupHoursState; reload: () => void } {
  const [state, setState] = useState<PickupHoursState>({ kind: "idle" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!pointId) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- «cargando» al cambiar de punto
    setState({ kind: "loading" });
    getPickupHours(pointId).then(
      (hours) => {
        if (!cancelled) setState({ kind: "ready", days: hours.days.filter((d) => d.slots.length > 0) });
      },
      (e: unknown) => {
        if (!cancelled) setState({ kind: "error", message: e instanceof ApiError ? e.message : GENERIC });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pointId, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { state: pointId ? state : { kind: "idle" }, reload };
}
