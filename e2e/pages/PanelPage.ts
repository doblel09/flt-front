import { PanelMenuComponent } from "../components/PanelMenuComponent";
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
  readonly menu: PanelMenuComponent;
  readonly content: Locator;
  readonly pendingLoads: Locator;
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
    this.menu = new PanelMenuComponent(page);
    this.content = page.getByTestId("panel-contenido");
    this.pendingLoads = page.locator('[data-testid$="-cargando"]');
  }

  /** Abre el menú del celular; con la barra lateral (desde 1024 px) no hace nada. */
  async openMenu() {
    await new PanelMenuComponent(this.page).open();
  }

  /** Cambia el tamaño de la ventana (la pantalla se adapta sin recargar). */
  async resize(width: number, height = 900) {
    await this.page.setViewportSize({ width, height });
  }

  /** Abre una ruta del panel y espera a que el contenido esté y nada siga cargando. */
  async visit(path: string) {
    await this.page.goto(path);
    await this.expectContentReady();
  }

  async expectContentReady() {
    await expect(this.content).toBeVisible();
    await expect(this.pendingLoads).toHaveCount(0);
  }

  /** Los nombres de las áreas de la navegación visible (menú abierto o barra lateral), en orden. */
  async areaNames() {
    await this.menu.open();
    return this.menu.areas();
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
