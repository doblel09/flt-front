import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Mi orden (/mi-orden/{código}): el seguimiento con el enlace privado del correo. */
export class OrderTrackingPage {
  readonly number: Locator;
  readonly title: Locator;
  readonly message: Locator;
  readonly service: Locator;
  readonly address: Locator;
  readonly total: Locator;
  readonly notFound: Locator;

  constructor(private readonly page: Page) {
    this.number = page.getByTestId("orden-numero");
    this.title = page.getByTestId("orden-titulo");
    this.message = page.getByTestId("orden-mensaje");
    this.service = page.getByTestId("orden-servicio");
    this.address = page.getByTestId("orden-direccion");
    this.total = page.getByTestId("orden-total");
    this.notFound = page.getByTestId("orden-no-encontrada");
  }

  step(id: "recibida" | "cita" | "visita" | "cerrada"): Locator {
    return this.page.getByTestId(`orden-paso-${id}`);
  }

  /** Abre el enlace que llegó en el correo (o uno cualquiera). */
  async open(link: string) {
    await this.page.goto(link);
  }

  async expectLoaded() {
    await expect(this.number).toBeVisible();
  }

  text(value: string): Locator {
    return this.page.getByText(value);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
