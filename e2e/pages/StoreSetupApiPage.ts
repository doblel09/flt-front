import type { Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

/**
 * Prepara lo que la compra de electrónicos necesita (puntos de recogida con horas) por la API del panel, con la sesión que ya tiene el
 * navegador, y lee lo que el cliente nunca ve (la existencia exacta, el estado HTTP de una orden del panel). La pantalla del cliente y
 * la del vendedor se prueban por la interfaz; esto solo evita repetir lo que ya cubre cierre-catalogo-puntos-recogida.
 */
export class StoreSetupApiPage {
  constructor(private readonly page: Page) {}

  /** Crea un punto activo y publica horas enteras de `from` a `to` en el día número `dayIndex` (0 = hoy) de los próximos 14. Devuelve el id y la fecha. */
  async createPointWithHours(name: string, address: string, capacity: number, dayIndex: number, from: string, to: string): Promise<{ id: string; date: string }> {
    const created = await this.page.request.post(`${API_URL}/v1/panel/pickup-points`, { data: { name, address, hourlyCapacity: capacity } });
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

  /** El estado HTTP que da el panel a la sesión del navegador. */
  async panelStatus(path: string): Promise<number> {
    return (await this.page.request.get(`${API_URL}${path}`)).status();
  }
}
