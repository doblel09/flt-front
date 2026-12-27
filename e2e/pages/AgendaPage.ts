import { PanelMenuComponent } from "../components/PanelMenuComponent";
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
  readonly dayPrevious: Locator;
  readonly dayNext: Locator;
  readonly dayCurrent: Locator;

  constructor(private readonly page: Page) {
    this.week = page.getByTestId("agenda-semana");
    this.range = page.getByTestId("agenda-rango");
    this.previous = page.getByTestId("agenda-anterior");
    this.next = page.getByTestId("agenda-siguiente");
    this.legend = page.getByTestId("agenda-leyenda");
    this.menuEntry = page.getByTestId("panel-menu-agenda");
    this.loading = page.getByTestId("agenda-cargando");
    this.dayPrevious = page.getByTestId("agenda-dia-anterior");
    this.dayNext = page.getByTestId("agenda-dia-siguiente");
    this.dayCurrent = page.getByTestId("agenda-dia-actual");
  }

  /** En celular abre el menú de áreas; con la barra lateral no hace nada. */
  async openMenu() {
    await new PanelMenuComponent(this.page).open();
  }

  async open() {
    await this.page.goto("/panel/agenda");
    await this.expectLoaded();
  }

  async expectLoaded() {
    await expect(this.week).toBeVisible();
    await expect(this.loading).toHaveCount(0);
  }

  /** Deja a la vista un día cerrado: en celular se recorren los días de uno en uno; en pantalla ancha ya están todos. */
  async expectClosedDayShown() {
    if (await this.dayCurrent.isVisible()) {
      const selectors = this.page.locator("[data-testid^='agenda-selector-']");
      for (let i = 0; i < (await selectors.count()); i++) {
        await selectors.nth(i).click();
        if ((await this.closed().count()) > 0) break;
      }
    }
    await expect(this.closed().first()).toBeVisible();
  }

  closed(): Locator {
    return this.page.locator('[data-testid^="agenda-cerrado-"]');
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
