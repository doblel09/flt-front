import type { Locator, Page } from "@playwright/test";
import { MensajeErrorComponent } from "../components/MensajeErrorComponent";

export class EstadoPage {
  readonly titulo: Locator;
  readonly disponible: Locator;
  readonly hora: Locator;
  readonly reintentar: Locator;
  readonly error: MensajeErrorComponent;

  constructor(private readonly page: Page) {
    this.titulo = page.getByTestId("estado-titulo");
    this.disponible = page.getByTestId("estado-ok");
    this.hora = page.getByTestId("estado-hora");
    this.reintentar = page.getByTestId("estado-reintentar");
    this.error = new MensajeErrorComponent(page, "estado-error");
  }

  async abrir() {
    await this.page.goto("/estado");
  }

  /** Simula que la API responde 503 en las siguientes `veces` consultas. */
  async simularBaseApagada(veces = 1) {
    let restantes = veces;
    await this.page.route("**/v1/salud", async (route) => {
      if (restantes-- > 0) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          headers: { "Access-Control-Allow-Origin": "*" },
          body: JSON.stringify({ codigo: "BASE_DATOS_NO_DISPONIBLE", mensaje: "El servicio no está disponible por ahora. Intenta de nuevo en unos minutos." }),
        });
      } else {
        await route.continue();
      }
    });
  }

  /** La página no debe desbordar horizontalmente (revisión a 360 px). */
  async desbordaHorizontalmente() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
