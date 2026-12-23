import type { Page } from "@playwright/test";

/** Revisión en celular de las pantallas públicas (018): sin desborde horizontal y sin errores de consola. */
export class MobileReviewPage {
  private errors: string[] = [];
  private allowedStatuses: number[] = [];

  constructor(private readonly page: Page) {
    page.on("console", (message) => {
      const expected = this.allowedStatuses.some((status) => message.text().includes(`status of ${status}`));
      if (message.type() === "error" && !expected) this.errors.push(`${message.text()} (${message.location().url})`);
    });
    page.on("pageerror", (error) => this.errors.push(error.message));
  }

  /**
   * Abre la pantalla, espera a que termine de cargar y deja la lista de errores en cero.
   * `expectedStatuses`: respuestas de error de la API que la pantalla espera (el navegador las registra solo), por ejemplo 404 en una orden que no existe.
   */
  async open(path: string, expectedStatuses: number[] = []) {
    this.errors = [];
    this.allowedStatuses = expectedStatuses;
    await this.page.goto(path);
    await this.page.waitForLoadState("networkidle");
  }

  get consoleErrors(): string[] {
    return [...this.errors];
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }

  /** Elementos que sobresalen del ancho de la pantalla (para saber qué corregir si hay desborde). */
  async overflowingElements() {
    return this.page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      return [...document.querySelectorAll<HTMLElement>("body *")]
        .filter((el) => el.getBoundingClientRect().right > width + 1)
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}[data-testid=${el.dataset.testid ?? ""}]`);
    });
  }

  get finalPath() {
    return new URL(this.page.url()).pathname;
  }
}
