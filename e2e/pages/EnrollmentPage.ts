import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { ErrorMessageComponent } from "../components/ErrorMessageComponent";

export class EnrollmentPage {
  readonly qr: Locator;
  readonly key: Locator;
  readonly code: Locator;
  readonly confirm: Locator;
  readonly error: ErrorMessageComponent;

  constructor(private readonly page: Page) {
    this.qr = page.getByTestId("alta-qr");
    this.key = page.getByTestId("alta-clave");
    this.code = page.getByTestId("alta-codigo");
    this.confirm = page.getByTestId("alta-confirmar");
    this.error = new ErrorMessageComponent(page, "alta-error");
  }

  /** La clave que muestra la pantalla, sin los espacios con que se agrupa. */
  async secretKey() {
    await expect(this.key).toBeVisible();
    return ((await this.key.textContent()) ?? "").replace(/\s/g, "");
  }

  async enterCode(code: string) {
    await this.code.fill(code);
    await this.confirm.click();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
