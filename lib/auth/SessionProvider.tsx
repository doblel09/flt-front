"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ApiError, getSession, logout } from "@/lib/api/client";
import type { UserDto } from "@/lib/api/types";

export type SessionStatus = "loading" | "authenticated" | "anonymous" | "error";

export type SessionContextValue = {
  status: SessionStatus;
  user?: UserDto;
  /** Solo con status "error": por qué no se pudo comprobar la sesión. */
  message?: string;
  signOut: () => Promise<void>;
  retry: () => void;
};

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession necesita estar dentro de SessionProvider.");
  return value;
}

type State = Pick<SessionContextValue, "status" | "user" | "message">;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const session = await getSession();
      setState({ status: "authenticated", user: session.user });
    } catch (e) {
      if (e instanceof ApiError && (e.code === "NO_AUTENTICADO" || e.code === "SESION_INVALIDA")) {
        setState({ status: "anonymous" });
      } else {
        setState({ status: "error", message: e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo." });
      }
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- comprobación inicial de la sesión en la API
    void load();
    // Next conserva el estado de /panel al salir (cacheComponents). Al ocultarse vuelve a "loading": si entra otra
    // persona en la misma pestaña, se comprueba su sesión en vez de reusar el estado de quien salió.
    return () => setState({ status: "loading" });
  }, [load]);

  const value = useMemo<SessionContextValue>(
    () => ({
      ...state,
      signOut: async () => {
        try {
          await logout();
        } catch {
          // Aunque falle, se sale: la API borra las cookies al cerrar y vencen solas si no llegó.
        } finally {
          setState({ status: "anonymous" });
        }
      },
      retry: () => void load(),
    }),
    [state, load],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
