import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Dirección y ubicación de la visita (/reparar/ubicacion). */
export class VisitLocationPage {
  readonly address: Locator;
  readonly city: Locator;
  readonly references: Locator;
  readonly map: Locator;
  readonly useMyLocation: Locator;
  readonly status: Locator;
  readonly statusError: Locator;
  readonly continueButton: Locator;
  readonly outOfZone: Locator;
  readonly whatsApp: Locator;
  readonly noWhatsApp: Locator;
  readonly changeLocation: Locator;
  readonly step: Locator;

  constructor(private readonly page: Page) {
    this.address = page.getByTestId("ubicacion-direccion");
    this.city = page.getByTestId("ubicacion-ciudad");
    this.references = page.getByTestId("ubicacion-referencias");
    this.map = page.getByTestId("ubicacion-mapa");
    this.useMyLocation = page.getByTestId("ubicacion-mi-ubicacion");
    this.status = page.getByTestId("ubicacion-estado");
    this.statusError = page.getByTestId("ubicacion-estado-error");
    this.continueButton = page.getByTestId("ubicacion-continuar");
    this.outOfZone = page.getByTestId("ubicacion-fuera-de-zona");
    this.whatsApp = page.getByTestId("ubicacion-whatsapp");
    this.noWhatsApp = page.getByTestId("ubicacion-sin-whatsapp");
    this.changeLocation = page.getByTestId("ubicacion-cambiar");
    this.step = page.getByTestId("ubicacion-paso");
  }

  fieldError(field: "direccion" | "ciudad" | "mapa"): Locator {
    return this.page.getByTestId(`ubicacion-${field}-error`);
  }

  async open() {
    await this.page.goto("/reparar/ubicacion");
    await expect(this.step).toContainText("Paso 2 de 4");
    await expect(this.map).toBeVisible();
  }

  /**
   * Mueve el mapa con el teclado: cada flecha lo corre 80 px (unos 2.9 km) y el punto es el centro.
   * Leaflet anima cada paso y pierde los que llegan mientras anima, así que se espera a que el cobro cambie antes del siguiente.
   */
  async moveMap(key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown", presses: number) {
    await this.map.focus();
    for (let i = 0; i < presses; i++) {
      const answer = this.status.or(this.outOfZone);
      const before = (await answer.count()) > 0 ? await answer.first().innerText() : null;
      await this.page.keyboard.press(key);
      if (before === null) await expect(answer).toBeVisible();
      else await expect(answer).not.toHaveText(before);
      await expect(this.status.filter({ hasText: "Calculando" })).toHaveCount(0);
    }
  }

  async fillAddress(address: string, city: string) {
    await this.address.fill(address);
    await this.city.fill(city);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
