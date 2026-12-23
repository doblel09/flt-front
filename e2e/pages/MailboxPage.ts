import { expect, request } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";

type Summary = { ID: string; Subject: string };

/** El buzón de pruebas (Mailpit): ahí llegan los correos de la API en el E2E. Se lee por su API HTTP. */
export class MailboxPage {
  private constructor(private readonly api: APIRequestContext) {}

  static async open(): Promise<MailboxPage> {
    return new MailboxPage(await request.newContext({ baseURL: process.env.E2E_MAIL_URL ?? "http://localhost:8025" }));
  }

  async dispose() {
    await this.api.dispose();
  }

  async clear() {
    await this.api.delete("/api/v1/messages");
  }

  private async messagesTo(recipient: string): Promise<Summary[]> {
    const response = await this.api.get("/api/v1/search", { params: { query: `to:${recipient}` } });
    return ((await response.json()).messages ?? []) as Summary[];
  }

  private async textOf(id: string): Promise<string> {
    return (await (await this.api.get(`/api/v1/message/${id}`)).json()).Text as string;
  }

  /** Espera el correo con ese asunto para esa persona (sin esperas fijas: vuelve a mirar hasta que llegue). */
  async waitForEmail(recipient: string, subject: string): Promise<string> {
    let text = "";
    await expect
      .poll(async () => {
        const message = (await this.messagesTo(recipient)).find((m) => m.Subject === subject);
        if (message) text = await this.textOf(message.ID);
        return message !== undefined;
      }, { message: `No llegó el correo «${subject}» para ${recipient}.`, timeout: 20_000 })
      .toBe(true);
    return text;
  }

  /** El enlace de «crear contraseña» del correo que llegó (es el que lleva el # con el token). */
  async waitForPasswordLink(recipient: string): Promise<string> {
    const text = await this.waitForEmail(recipient, "Crea tu contraseña");
    const match = text.match(/https?:\/\/\S+\/acceso\/contrasena#[A-Za-z0-9_.\-]+/);
    if (!match) throw new Error("El correo no trae el enlace de crear contraseña.");
    return match[0];
  }

  async subjectsTo(recipient: string): Promise<string[]> {
    return (await this.messagesTo(recipient)).map((m) => m.Subject);
  }
}
