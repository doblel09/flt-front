import type { Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

/** La ubicación ficticia de los puntos que se crean por la API (el enlace «Ver en el mapa» de la compra las usa). */
export const POINT_LATITUDE = 18.4861;
export const POINT_LONGITUDE = -69.8312;

/**
 * Prepara lo que la compra de electrónicos necesita (puntos de recogida con horas) por la API del panel, con la sesión que ya tiene el
 * navegador, y lee lo que el cliente nunca ve (la existencia exacta, el estado HTTP de una orden del panel). La pantalla del cliente y
 * la del vendedor se prueban por la interfaz; esto solo evita repetir lo que ya cubre cierre-catalogo-puntos-recogida.
 */
export class StoreSetupApiPage {
  constructor(private readonly page: Page) {}

  /** Crea un punto activo y publica horas enteras de `from` a `to` en el día número `dayIndex` (0 = hoy) de los próximos 14. Devuelve el id y la fecha. */
  async createPointWithHours(name: string, address: string, capacity: number, dayIndex: number, from: string, to: string): Promise<{ id: string; date: string }> {
    // TIE-08: la ubicación es obligatoria; estas coordenadas ficticias quedan en Santo Domingo Este.
    const created = await this.page.request.post(`${API_URL}/v1/panel/pickup-points`, { data: { name, address, hourlyCapacity: capacity, latitude: POINT_LATITUDE, longitude: POINT_LONGITUDE } });
    if (!created.ok()) throw new Error(`No se pudo crear el punto: ${created.status()}`);
    const { id } = (await created.json()) as { id: string };
    const calendar = await this.page.request.get(`${API_URL}/v1/panel/pickup-points/${id}/availability`);
    const { days } = (await calendar.json()) as { days: { date: string }[] };
    const date = days[dayIndex].date;
    const saved = await this.page.request.put(`${API_URL}/v1/panel/pickup-points/${id}/availability`, { data: { date, blocks: [{ start: from, end: to }] } });
    if (!saved.ok()) throw new Error(`No se pudieron publicar las horas: ${saved.status()}`);
    return { id, date };
  }

  /** Agrega una cuenta bancaria ficticia (activa) a la que el cliente puede transferir. */
  async createBankAccount(bank: string, number: string, holder: string): Promise<void> {
    const response = await this.page.request.post(`${API_URL}/v1/panel/bank-accounts`, { data: { bank, number, holder } });
    if (!response.ok()) throw new Error(`No se pudo crear la cuenta: ${response.status()}`);
  }

  /** El cliente ordena por la API pública (el recorrido de pantallas ya lo cubre cierre-catalogo-tienda-orden). Devuelve el id, el número y el enlace privado. */
  async createStoreOrder(order: { pointId: string; date: string; start: string; productId: string; email: string; method: "Cash" | "Transfer" }): Promise<{ id: string; number: string; trackingCode: string }> {
    const response = await this.page.request.post(`${API_URL}/v1/orders/store`, {
      data: {
        pickupPointId: order.pointId, date: order.date, start: order.start, name: "Cliente de Prueba", phone: "8095550123", email: order.email,
        paymentMethod: order.method, acceptedTerms: true, items: [{ productId: order.productId, quantity: 1 }],
      },
    });
    if (!response.ok()) throw new Error(`No se pudo crear la orden: ${response.status()} ${await response.text()}`);
    return (await response.json()) as { id: string; number: string; trackingCode: string };
  }

  /** Intenta entregar una orden de tienda por la API del panel: devuelve el estado HTTP y el código del error. */
  async deliver(orderId: string): Promise<{ status: number; code: string | null }> {
    const response = await this.page.request.post(`${API_URL}/v1/panel/orders/${orderId}/deliver`, { data: {} });
    const body = (await response.json().catch(() => null)) as { code?: string } | null;
    return { status: response.status(), code: body?.code ?? null };
  }

  /** El estado HTTP que da el panel a la sesión del navegador. */
  async panelStatus(path: string): Promise<number> {
    return (await this.page.request.get(`${API_URL}${path}`)).status();
  }
}
