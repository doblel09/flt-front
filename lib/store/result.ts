import type { StoreOrderCreatedDto } from "@/lib/api/types";

const KEY = "flt-store-order";

/** La orden recién creada, para la pantalla de confirmación. Vive en la pestaña (sessionStorage): recargar la confirmación no la pierde. */
export function saveStoreResult(order: StoreOrderCreatedDto): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    /* sin almacenamiento: la confirmación no se podrá recargar, pero la orden ya existe */
  }
}

export function readStoreResult(): StoreOrderCreatedDto | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoreOrderCreatedDto) : null;
  } catch {
    return null;
  }
}
