import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Paso 4 de 4: Revisa y envía (/reparar/confirmar). */
export class RepairConfirmPage {
  readonly step: Locator;
  readonly name: Locator;
  readonly phone: Locator;
  readonly email: Locator;
  readonly summary: Locator;
  readonly service: Locator;
  readonly address: Locator;
  readonly appointment: Locator;
  readonly total: Locator;
  readonly terms: Locator;
  readonly termsError: Locator;
  readonly termsLink: Locator;
  readonly send: Locator;
  readonly error: Locator;
  readonly done: Locator;
  readonly orderNumber: Locator;

  constructor(private readonly page: Page) {
    this.step = page.getByTestId("confirmar-paso");
    this.name = page.getByTestId("confirmar-nombre");
    this.phone = page.getByTestId("confirmar-celular");
    this.email = page.getByTestId("confirmar-correo");
    this.summary = page.getByTestId("confirmar-resumen");
    this.service = page.getByTestId("confirmar-servicio");
    this.address = page.getByTestId("confirmar-direccion");
    this.appointment = page.getByTestId("confirmar-cita");
    this.total = page.getByTestId("confirmar-total");
    this.terms = page.getByTestId("confirmar-terminos");
    this.termsError = page.getByTestId("confirmar-terminos-error");
    this.termsLink = page.getByTestId("confirmar-terminos-enlace");
    this.send = page.getByTestId("confirmar-enviar");
    this.error = page.getByTestId("confirmar-error");
    this.done = page.getByTestId("confirmar-listo");
    this.orderNumber = page.getByTestId("confirmar-orden");
  }

  async expectOpen() {
    await expect(this.step).toContainText("Paso 4 de 4");
    await expect(this.summary).toBeVisible();
  }

  async fillContact(contact: { name: string; phone: string; email: string }) {
    await this.name.fill(contact.name);
    await this.phone.fill(contact.phone);
    await this.email.fill(contact.email);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
