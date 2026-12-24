import { PanelMenuComponent } from "../components/PanelMenuComponent";
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Puntos de recogida (/panel/puntos-recogida): la lista de puntos y el formulario para agregar o editar. */
export class PickupPointsPage {
  readonly menuEntry: Locator;
  readonly title: Locator;
  readonly add: Locator;
  readonly empty: Locator;
  readonly loading: Locator;
  readonly notice: Locator;
  readonly form: Locator;
  readonly name: Locator;
  readonly address: Locator;
  readonly capacity: Locator;
  readonly active: Locator;
  readonly save: Locator;
  readonly cancel: Locator;
  readonly nameError: Locator;
  readonly addressError: Locator;
  readonly capacityError: Locator;
  readonly noPermission: Locator;

  constructor(private readonly page: Page) {
    this.menuEntry = page.getByTestId("panel-menu-puntos-recogida");
    this.title = page.getByTestId("puntos-titulo");
    this.add = page.getByTestId("puntos-agregar");
    this.empty = page.getByTestId("puntos-vacio");
    this.loading = page.getByTestId("puntos-cargando");
    this.notice = page.getByTestId("puntos-aviso");
    this.form = page.getByTestId("puntos-formulario");
    this.name = page.getByTestId("puntos-nombre");
    this.address = page.getByTestId("puntos-direccion");
    this.capacity = page.getByTestId("puntos-cupo-campo");
    this.active = page.getByTestId("puntos-activo");
    this.save = page.getByTestId("puntos-guardar");
    this.cancel = page.getByTestId("puntos-cancelar");
    this.nameError = page.getByTestId("puntos-nombre-error");
    this.addressError = page.getByTestId("puntos-direccion-error");
    this.capacityError = page.getByTestId("puntos-cupo-campo-error");
    this.noPermission = page.getByTestId("panel-sin-permiso");
  }

  /** En celular abre el menú de áreas; con la barra lateral no hace nada. */
  async openMenu() {
    await new PanelMenuComponent(this.page).open();
  }

  async open() {
    await this.page.goto("/panel/puntos-recogida");
  }

  async expectLoaded() {
    await expect(this.title).toBeVisible();
    await expect(this.loading).toHaveCount(0);
  }

  /** La tarjeta del punto con ese nombre. */
  card(name: string): Locator {
    return this.page.locator('[data-testid^="puntos-punto-"]', { hasText: name });
  }

  status(name: string): Locator {
    return this.card(name).locator('[data-testid^="puntos-estado-"]');
  }

  nextHours(name: string): Locator {
    return this.card(name).locator('[data-testid^="puntos-horas-"]');
  }

  capacityOf(name: string): Locator {
    return this.card(name).locator('[data-testid^="puntos-cupo-"]');
  }

  edit(name: string): Locator {
    return this.card(name).locator('[data-testid^="puntos-editar-"]');
  }

  publishHours(name: string): Locator {
    return this.card(name).locator('[data-testid^="puntos-publicar-"]');
  }

  async fill(values: { name: string; address: string; capacity: string }) {
    await this.name.fill(values.name);
    await this.address.fill(values.address);
    await this.capacity.fill(values.capacity);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
