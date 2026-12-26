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

/** Un borrador recién creado por el chatbot (028.5): su id, el tipo y el enlace privado que recibe el cliente. */
export type CreatedDraft = { id: string; type: string; link: string; code: string; path: string };

type DraftItems = { productId: string; quantity: number }[];

/**
 * El chatbot creando borradores (028.5), como lo haría n8n con su clave: `POST /v1/bot/drafts/...` con `X-Api-Key` y
 * `X-Conversation-Id` opaco. El modelo no se usa: las peticiones son fijas. Cada borrador lleva su propia conversación
 * (el máximo es 3 abiertos por conversación) y su código de creación.
 */
export class ChatbotDraftsApiPage {
  constructor(private readonly request: APIRequestContext) {}

  private async create(secret: string, kind: "repair" | "installation" | "electronics", conversation: string, body: Record<string, unknown>): Promise<CreatedDraft> {
    const response = await this.request.post(`${API_URL}/v1/bot/drafts/${kind}`, {
      headers: { "X-Api-Key": secret, "X-Conversation-Id": conversation },
      data: { idempotencyKey: `${conversation}-1`, ...body },
    });
    if (response.status() !== 201) throw new Error(`No se pudo crear el borrador ${kind}: ${response.status()} ${await response.text()}`);
    const created = (await response.json()) as { id: string; type: string; link: string };
    const url = new URL(created.link);
    return { ...created, code: url.pathname.split("/").pop()!, path: url.pathname };
  }

  repair(secret: string, conversation: string, extra: Record<string, unknown> = {}) {
    return this.create(secret, "repair", conversation, { otherBrand: "Marca Ficticia", model: "KS-100", symptoms: ["NoRing"], ...extra });
  }

  installation(secret: string, conversation: string, items: DraftItems, requestedDate?: string, extra: Record<string, unknown> = {}) {
    return this.create(secret, "installation", conversation, { items, ...(requestedDate ? { requestedDate } : {}), ...extra });
  }

  electronics(secret: string, conversation: string, pickupPointId: string, items: DraftItems, requestedDate?: string) {
    return this.create(secret, "electronics", conversation, { pickupPointId, items, ...(requestedDate ? { requestedDate } : {}) });
  }
}
