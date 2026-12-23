import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

export class PanelPage {
  readonly welcome: Locator;
  readonly user: Locator;
  readonly role: Locator;
  readonly signOut: Locator;
  readonly menuIntercom: Locator;
  readonly menuElectronics: Locator;
  readonly noPermission: Locator;
  readonly intercomTitle: Locator;
  readonly electronicsTitle: Locator;

  constructor(private readonly page: Page) {
    this.welcome = page.getByTestId("panel-bienvenida");
    this.user = page.getByTestId("panel-usuario");
    this.role = page.getByTestId("panel-rol");
    this.signOut = page.getByTestId("panel-salir");
    this.menuIntercom = page.getByTestId("panel-menu-intercomunicacion");
    this.menuElectronics = page.getByTestId("panel-menu-electronicos");
    this.noPermission = page.getByTestId("panel-sin-permiso");
    this.intercomTitle = page.getByTestId("panel-intercomunicacion-titulo");
    this.electronicsTitle = page.getByTestId("panel-electronicos-titulo");
  }

  async open() {
    await this.page.goto("/panel");
  }

  /** Abre un área escribiendo su dirección (no por el menú): así se prueba que el permiso no depende del menú. */
  async openIntercomByAddress() {
    await this.page.goto("/panel/intercomunicacion");
  }

  async openElectronicsByAddress() {
    await this.page.goto("/panel/electronicos");
  }

  async expectOpen() {
    await expect(this.page).toHaveURL(/\/panel$/);
    await expect(this.welcome).toBeVisible();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
