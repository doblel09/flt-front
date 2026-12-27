import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** La navegación del panel: menú con botón en celular y tableta, barra lateral desde 1024 px. */
export class PanelMenuComponent {
  readonly openButton: Locator;
  readonly closeButton: Locator;
  readonly menu: Locator;
  readonly sidebar: Locator;
  readonly nav: Locator;

  constructor(page: Page) {
    this.openButton = page.getByTestId("panel-menu-abrir");
    this.closeButton = page.getByTestId("panel-menu-cerrar");
    this.menu = page.getByTestId("panel-menu");
    this.sidebar = page.getByTestId("panel-barra-lateral");
    this.nav = page.getByRole("navigation", { name: "Áreas del panel" });
  }

  /** Deja a la vista las áreas: abre el menú del celular; con la barra lateral no hay nada que abrir. */
  async open() {
    await expect(this.openButton.or(this.sidebar)).toBeVisible();
    if (await this.sidebar.isVisible()) return;
    if (!(await this.menu.isVisible())) await this.openButton.click();
    await expect(this.menu).toBeVisible();
  }

  async close() {
    if (await this.menu.isVisible()) await this.closeButton.click();
    await expect(this.menu).toHaveCount(0);
  }

  /** Los nombres de las áreas que muestra la navegación, en orden. */
  async areas() {
    return this.nav.getByRole("link").allTextContents();
  }

  /** El área marcada como actual (aria-current), si hay una. */
  current() {
    return this.nav.locator('[aria-current="page"]');
  }
}
