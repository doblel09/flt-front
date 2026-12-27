import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** La tarjeta «Aviso por WhatsApp» del detalle de una orden del chatbot (028.6, solo administrador). */
export class OrderNoticeCardPage {
  readonly card: Locator;
  readonly status: Locator;
  readonly attempts: Locator;
  readonly lastAttempt: Locator;
  readonly loading: Locator;
  readonly error: Locator;
  readonly retry: Locator;

  constructor(private readonly page: Page) {
    this.card = page.getByTestId("aviso-tarjeta");
    this.status = page.getByTestId("aviso-estado");
    this.attempts = page.getByTestId("aviso-intentos");
    this.lastAttempt = page.getByTestId("aviso-fecha");
    this.loading = page.getByTestId("aviso-cargando");
    this.error = page.getByTestId("aviso-error");
    this.retry = page.getByTestId("aviso-reintentar");
  }

  /** Espera a que la tarjeta termine de cargar (ya no está el esqueleto) y se vea el estado. */
  async expectLoaded() {
    await expect(this.card).toBeVisible();
    await expect(this.loading).toHaveCount(0);
    await expect(this.status).toBeVisible();
  }

  /**
   * El aviso lo envía la API en segundo plano (cada segundo en el E2E): recarga el detalle hasta ver ese estado.
   * Sin esperas de tiempo fijo: cada vuelta espera lo que muestra la pantalla y `toPass` repite hasta el límite.
   */
  async reloadUntilStatus(text: string, timeout = 60_000) {
    await expect(async () => {
      await this.page.reload();
      await this.expectLoaded();
      await expect(this.status).toHaveText(text, { timeout: 2_000 });
    }).toPass({ timeout, intervals: [500, 1_000, 1_000] });
  }
}
