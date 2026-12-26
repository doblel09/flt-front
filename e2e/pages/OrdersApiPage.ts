import type { APIRequestContext } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";
const POINT = { latitude: 18.4861, longitude: -69.8312 };

export type CreatedOrder = { id: string; number: string; trackingCode: string };

/**
 * Crea solicitudes de reparación por la API, con el mismo orden que sigue la pantalla (marca, hora apartada, solicitud).
 * El formulario de cuatro pasos ya lo recorre cierre-reparacion; aquí solo se necesita una orden de partida para
 * ejercitar lo que el equipo y el cliente hacen después.
 */
export class OrdersApiPage {
  constructor(private readonly request: APIRequestContext) {}

  /** Las horas libres de un día (08:00, 08:30…), tal como las ve el cliente. */
  async freeHours(date: string): Promise<string[]> {
    const response = await this.request.post(`${API_URL}/v1/visits/slots`, { data: POINT });
    const body = (await response.json()) as { days: { date: string; slots: { start: string }[] }[] };
    return body.days.find((d) => d.date === date)?.slots.map((s) => s.start) ?? [];
  }

  /** Las fechas con horas libres, de la más cercana a la más lejana. */
  async daysWithHours(): Promise<string[]> {
    const response = await this.request.post(`${API_URL}/v1/visits/slots`, { data: POINT });
    const body = (await response.json()) as { days: { date: string; slots: unknown[] }[] };
    return body.days.filter((d) => d.slots.length > 0).map((d) => d.date);
  }

  /** `extra` suma o cambia campos de la solicitud (por ejemplo, `propertyType: "Building"` y `apartmentCount`). */
  async create(date: string, start: string, email: string, extra: Record<string, unknown> = {}): Promise<CreatedOrder> {
    const brands = (await (await this.request.get(`${API_URL}/v1/brands`)).json()) as { id: string; name: string }[];
    const brand = brands.find((b) => b.name === "Kocom") ?? brands[0];
    const hold = await this.request.post(`${API_URL}/v1/visits/holds`, { data: { ...POINT, date, start } });
    if (!hold.ok()) throw new Error(`No se pudo apartar ${date} ${start}: ${hold.status()} ${await hold.text()}`);
    const holdId = ((await hold.json()) as { id: string }).id;

    const response = await this.request.post(`${API_URL}/v1/repairs`, {
      data: {
        brandId: brand.id, model: "KS-100", symptoms: ["NoRing"], propertyType: "House", address: "Calle de Prueba 2, Los Mameyes", city: "Santo Domingo Este",
        ...POINT, holdId, name: "Luis Prueba", phone: "809 555 0111", email, paymentMethod: "Cash", acceptedTerms: true, photoIds: [], ...extra,
      },
    });
    if (!response.ok()) throw new Error(`No se pudo crear la orden: ${response.status()} ${await response.text()}`);
    const body = (await response.json()) as CreatedOrder;
    return { id: body.id, number: body.number, trackingCode: body.trackingCode };
  }
}
