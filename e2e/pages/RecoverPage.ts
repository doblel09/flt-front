import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** «Cambia tu contraseña» y «Revisa tu correo» (/acceso/recuperar y /acceso/recuperar/enviado). */
export class RecoverPage {
  readonly title: Locator;
  readonly email: Locator;
  readonly send: Locator;
  readonly error: Locator;
  readonly back: Locator;
  readonly sentText: Locator;
  readonly askAgain: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("acceso-titulo").filter({ visible: true });
    this.email = page.getByTestId("contrasena-correo").filter({ visible: true });
    this.send = page.getByTestId("contrasena-enviar").filter({ visible: true });
    this.error = page.getByTestId("contrasena-error").filter({ visible: true });
    this.back = page.getByTestId("contrasena-volver").filter({ visible: true });
    this.sentText = page.getByTestId("contrasena-enviado-texto").filter({ visible: true });
    this.askAgain = page.getByTestId("contrasena-otro").filter({ visible: true });
  }

  async open() {
    await this.page.goto("/acceso/recuperar");
  }

  async expectOpen() {
    await expect(this.page).toHaveURL(/\/acceso\/recuperar$/);
    await expect(this.title).toHaveText("Cambia tu contraseña");
  }

  async requestLink(email: string) {
    await this.email.fill(email);
    await this.send.click();
  }

  async expectSent() {
    await expect(this.page).toHaveURL(/\/acceso\/recuperar\/enviado$/);
    await expect(this.title).toHaveText("Revisa tu correo");
    await expect(this.sentText).toContainText("Si ese correo tiene una cuenta");
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
