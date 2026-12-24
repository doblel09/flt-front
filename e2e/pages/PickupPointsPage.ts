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
  readonly map: Locator;
  readonly mapCoordinates: Locator;
  readonly locationError: Locator;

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
    this.map = page.getByTestId("puntos-mapa");
    this.mapCoordinates = page.getByTestId("puntos-mapa-coordenadas");
    this.locationError = page.getByTestId("puntos-ubicacion-error");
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

  /**
   * Marca el punto tocando el mapa (TIE-08): Leaflet lleva el punto hasta ahí y el pin queda en el centro.
   * Se toca a un lado del centro para que el punto cambie aunque ya hubiera uno.
   */
  async markOnMap(offset: { x: number; y: number } = { x: 40, y: 30 }) {
    await expect(this.map).toHaveClass(/leaflet-container/); // Leaflet se carga ya montado: antes de eso el toque no hace nada
    const box = await this.map.boundingBox();
    if (!box) throw new Error("El mapa no está visible.");
    const before = await this.map.getAttribute("data-point");
    await this.map.click({ position: { x: box.width / 2 + offset.x, y: box.height / 2 + offset.y } });
    await expect(this.map).not.toHaveAttribute("data-point", before ?? "");
    await expect(this.map).not.toHaveAttribute("data-point", "");
  }

  /** Lo que queda marcado, como «lat,lng», o vacío si falta. */
  async markedPoint(): Promise<string> {
    return (await this.map.getAttribute("data-point")) ?? "";
  }

  missingLocation(name: string): Locator {
    return this.card(name).locator('[data-testid^="puntos-sin-ubicacion-"]');
  }

  async resizeTo(width: number, height: number) {
    await this.page.setViewportSize({ width, height });
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
