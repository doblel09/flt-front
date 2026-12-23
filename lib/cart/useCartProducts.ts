"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getProduct } from "@/lib/api/client";
import type { ProductDetailDto } from "@/lib/api/types";
import type { CartLine } from "./cart";

export type ProductState = { kind: "loading" } | { kind: "ok"; product: ProductDetailDto } | { kind: "gone" } | { kind: "error"; message: string };
export type CartEntry = { line: CartLine; state: ProductState };

const GENERIC = "No pudimos revisar tu carrito. Intenta de nuevo.";

/**
 * Cada línea del carrito contra el catálogo (EQU-02): el precio, el nombre y la foto vienen de la API, no del navegador.
 * Un equipo inactivo o inexistente llega como «gone». Se pregunta una sola vez por equipo; cambiar las unidades no vuelve a preguntar.
 */
export function useCartProducts(lines: CartLine[]): { entries: CartEntry[]; reload: () => void } {
  const [states, setStates] = useState<Record<string, ProductState>>({});
  const [attempt, setAttempt] = useState(0);
  const ids = lines.map((l) => l.id).join("|");
  const mounted = useRef(true);
  const requested = useRef(new Set<string>());

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    for (const id of ids === "" ? [] : ids.split("|")) {
      // Mientras llega la respuesta (o si ya llegó) no se vuelve a preguntar por el mismo equipo.
      if (requested.current.has(id)) continue;
      requested.current.add(id);
      getProduct(id).then(
        (product) => mounted.current && setStates((s) => ({ ...s, [id]: { kind: "ok", product } })),
        (e: unknown) => {
          if (!mounted.current) return;
          if (e instanceof ApiError && e.code === "PRODUCTO_NO_ENCONTRADO") setStates((s) => ({ ...s, [id]: { kind: "gone" } }));
          else setStates((s) => ({ ...s, [id]: { kind: "error", message: e instanceof ApiError ? e.message : GENERIC } }));
        },
      );
    }
  }, [ids, attempt]);

  const reload = useCallback(() => {
    setStates((s) => {
      for (const [id, v] of Object.entries(s)) if (v.kind === "error") requested.current.delete(id);
      return Object.fromEntries(Object.entries(s).filter(([, v]) => v.kind !== "error"));
    });
    setAttempt((n) => n + 1);
  }, []);

  return { entries: lines.map((line) => ({ line, state: states[line.id] ?? { kind: "loading" } })), reload };
}

/** Por qué un equipo no deja continuar (EQU-02), o `null` si está bien. */
export function lineProblem(entry: CartEntry): string | null {
  const { state } = entry;
  if (state.kind === "gone") return "Este equipo ya no está disponible. Quítalo para continuar.";
  if (state.kind !== "ok") return null;
  if (!state.product.available) return "Agotado. Quítalo para continuar.";
  if (state.product.installMinutes <= 0) return "Este equipo no se ordena en línea porque su instalación se coordina aparte. Escríbenos por WhatsApp.";
  return null;
}

/** El carrito puede avanzar: todos los equipos revisados y sin problema. */
export const cartReady = (entries: CartEntry[]) => entries.length > 0 && entries.every((e) => e.state.kind === "ok" && lineProblem(e) === null);

/** Lo que cuestan los equipos buenos del carrito. */
export const equipmentSubtotal = (entries: CartEntry[]) =>
  entries.reduce((sum, e) => (e.state.kind === "ok" && lineProblem(e) === null ? sum + e.state.product.price * e.line.quantity : sum), 0);
