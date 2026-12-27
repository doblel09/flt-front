import type { APIRequestContext } from "@playwright/test";

const RECEIVER_URL = process.env.E2E_NOTICE_RECEIVER_URL ?? "http://localhost:8090";

/** Un aviso que llegó al receptor simulado: si su firma coincidió, sus cabeceras y el cuerpo exacto (texto). */
export type ReceivedNotice = { valid: boolean; timestamp: string | null; noticeId: string | null; body: string };

/** Lo que dice el contrato (docs/n8n/webhook-orden-completada.md): estos y solo estos campos. */
export type NoticeBody = {
  noticeId: string;
  event: string;
  draftId: string;
  orderNumber: string;
  trackingCode: string;
  type: string;
  channel: string;
  appointment: { date: string; time: string } | null;
  total: number | null;
  createdAt: string;
};

/**
 * El receptor simulado del aviso (028.6) que levanta el compose del E2E en lugar de n8n: verifica la firma con un secreto de prueba
 * y guarda lo recibido. Solo se lee con `GET /received`; nunca se llama a n8n ni a WhatsApp reales.
 */
export class NoticeReceiverApiPage {
  constructor(private readonly request: APIRequestContext) {}

  async received(): Promise<ReceivedNotice[]> {
    const response = await this.request.get(`${RECEIVER_URL}/received`);
    return (await response.json()) as ReceivedNotice[];
  }

  /** Los avisos recibidos de ese borrador, con el cuerpo ya leído. */
  async ofDraft(draftId: string): Promise<(ReceivedNotice & { json: NoticeBody })[]> {
    return (await this.received())
      .map((notice) => ({ ...notice, json: JSON.parse(notice.body) as NoticeBody }))
      .filter((notice) => notice.json.draftId === draftId);
  }
}
