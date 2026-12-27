"use client";

import { useSyncExternalStore } from "react";

const supported = () => typeof window !== "undefined" && typeof window.matchMedia === "function";

/** Sigue una consulta de medios. Sin `matchMedia` (servidor, pruebas) responde que no: primero celular. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      if (!supported()) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => (supported() ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/** Desde 768 px: las listas pasan de tarjetas a tabla y la agenda muestra la semana. */
export const useIsWide = () => useMediaQuery("(min-width: 768px)");

/** Desde 1024 px: barra lateral fija. */
export const useIsDesktop = () => useMediaQuery("(min-width: 1024px)");
