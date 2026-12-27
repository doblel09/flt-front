import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { ErrorMessageComponent } from "../components/ErrorMessageComponent";
import type { Credentials } from "../support/users";

export class LoginPage {
  readonly title: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly notice: Locator;
  readonly passwordSaved: Locator;
  readonly forgotPassword: Locator;
  readonly error: ErrorMessageComponent;
  /** Cualquier texto o enlace que invite a registrarse: no debe existir (USR-05). */
  readonly registerOption: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("acceso-titulo").filter({ visible: true }); // Next conserva oculta la ruta anterior (cacheComponents)
    this.email = page.getByTestId("acceso-correo");
    this.password = page.getByTestId("acceso-contrasena");
    this.submit = page.getByTestId("acceso-entrar");
    this.notice = page.getByTestId("acceso-aviso");
    this.passwordSaved = page.getByTestId("acceso-contrasena-guardada");
    this.forgotPassword = page.getByTestId("acceso-olvide");
    this.error = new ErrorMessageComponent(page, "acceso-error");
    this.registerOption = page.getByText(/reg[ií]strate|crear (una )?cuenta|registro/i);
  }

  async open() {
    await this.page.goto("/acceso");
    await expect(this.title).toBeVisible();
  }

  async signIn({ email, password }: Credentials) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }

  /** Abrir una página del panel sin sesión debe terminar aquí. */
  async expectOpen() {
    await expect(this.title).toBeVisible();
    await expect(this.page).toHaveURL(/\/acceso(\?aviso=contrasena)?$/); // con el aviso de «contraseña guardada», si viene del enlace
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
