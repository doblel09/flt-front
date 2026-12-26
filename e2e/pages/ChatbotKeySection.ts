import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** La sección «Clave del chatbot» de Ajustes (027, solo administrador). Celular: tarjetas; computadora: tabla. */
export class ChatbotKeySection {
  readonly section: Locator;
  readonly createButton: Locator;
  readonly limitNotice: Locator;
  readonly loading: Locator;
  readonly empty: Locator;
  readonly nameField: Locator;
  readonly nameError: Locator;
  readonly saveButton: Locator;
  readonly secretDialog: Locator;
  readonly secret: Locator;
  readonly doneButton: Locator;
  readonly revealButton: Locator;
  readonly closeConfirmation: Locator;
  readonly closeBack: Locator;
  readonly closeAnyway: Locator;
  readonly confirmRevoke: Locator;

  constructor(private readonly page: Page) {
    this.section = page.getByTestId("clave-seccion");
    this.createButton = page.getByTestId("clave-crear");
    this.limitNotice = page.getByTestId("clave-limite");
    this.loading = page.getByTestId("clave-cargando");
    this.empty = page.getByTestId("clave-vacio");
    this.nameField = page.getByTestId("clave-nombre");
    this.nameError = page.getByTestId("clave-nombre-error");
    this.saveButton = page.getByTestId("clave-guardar");
    this.secretDialog = page.getByTestId("clave-dialogo-secreto");
    this.secret = page.getByTestId("clave-secreto");
    this.doneButton = page.getByTestId("clave-listo");
    this.revealButton = page.getByTestId("clave-ver");
    this.closeConfirmation = page.getByTestId("clave-dialogo-cerrar");
    this.closeBack = page.getByTestId("clave-cerrar-volver");
    this.closeAnyway = page.getByTestId("clave-cerrar-confirmar");
    this.confirmRevoke = page.getByTestId("clave-confirmar-anular");
  }

  /** La fila (o tarjeta) de una clave, buscada por su nombre. */
  entry(name: string): Locator {
    return this.page.locator('[data-testid^="clave-fila-"]').filter({ hasText: name });
  }

  /** Espera a que la lista termine de cargar (con claves o vacía). */
  async expectLoaded() {
    await expect(this.section).toBeVisible();
    await expect(this.loading).toHaveCount(0);
  }

  /** Crea una clave y devuelve la clave completa, que solo se lee en el diálogo «Clave creada» al pulsar «Ver clave». */
  async create(name: string): Promise<string> {
    await this.createButton.click();
    await this.nameField.fill(name);
    await this.saveButton.click();
    await expect(this.secretDialog).toBeVisible();
    await expect(this.secret).toHaveAccessibleName("Clave oculta");
    await this.revealButton.click();
    await expect(this.revealButton).toHaveAttribute("aria-pressed", "true");
    const secret = (await this.secret.textContent())?.trim() ?? "";
    expect(secret).toMatch(/^flt_bot_/);
    return secret;
  }

  /** Intenta cerrar con «Listo»: aparece la confirmación y el diálogo de la clave sigue abierto. */
  async tryToClose() {
    await this.doneButton.click();
    await expect(this.closeConfirmation).toBeVisible();
    await expect(this.secretDialog).toBeVisible();
  }

  /** «Volver» en la confirmación: el diálogo de la clave sigue como estaba. */
  async goBackFromClosing() {
    await this.closeBack.click();
    await expect(this.closeConfirmation).toHaveCount(0);
    await expect(this.secretDialog).toBeVisible();
  }

  /** Cierra el diálogo «Clave creada» confirmando «Cerrar de todos modos». */
  async finishSecretDialog() {
    await this.tryToClose();
    await this.closeAnyway.click();
    await expect(this.secretDialog).toHaveCount(0);
    await expect(this.closeConfirmation).toHaveCount(0);
  }

  /** La clave completa ya no está en ninguna parte de la página. */
  async expectSecretGone(secret: string) {
    await expect(this.page.getByText(secret)).toHaveCount(0);
    await expect(this.secret).toHaveCount(0);
  }

  async expectActive(name: string) {
    await expect(this.entry(name)).toContainText("Activa");
  }

  async expectRevoked(name: string) {
    await expect(this.entry(name)).toContainText("Anulada");
    await expect(this.entry(name).getByRole("button")).toHaveCount(0);
  }

  async revoke(name: string) {
    await this.entry(name).getByRole("button", { name: `Anular la clave ${name}` }).click();
    await this.confirmRevoke.click();
    await this.expectRevoked(name);
  }

  /** Deja la lista sin claves activas (el máximo de 2 activas no debe estorbar a otras pruebas). */
  async revokeAllActive() {
    await this.expectLoaded();
    const buttons = this.section.getByRole("button", { name: /^Anular la clave / });
    while ((await buttons.count()) > 0) {
      await buttons.first().click();
      await this.confirmRevoke.click();
      await expect(this.confirmRevoke).toHaveCount(0);
    }
  }
}
