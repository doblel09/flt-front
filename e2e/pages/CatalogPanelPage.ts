import type { Locator, Page } from "@playwright/test";

type Category = "VideoIntercom" | "AudioIntercom" | "AccessControl" | "SparePart";
type PropertyType = "House" | "Apartment" | "Building";

export type NewProduct = {
  name: string;
  model: string;
  category: Category;
  price: string;
  stock: string;
  minutes: string;
  description: string;
  propertyTypes: PropertyType[];
  active: boolean;
  photo?: { name: string; mimeType: string; buffer: Buffer };
};

/** Catálogo del panel (019): la lista, Agregar producto y Editar producto. */
export class CatalogPanelPage {
  readonly menuEntry: Locator;
  readonly title: Locator;
  readonly add: Locator;
  readonly search: Locator;
  readonly formTitle: Locator;
  readonly save: Locator;
  readonly saved: Locator;
  readonly formError: Locator;
  readonly photoInput: Locator;
  readonly forbidden: Locator;

  /** Solo lo que se ve: Next deja ocultas las pantallas anteriores en el documento, con los mismos identificadores. */
  private byId(id: string): Locator {
    return this.page.getByTestId(id).filter({ visible: true });
  }

  constructor(private readonly page: Page) {
    this.menuEntry = this.byId("panel-menu-catalogo");
    this.title = this.byId("catalogo-titulo");
    this.add = this.byId("catalogo-agregar");
    this.search = this.byId("catalogo-buscar");
    this.formTitle = this.byId("producto-titulo");
    this.save = this.byId("producto-guardar");
    this.saved = this.byId("producto-guardado");
    this.formError = this.byId("producto-error");
    this.photoInput = this.byId("fotos-input");
    this.forbidden = this.byId("panel-sin-permiso");
  }

  async open() {
    await this.page.goto("/panel/catalogo");
  }

  row(name: string): Locator {
    return this.page.locator("[data-testid^='catalogo-fila-']").filter({ visible: true }).filter({ hasText: name });
  }

  status(name: string): Locator {
    return this.row(name).locator("[data-testid^='catalogo-estado-']");
  }

  /** La existencia que muestra la lista del catálogo. */
  stock(name: string): Locator {
    return this.row(name).locator("[data-testid^='catalogo-existencia-']");
  }

  toggle(name: string): Locator {
    return this.row(name).locator("[data-testid^='catalogo-alternar-']");
  }

  async fill(product: NewProduct) {
    await this.byId("producto-nombre").fill(product.name);
    await this.byId("producto-modelo").fill(product.model);
    await this.byId("producto-categoria").selectOption(product.category);
    await this.byId("producto-precio").fill(product.price);
    await this.byId("producto-existencia").fill(product.stock);
    await this.byId("producto-minutos").fill(product.minutes);
    await this.byId("producto-descripcion").fill(product.description);
    for (const type of product.propertyTypes) await this.byId(`producto-inmueble-${type}`).check();
    if (product.active) await this.byId("producto-activo").check();
    if (product.photo) {
      await this.photoInput.setInputFiles(product.photo);
      // La foto se sube sola; se guarda cuando termina (sin esperas fijas).
      await this.page.locator("[data-testid^='fotos-foto-'][data-status='ready']").filter({ visible: true }).first().waitFor();
    }
  }

  async create(product: NewProduct) {
    await this.add.click();
    await this.formTitle.waitFor();
    await this.fill(product);
    await this.save.click();
  }

  async openProduct(name: string) {
    await this.row(name).locator("[data-testid^='catalogo-nombre-']").click();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
