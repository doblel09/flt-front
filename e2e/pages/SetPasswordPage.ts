import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** «Crea tu contraseña» (/acceso/contrasena#token). */
export class SetPasswordPage {
  readonly title: Locator;
  readonly first: Locator;
  readonly second: Locator;
  readonly save: Locator;
  readonly firstError: Locator;
  readonly secondError: Locator;
  readonly error: Locator;
  readonly invalidLink: Locator;
  readonly askAnother: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("acceso-titulo").filter({ visible: true });
    this.first = page.getByTestId("contrasena-nueva").filter({ visible: true });
    this.second = page.getByTestId("contrasena-repetir").filter({ visible: true });
    this.save = page.getByTestId("contrasena-guardar").filter({ visible: true });
    this.firstError = page.getByTestId("contrasena-nueva-error").filter({ visible: true });
    this.secondError = page.getByTestId("contrasena-repetir-error").filter({ visible: true });
    this.error = page.getByTestId("contrasena-error").filter({ visible: true });
    this.invalidLink = page.getByTestId("contrasena-enlace-invalido").filter({ visible: true });
    this.askAnother = page.getByTestId("contrasena-otro").filter({ visible: true });
  }

  /** Abre el enlace completo del correo (con su #). */
  async openLink(link: string) {
    await this.page.goto(link);
  }

  async expectForm() {
    await expect(this.title).toHaveText("Crea tu contraseña");
    await expect(this.first).toBeVisible();
  }

  async saveWith(first: string, second: string = first) {
    await this.first.fill(first);
    await this.second.fill(second);
    await this.save.click();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
