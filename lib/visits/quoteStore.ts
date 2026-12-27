import type { VisitQuoteDto } from "@/lib/api/types";

/**
 * El cálculo de la visita (TAR-08) se guarda en la pestaña, por punto: volver a la ubicación sin mover el punto no
 * lo repite, y el calendario y la revisión leen este resultado en vez de consultar.
 * La clave redondea a 4 decimales (unos 11 m), igual que la caché del servidor.
 */
const key = (latitude: number, longitude: number, purpose?: VisitPurpose) =>
  `flt-visit-quote:${purpose === "Equipment" ? "equipment:" : ""}${latitude.toFixed(4)},${longitude.toFixed(4)}`;

/** Para qué se cotiza (EQU-06): la compra de equipos no cobra distancia, así que su cálculo se guarda aparte del de una reparación. */
export type VisitPurpose = "Equipment" | "Repair";

export function getStoredQuote(latitude: number, longitude: number, purpose?: VisitPurpose): VisitQuoteDto | null {
  try {
    const saved = window.sessionStorage.getItem(key(latitude, longitude, purpose));
    return saved ? (JSON.parse(saved) as VisitQuoteDto) : null;
  } catch {
    return null;
  }
}

export function storeQuote(latitude: number, longitude: number, quote: VisitQuoteDto, purpose?: VisitPurpose): void {
  try {
    window.sessionStorage.setItem(key(latitude, longitude, purpose), JSON.stringify(quote));
  } catch {
    /* sin almacenamiento: se calcula de nuevo al volver */
  }
}
