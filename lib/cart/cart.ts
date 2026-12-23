"use client";

import { useSyncExternalStore } from "react";

export type CartLine = { id: string; quantity: number };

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
    const lines = new Map<string, number>();
    for (const l of data as Partial<CartLine>[]) {
      if (typeof l !== "object" || l === null || typeof l.id !== "string" || !Number.isInteger(l.quantity) || (l.quantity as number) <= 0) continue;
      // Un carrito dañado o editado a mano nunca pasa de 10 por equipo ni repite equipos.
      lines.set(l.id, Math.min(MAX_QUANTITY, (lines.get(l.id) ?? 0) + (l.quantity as number)));
    }
    return [...lines].map(([id, quantity]) => ({ id, quantity }));
  } catch {
    return [];
  }
}

const storage = () => (typeof window === "undefined" ? null : window.localStorage);

/** Las líneas del carrito (id del equipo y cantidad). Siempre devuelve el mismo arreglo mientras no cambie el contenido. */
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

/** Agrega un equipo. Si ya estaba, suma la cantidad sin pasar de 10. */
export function addToCart(id: string, quantity: number): CartLine[] {
  const lines = readCart();
  const found = lines.find((l) => l.id === id);
  return write(found ? lines.map((l) => (l.id === id ? { id, quantity: clamp(l.quantity + quantity) } : l)) : [...lines, { id, quantity: clamp(quantity) }]);
}

/** Cambia las unidades de un equipo que ya está en el carrito (de 1 a 10). */
export function setQuantity(id: string, quantity: number): CartLine[] {
  return write(readCart().map((l) => (l.id === id ? { id, quantity: clamp(quantity) } : l)));
}

export function removeFromCart(id: string): CartLine[] {
  return write(readCart().filter((l) => l.id !== id));
}

/** Vacía el carrito: al enviar la orden. */
export function clearCart(): CartLine[] {
  return write([]);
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

/** Cuántas unidades hay en el carrito, para el contador del encabezado. En el servidor vale 0. */
export function useCartCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => cartCount(readCart()),
    () => 0,
  );
}

const EMPTY: CartLine[] = [];

/** Las líneas del carrito, al día cuando cambian. En el servidor está vacío. */
export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, readCart, () => EMPTY);
}
