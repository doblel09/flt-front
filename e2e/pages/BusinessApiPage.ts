import type { Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

/** Los datos del negocio por la API de Ajustes, con la sesión de administrador que ya tiene el navegador. */
export class BusinessApiPage {
  constructor(private readonly page: Page) {}

  /** Escribe el WhatsApp del negocio y deja lo demás como estaba. */
  async setWhatsApp(whatsApp: string): Promise<void> {
    const current = await this.page.request.get(`${API_URL}/v1/panel/business`);
    if (!current.ok()) throw new Error(`No se pudieron leer los datos del negocio: ${current.status()}`);
    const profile = (await current.json()) as Record<string, unknown>;
    const saved = await this.page.request.put(`${API_URL}/v1/panel/business`, { data: { ...profile, whatsApp } });
    if (!saved.ok()) throw new Error(`No se pudo guardar el WhatsApp: ${saved.status()} ${await saved.text()}`);
  }
}
