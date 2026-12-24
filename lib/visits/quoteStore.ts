import type { VisitQuoteDto } from "@/lib/api/types";

/**
 * El cálculo de la visita (TAR-08) se guarda en la pestaña, por punto: volver a la ubicación sin mover el punto no
 * lo repite, y el calendario y la revisión leen este resultado en vez de consultar.
 * La clave redondea a 4 decimales (unos 11 m), igual que la caché del servidor.
 */
const key = (latitude: number, longitude: number) => `flt-visit-quote:${latitude.toFixed(4)},${longitude.toFixed(4)}`;

export function getStoredQuote(latitude: number, longitude: number): VisitQuoteDto | null {
  try {
    const saved = window.sessionStorage.getItem(key(latitude, longitude));
    return saved ? (JSON.parse(saved) as VisitQuoteDto) : null;
  } catch {
    return null;
  }
}

export function storeQuote(latitude: number, longitude: number, quote: VisitQuoteDto): void {
  try {
    window.sessionStorage.setItem(key(latitude, longitude), JSON.stringify(quote));
  } catch {
    /* sin almacenamiento: se calcula de nuevo al volver */
  }
}
