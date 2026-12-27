import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Dirección y ubicación de la visita (/reparar/ubicacion). */
export class VisitLocationPage {
  readonly address: Locator;
  readonly city: Locator;
  readonly references: Locator;
  readonly map: Locator;
  readonly useMyLocation: Locator;
  /** Debe quedar vacío: la pantalla no muestra mensajes bajo el mapa. */
  readonly status: Locator;
  readonly statusError: Locator;
  readonly continueButton: Locator;
  readonly outOfZone: Locator;
  readonly whatsApp: Locator;
  readonly noWhatsApp: Locator;
  readonly changeLocation: Locator;
  readonly step: Locator;

  /** Cuántas veces la pantalla preguntó el cálculo a la API (TAR-08). */
  quoteRequests = 0;

  constructor(private readonly page: Page) {
    page.on("request", (request) => {
      if (request.url().includes("/v1/visits/quote")) this.quoteRequests++;
    });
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
   * Leaflet anima cada paso y pierde los que llegan mientras anima, así que se espera a que el punto cambie antes del siguiente.
   * Mover el mapa no calcula nada (TAR-08): el cálculo es de «Continuar».
   */
  async moveMap(key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown", presses: number) {
    for (let i = 0; i < presses; i++) {
      const before = await this.map.getAttribute("data-point");
      // Leaflet pierde la flecha que llega mientras anima o antes de estar listo: si el punto no cambia, se vuelve a pulsar.
      await expect(async () => {
        await this.map.focus();
        await this.page.keyboard.press(key);
        await expect(this.map).not.toHaveAttribute("data-point", before ?? "", { timeout: 2_000 });
      }).toPass({ timeout: 15_000 });
    }
  }

  /** «Continuar» calcula la distancia (muestra «Calculando…»); al terminar sigue al calendario o muestra el fuera de zona. */
  async continueAndWait() {
    await this.continueButton.click();
    await expect(this.continueButton.filter({ hasText: "Calculando" })).toHaveCount(0);
  }

  async expectAppointmentStepOpen() {
    await expect(this.page).toHaveURL(/\/(reparar|comprar)\/cita/);
  }

  async goBack() {
    await this.page.goBack();
    await expect(this.map).toBeVisible();
  }

  async fillAddress(address: string, city: string) {
    await this.address.fill(address);
    await this.city.fill(city);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
