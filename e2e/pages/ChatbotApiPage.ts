import type { APIRequestContext } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

/** El chatbot visto desde afuera: `GET /v1/bot/ping` con la clave en `X-Api-Key`, sin cookies ni sesión del panel. */
export class ChatbotApiPage {
  constructor(private readonly request: APIRequestContext) {}

  /** El código de la respuesta. Sin clave, no manda el encabezado. */
  async pingStatus(secret?: string, headers: Record<string, string> = {}): Promise<number> {
    const response = await this.request.get(`${API_URL}/v1/bot/ping`, { headers: { ...(secret ? { "X-Api-Key": secret } : {}), ...headers } });
    return response.status();
  }

  /** El nombre de la clave que responde el ping. */
  async pingName(secret: string): Promise<string> {
    const response = await this.request.get(`${API_URL}/v1/bot/ping`, { headers: { "X-Api-Key": secret } });
    return ((await response.json()) as { name: string }).name;
  }

  /** Una ruta del panel con la clave del chatbot: nunca debe entrar. */
  async panelStatus(secret: string): Promise<number> {
    const response = await this.request.get(`${API_URL}/v1/panel/users`, { headers: { "X-Api-Key": secret } });
    return response.status();
  }
}
