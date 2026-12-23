"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, getPublicBusiness } from "@/lib/api/client";
import type { PublicBusinessDto } from "@/lib/api/types";

export type BusinessState = { kind: "loading" } | { kind: "ok"; business: PublicBusinessDto } | { kind: "error"; message: string };

type Value = { state: BusinessState; reload: () => void };

const BusinessContext = createContext<Value>({ state: { kind: "loading" }, reload: () => {} });

/** Los datos públicos del negocio, leídos una vez para el encabezado, el pie, el botón de WhatsApp y Contacto. */
export function BusinessProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BusinessState>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "ok", business: await getPublicBusiness() });
    } catch (e) {
      setState({ kind: "error", message: e instanceof ApiError ? e.message : "No pudimos cargar los datos de contacto. Intenta de nuevo." });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void load();
  }, [load]);

  const value = useMemo(() => ({ state, reload: load }), [state, load]);
  return <BusinessContext.Provider value={value}>{children}</BusinessContext.Provider>;
}

export const useBusiness = () => useContext(BusinessContext);
