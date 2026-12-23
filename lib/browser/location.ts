"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

/** false en el servidor y en la primera pasada del navegador: así no se pinta algo que depende de la dirección antes de leerla. */
export const useIsClient = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

/** El fragmento de la dirección (lo que va después del #), sin el #. Vacío en el servidor. */
export const useLocationHash = () =>
  useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => "",
  );

/** Un parámetro de la dirección (?nombre=valor), o null. Vacío en el servidor. */
export const useQueryParam = (name: string) =>
  useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(window.location.search).get(name),
    () => null,
  );
