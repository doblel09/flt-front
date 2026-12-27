import { expect, request } from "@playwright/test";
import type { APIResponse, Locator, Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";
const POINT = { latitude: 18.4861, longitude: -69.8312 };

/**
 * Los topes por visitante (028.9, END-07 y END-08) por la API, con la sesión y las cookies del navegador, que es lo que identifica
 * al visitante. Los apartados se piden por la API; el último se pide por la pantalla para ver el mensaje.
 */
export class VisitorLimitsPage {
  constructor(private readonly page: Page) {}

  day(date: string): Locator {
    return this.page.getByTestId(`cita-dia-${date}`);
  }

  /** Publica 08:00–17:00 en el día `index` de intercomunicación (0 = hoy) y devuelve su fecha. Hay que tener sesión de administrador. */
  async publishDay(index: number): Promise<string> {
    const calendar = await this.page.request.get(`${API_URL}/v1/panel/availability/intercom`);
    expect(calendar.ok()).toBe(true);
    const { date } = ((await calendar.json()) as { days: { date: string }[] }).days[index];
    const saved = await this.page.request.put(`${API_URL}/v1/panel/availability/intercom`, { data: { date, blocks: [{ start: "08:00", end: "17:00" }] } });
    expect(saved.ok()).toBe(true);
    return date;
  }

  /** Cierra el día (sin horas), para dejar la agenda como estaba. */
  async closeDay(index: number) {
    const calendar = await this.page.request.get(`${API_URL}/v1/panel/availability/intercom`);
    const { date } = ((await calendar.json()) as { days: { date: string }[] }).days[index];
    await this.page.request.put(`${API_URL}/v1/panel/availability/intercom`, { data: { date, blocks: [] } });
  }

  async freeHours(date: string): Promise<string[]> {
    const response = await this.page.request.post(`${API_URL}/v1/visits/slots`, { data: POINT });
    const body = (await response.json()) as { days: { date: string; slots: { start: string }[] }[] };
    return body.days.find((d) => d.date === date)?.slots.map((s) => s.start) ?? [];
  }

  hold(date: string, start: string, replaceHoldId?: string): Promise<APIResponse> {
    return this.page.request.post(`${API_URL}/v1/visits/holds`, { data: { ...POINT, date, start, ...(replaceHoldId ? { replaceHoldId } : {}) } });
  }

  async release(id: string) {
    await this.page.request.delete(`${API_URL}/v1/visits/holds/${id}`);
  }

  /**
   * 028.95: un visitante sin cookie (cada petición es un contexto nuevo, como quien borra sus cookies). Todo el E2E sale de una sola
   * dirección, así que estas peticiones cuentan contra el tope de apartados por dirección.
   */
  async holdWithoutCookie(date: string, start: string): Promise<{ status: number; id?: string; code?: string; message?: string }> {
    const anonymous = await request.newContext();
    try {
      const response = await anonymous.post(`${API_URL}/v1/visits/holds`, { data: { ...POINT, date, start } });
      // El cuerpo se lee antes de cerrar el contexto.
      return { status: response.status(), ...((await response.json()) as { id?: string; code?: string; message?: string }) };
    } finally {
      await anonymous.dispose();
    }
  }

  async releaseWithoutCookie(id: string) {
    const anonymous = await request.newContext();
    try {
      await anonymous.delete(`${API_URL}/v1/visits/holds/${id}`);
    } finally {
      await anonymous.dispose();
    }
  }

  /** El código y el mensaje de una respuesta de error de la API. */
  async errorOf(response: APIResponse): Promise<{ status: number; code: string; message: string }> {
    const body = (await response.json()) as { code: string; message: string };
    return { status: response.status(), code: body.code, message: body.message };
  }
}
