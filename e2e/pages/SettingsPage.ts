import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Ajustes, con la sección Usuarios (/panel/ajustes). En computadora hay tabla y en celular tarjetas. */
export class SettingsPage {
  readonly title: Locator;
  readonly usersTitle: Locator;
  readonly notice: Locator;
  readonly actionError: Locator;
  readonly dialog: Locator;
  readonly confirm: Locator;
  readonly cancel: Locator;
  readonly changeMyPassword: Locator;
  readonly menuEntry: Locator;
  readonly noPermission: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("ajustes-titulo");
    this.usersTitle = page.getByTestId("usuarios-titulo");
    this.notice = page.getByTestId("usuarios-aviso");
    this.actionError = page.getByTestId("usuarios-error-accion");
    this.dialog = page.getByRole("dialog");
    this.confirm = page.getByTestId("usuarios-confirmar");
    this.cancel = page.getByTestId("usuarios-cancelar");
    this.changeMyPassword = page.getByTestId("usuarios-cambiar-contrasena");
    this.menuEntry = page.getByTestId("panel-menu-ajustes");
    this.noPermission = page.getByTestId("panel-sin-permiso");
  }

  async open() {
    await this.page.goto("/panel/ajustes");
  }

  /** La fila (o tarjeta) visible de ese usuario, buscada por su correo. */
  entry(email: string): Locator {
    return this.page.locator('[data-testid^="usuarios-fila-"]:visible, [data-testid^="usuarios-tarjeta-"]:visible').filter({ hasText: email });
  }

  async expectUserState(email: string, state: "Activo" | "Desactivado") {
    await expect(this.entry(email)).toContainText(state);
  }

  async deactivate(email: string) {
    await this.entry(email).getByRole("button", { name: /^Desactivar a / }).click();
  }

  async activate(email: string) {
    await this.entry(email).getByRole("button", { name: /^Activar a / }).click();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
