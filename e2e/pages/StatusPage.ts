import type { Locator, Page } from "@playwright/test";
import { ErrorMessageComponent } from "../components/ErrorMessageComponent";

export class StatusPage {
  readonly title: Locator;
  readonly available: Locator;
  readonly time: Locator;
  readonly retry: Locator;
  readonly error: ErrorMessageComponent;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("estado-titulo");
    this.available = page.getByTestId("estado-ok");
    this.time = page.getByTestId("estado-hora");
    this.retry = page.getByTestId("estado-reintentar");
    this.error = new ErrorMessageComponent(page, "estado-error");
  }

  async open() {
    await this.page.goto("/estado");
  }

  /** Simula que la API responde 503 en las siguientes `times` consultas. */
  async simulateDatabaseDown(times = 1) {
    let remaining = times;
    await this.page.route("**/v1/health", async (route) => {
      if (remaining-- > 0) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          headers: { "Access-Control-Allow-Origin": "http://localhost:3000", "Access-Control-Allow-Credentials": "true" },
          body: JSON.stringify({ code: "BASE_DATOS_NO_DISPONIBLE", message: "El servicio no está disponible por ahora. Intenta de nuevo en unos minutos." }),
        });
      } else {
        await route.continue();
      }
    });
  }

  /** La página no debe desbordar horizontalmente (revisión a 360 px). */
  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
