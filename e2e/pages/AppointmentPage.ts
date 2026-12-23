import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Elegir fecha y hora de la visita (/reparar/cita), con el punto de la visita en la dirección. */
export class AppointmentPage {
  readonly step: Locator;
  readonly calendar: Locator;
  readonly days: Locator;
  readonly hours: Locator;
  readonly hoursTitle: Locator;
  readonly total: Locator;
  readonly distance: Locator;
  readonly error: Locator;
  readonly continueButton: Locator;
  readonly pending: Locator;
  /** Compra de equipos (021): cuánto toma la instalación y la tarifa por distancia. */
  readonly duration: Locator;
  readonly charge: Locator;

  constructor(private readonly page: Page) {
    this.step = page.getByTestId("cita-paso");
    this.calendar = page.getByTestId("cita-calendario");
    this.days = page.locator('[data-testid^="cita-dia-"]');
    this.hours = page.locator('[data-testid^="cita-hora-"]');
    this.hoursTitle = page.getByTestId("cita-horas-titulo");
    this.total = page.getByTestId("cita-cobro-total");
    this.distance = page.getByTestId("cita-cobro-distancia");
    this.error = page.getByTestId("cita-error");
    this.continueButton = page.getByTestId("cita-continuar");
    this.pending = page.getByTestId("cita-pendiente");
    this.duration = page.getByTestId("cita-duracion");
    this.charge = page.getByTestId("cita-cobro");
  }

  async expectOpen() {
    await expect(this.step).toContainText("Paso 3 de 4");
    await expect(this.calendar).toBeVisible();
  }

  async open(latitude = 18.4861, longitude = -69.8312) {
    await this.page.goto(`/reparar/cita?lat=${latitude}&lon=${longitude}`);
    await expect(this.step).toContainText("Paso 3 de 4");
    await expect(this.calendar).toBeVisible();
  }

  hour(start: string): Locator {
    return this.page.getByTestId(`cita-hora-${start}`);
  }

  async hourTimes(): Promise<string[]> {
    return (await this.hours.evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.replace("cita-hora-", "")))).sort();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
