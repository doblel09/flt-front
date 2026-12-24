import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";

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

  /**
   * Abre el paso con el punto en la dirección. El cálculo de la distancia lo hace la ubicación al pulsar «Continuar» (TAR-08) y
   * este paso solo lo lee de la pestaña: aquí se deja hecho como lo dejaría esa pantalla (misma API, misma cookie de visitante).
   */
  async open(latitude = 18.4861, longitude = -69.8312) {
    const url = `/reparar/cita?lat=${latitude}&lon=${longitude}`;
    await this.page.goto(url);
    await this.page.evaluate(
      async ([lat, lon, api]) => {
        const response = await fetch(`${api}/v1/visits/quote`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: lat, longitude: lon }),
        });
        window.sessionStorage.setItem(`flt-visit-quote:${lat.toFixed(4)},${lon.toFixed(4)}`, await response.text());
      },
      [latitude, longitude, API_URL] as const,
    );
    await this.page.goto(url);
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
