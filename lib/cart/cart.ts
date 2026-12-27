"use client";

import { useMemo, useSyncExternalStore } from "react";

/** La clase de una línea: un equipo se instala (021) y un electrónico se recoge (025). */
export type CartKind = "equipment" | "electronics";

/** Una línea del carrito. Sin `kind` es un equipo: así se guardaba antes del 025, y esas líneas se leen sin cambiarlas. */
export type CartLine = { id: string; quantity: number; kind?: "electronics" };

export const lineKind = (line: CartLine): CartKind => (line.kind === "electronics" ? "electronics" : "equipment");

/** Las líneas de una clase. */
export const linesOf = (lines: CartLine[], kind: CartKind) => lines.filter((l) => lineKind(l) === kind);

export const CART_KEY = "flt-cart";
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 10;

const listeners = new Set<() => void>();
let cached: { raw: string | null; lines: CartLine[] } = { raw: null, lines: [] };

function parse(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const lines = new Map<string, CartLine>();
    for (const l of data as Partial<CartLine>[]) {
      if (typeof l !== "object" || l === null || typeof l.id !== "string" || !Number.isInteger(l.quantity) || (l.quantity as number) <= 0) continue;
      // Un carrito dañado o editado a mano nunca pasa de 10 por producto ni repite productos.
      const quantity = Math.min(MAX_QUANTITY, (lines.get(l.id)?.quantity ?? 0) + (l.quantity as number));
      lines.set(l.id, l.kind === "electronics" ? { id: l.id, quantity, kind: "electronics" } : { id: l.id, quantity });
    }
    return [...lines.values()];
  } catch {
    return [];
  }
}

const storage = () => (typeof window === "undefined" ? null : window.localStorage);

/** Las líneas del carrito (id del producto y cantidad). Siempre devuelve el mismo arreglo mientras no cambie el contenido. */
export function readCart(): CartLine[] {
  let raw: string | null = null;
  try {
    raw = storage()?.getItem(CART_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (raw !== cached.raw) cached = { raw, lines: parse(raw) };
  return cached.lines;
}

const clamp = (n: number) => Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(n)));

function write(next: CartLine[]): CartLine[] {
  try {
    storage()?.setItem(CART_KEY, JSON.stringify(next));
  } catch {
    // Sin almacenamiento (modo privado lleno): el carrito no se guarda.
  }
  listeners.forEach((l) => l());
  return readCart();
}

/** Agrega un producto (un equipo por omisión). Si ya estaba, suma la cantidad sin pasar de 10. */
export function addToCart(id: string, quantity: number, kind: CartKind = "equipment"): CartLine[] {
  const lines = readCart();
  const found = lines.find((l) => l.id === id);
  const line = (q: number): CartLine => (kind === "electronics" ? { id, quantity: clamp(q), kind } : { id, quantity: clamp(q) });
  return write(found ? lines.map((l) => (l.id === id ? line(l.quantity + quantity) : l)) : [...lines, line(quantity)]);
}

/** Cambia las unidades de un producto que ya está en el carrito (de 1 a 10). */
export function setQuantity(id: string, quantity: number): CartLine[] {
  return write(readCart().map((l) => (l.id === id ? { ...l, quantity: clamp(quantity) } : l)));
}

export function removeFromCart(id: string): CartLine[] {
  return write(readCart().filter((l) => l.id !== id));
}

/** Vacía los equipos y deja los electrónicos: al enviar la orden de equipos. */
export function clearCart(): CartLine[] {
  return write(linesOf(readCart(), "electronics"));
}

/** Vacía los electrónicos y deja los equipos: al enviar la orden de tienda (025). */
export function clearElectronicsCart(): CartLine[] {
  return write(linesOf(readCart(), "equipment"));
}

/** Identifica el contenido del carrito: si cambia, la hora apartada con la duración anterior ya no sirve. */
export const cartSignature = (lines: CartLine[]) =>
  [...lines].sort((a, b) => a.id.localeCompare(b.id)).map((l) => `${l.id}:${l.quantity}`).join(",");

export const cartCount = (lines: CartLine[]) => lines.reduce((sum, l) => sum + l.quantity, 0);

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Cuántas unidades hay en el carrito (de las dos clases), para el contador del encabezado. En el servidor vale 0. */
export function useCartCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => cartCount(readCart()),
    () => 0,
  );
}

const EMPTY: CartLine[] = [];

/** Las líneas del carrito, al día cuando cambian. En el servidor está vacío. Con `kind`, solo las de esa clase. */
export function useCart(kind?: CartKind): CartLine[] {
  const all = useSyncExternalStore(subscribe, readCart, () => EMPTY);
  return useMemo(() => (kind ? linesOf(all, kind) : all), [all, kind]);
}
