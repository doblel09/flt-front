import type { Locator, Page } from "@playwright/test";

/** Borrar los datos del cliente desde el detalle de la orden (/panel/ordenes/{id}). */
export class CustomerDataErasurePage {
  readonly open: Locator;
  readonly identity: Locator;
  readonly confirm: Locator;
  readonly back: Locator;
  readonly error: Locator;
  readonly erasedOn: Locator;

  constructor(private readonly page: Page) {
    this.open = page.getByTestId("borrado-abrir");
    this.identity = page.getByTestId("borrado-identidad");
    this.confirm = page.getByTestId("borrado-confirmar");
    this.back = page.getByTestId("borrado-volver");
    this.error = page.getByTestId("borrado-error");
    this.erasedOn = page.getByTestId("borrado-fecha");
  }

  /** Abre la confirmación, marca la identidad y borra. */
  async erase() {
    await this.open.click();
    await this.identity.check();
    await this.confirm.click();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
