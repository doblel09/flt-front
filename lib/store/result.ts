import type { StoreOrderCreatedDto } from "@/lib/api/types";

const KEY = "flt-store-order";

/** Cómo contactar al cliente: la orden no lo trae y el borrador ya se borró al enviar. */
export type StoreContact = { phone: string; email: string | null };
export type StoreResult = StoreOrderCreatedDto & { contact?: StoreContact };

/** La orden recién creada, para la pantalla de confirmación. Vive en la pestaña (sessionStorage): recargar la confirmación no la pierde. */
export function saveStoreResult(order: StoreOrderCreatedDto, contact?: StoreContact): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(contact ? { ...order, contact } : order));
  } catch {
    /* sin almacenamiento: la confirmación no se podrá recargar, pero la orden ya existe */
  }
}

export function readStoreResult(): StoreResult | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoreResult) : null;
  } catch {
    return null;
  }
}
