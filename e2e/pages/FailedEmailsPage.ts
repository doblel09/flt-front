import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** «Correos no enviados» (/panel/correos-no-enviados). En computadora se ve la tabla y en celular las tarjetas. */
export class FailedEmailsPage {
  readonly title: Locator;
  readonly intro: Locator;
  readonly empty: Locator;
  readonly error: Locator;
  readonly noPermission: Locator;
  readonly backToToday: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("correos-titulo");
    this.intro = page.getByTestId("correos-intro");
    this.empty = page.getByTestId("correos-vacio");
    this.error = page.getByTestId("correos-error");
    this.noPermission = page.getByTestId("panel-sin-permiso");
    this.backToToday = page.getByTestId("correos-volver");
  }

  /** Se abre escribiendo la dirección: hasta el requerimiento 014 no hay un aviso en «Hoy» que lleve aquí. */
  async open() {
    await this.page.goto("/panel/correos-no-enviados");
  }

  /** El correo de ese id, sea fila de la tabla o tarjeta: solo una de las dos se ve según el ancho. */
  entry(id: string): Locator {
    return this.page.locator(`[data-testid="correos-fila-${id}"]:visible, [data-testid="correos-tarjeta-${id}"]:visible`);
  }

  async expectEntry(id: string, expected: { template: string; recipient: string; reason: string }) {
    const entry = this.entry(id);
    await expect(entry).toBeVisible();
    await expect(entry).toContainText(expected.template);
    await expect(entry).toContainText(expected.recipient);
    await expect(entry).toContainText(expected.reason);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
