import type { Locator, Page } from "@playwright/test";
import { ErrorMessageComponent } from "../components/ErrorMessageComponent";

export class SecondStepPage {
  readonly code: Locator;
  readonly verify: Locator;
  readonly back: Locator;
  readonly error: ErrorMessageComponent;

  constructor(private readonly page: Page) {
    this.code = page.getByTestId("segundo-paso-codigo");
    this.verify = page.getByTestId("segundo-paso-verificar");
    this.back = page.getByTestId("segundo-paso-volver");
    this.error = new ErrorMessageComponent(page, "segundo-paso-error");
  }

  async enterCode(code: string) {
    await this.code.fill(code);
    await this.verify.click();
  }

  /** Envía el código y espera la respuesta de la API (no un tiempo fijo). Devuelve su estado HTTP. */
  async enterCodeAndGetStatus(code: string) {
    await this.code.fill(code);
    const [response] = await Promise.all([
      this.page.waitForResponse((r) => r.url().endsWith("/v1/auth/second-step") && r.request().method() === "POST"),
      this.verify.click(),
    ]);
    return response.status();
  }
}
