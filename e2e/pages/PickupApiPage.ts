import { request } from "@playwright/test";
import type { Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

export type PublicPoint = { id: string; name: string; address: string; latitude: number | null; longitude: number | null };
export type PublicHours = { pointId: string; days: { date: string; slots: { start: string; end: string }[] }[] };

/**
 * Lo que ve el cliente de los puntos de recogida, por la API pública y sin sesión (la pantalla del cliente es de 025),
 * y la respuesta del panel a la sesión que tiene el navegador.
 */
export class PickupApiPage {
  constructor(private readonly page: Page) {}

  async publicPoints(): Promise<PublicPoint[]> {
    const anonymous = await request.newContext();
    try {
      const response = await anonymous.get(`${API_URL}/v1/pickup-points`);
      if (!response.ok()) throw new Error(`No se pudo leer la lista pública: ${response.status()}`);
      return (await response.json()) as PublicPoint[];
    } finally {
      await anonymous.dispose();
    }
  }

  async publicHours(id: string): Promise<PublicHours> {
    const anonymous = await request.newContext();
    try {
      const response = await anonymous.get(`${API_URL}/v1/pickup-points/${id}/hours`);
      if (!response.ok()) throw new Error(`No se pudieron leer las horas públicas: ${response.status()}`);
      return (await response.json()) as PublicHours;
    } finally {
      await anonymous.dispose();
    }
  }

  async publicPointId(name: string): Promise<string> {
    const point = (await this.publicPoints()).find((p) => p.name === name);
    if (!point) throw new Error(`El punto ${name} no está en la lista pública.`);
    return point.id;
  }

  /** El estado HTTP que da el panel a la sesión del navegador. */
  async panelStatus(path: string): Promise<number> {
    return (await this.page.request.get(`${API_URL}${path}`)).status();
  }

  async panelPointId(name: string): Promise<string> {
    const response = await this.page.request.get(`${API_URL}/v1/panel/pickup-points`);
    const point = ((await response.json()) as { id: string; name: string }[]).find((p) => p.name === name);
    if (!point) throw new Error(`El punto ${name} no está en el panel.`);
    return point.id;
  }
}
