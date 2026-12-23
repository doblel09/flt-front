import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Agenda semanal del panel (/panel/agenda). */
export class AgendaPage {
  readonly week: Locator;
  readonly range: Locator;
  readonly previous: Locator;
  readonly next: Locator;
  readonly legend: Locator;
  readonly menuEntry: Locator;
  readonly loading: Locator;

  constructor(private readonly page: Page) {
    this.week = page.getByTestId("agenda-semana");
    this.range = page.getByTestId("agenda-rango");
    this.previous = page.getByTestId("agenda-anterior");
    this.next = page.getByTestId("agenda-siguiente");
    this.legend = page.getByTestId("agenda-leyenda");
    this.menuEntry = page.getByTestId("panel-menu-agenda");
    this.loading = page.getByTestId("agenda-cargando");
  }

  async open() {
    await this.page.goto("/panel/agenda");
    await this.expectLoaded();
  }

  async expectLoaded() {
    await expect(this.week).toBeVisible();
    await expect(this.loading).toHaveCount(0);
  }

  closed(): Locator {
    return this.page.locator('[data-testid^="agenda-cerrado-"]');
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
