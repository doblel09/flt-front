import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** La sección «Borradores del chatbot» de Ajustes (028.5, BOR-12; solo administrador). Celular: tarjetas; computadora: tabla. */
export class DraftsSection {
  readonly section: Locator;
  readonly loading: Locator;
  readonly empty: Locator;
  readonly error: Locator;
  readonly actionError: Locator;
  readonly dialog: Locator;
  readonly confirmRevoke: Locator;
  readonly cancelRevoke: Locator;

  constructor(private readonly page: Page) {
    this.section = page.getByTestId("borradores-seccion");
    this.loading = page.getByTestId("borradores-cargando");
    this.empty = page.getByTestId("borradores-vacio");
    this.error = page.getByTestId("borradores-error");
    this.actionError = page.getByTestId("borradores-error-accion");
    this.dialog = page.getByTestId("borradores-dialogo-anular");
    this.confirmRevoke = page.getByTestId("borradores-confirmar-anular");
    this.cancelRevoke = page.getByTestId("borradores-cancelar-anular");
  }

  /** La fila (o tarjeta) de un borrador, buscada por su id (el que devolvió la API al crearlo). */
  row(id: string): Locator {
    return this.page.getByTestId(`borradores-fila-${id}`);
  }

  revokeButton(id: string): Locator {
    return this.page.getByTestId(`borradores-anular-${id}`);
  }

  /** Espera a que la lista termine de cargar (con borradores o vacía). */
  async expectLoaded() {
    await expect(this.section).toBeVisible();
    await expect(this.loading).toHaveCount(0);
    await expect(this.error).toHaveCount(0);
  }

  /** «Anular» con confirmación; al terminar la fila queda como Anulado y sin botón. */
  async revoke(id: string) {
    await this.revokeButton(id).click();
    await expect(this.dialog).toBeVisible();
    await this.confirmRevoke.click();
    await expect(this.dialog).toHaveCount(0);
    await expect(this.row(id)).toContainText("Anulado");
    await expect(this.revokeButton(id)).toHaveCount(0);
  }
}
