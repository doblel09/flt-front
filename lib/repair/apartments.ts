/** 028.7: la cantidad de apartamentos (y la capacidad de una central) es opcional, un entero de 1 a 999. El servidor lo repite. */
export const MAX_APARTMENTS = 999;
export const APARTMENTS_ERROR = "Escribe un número entre 1 y 999.";

export function apartmentError(text: string): string | undefined {
  const t = text.trim();
  if (t === "") return undefined;
  if (!/^\d+$/.test(t)) return APARTMENTS_ERROR;
  const n = Number(t);
  return n >= 1 && n <= MAX_APARTMENTS ? undefined : APARTMENTS_ERROR;
}

/** El número escrito, o null si está vacío. Solo se llama con un texto ya validado. */
export function parseApartments(text: string): number | null {
  const t = text.trim();
  return t === "" ? null : Number(t);
}
