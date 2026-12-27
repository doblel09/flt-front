import { PanelMenuComponent } from "../components/PanelMenuComponent";
import { expect, type Locator, type Page } from "@playwright/test";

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
  /** Capacidad en apartamentos de una central (028.7, opcional). */
  capacity?: string;
  active: boolean;
  photo?: Photo | Photo[];
};

type Photo = { name: string; mimeType: string; buffer: Buffer };

type ElectronicsCategory = "Mobile" | "Laptop" | "Console" | "Accessory";

export type NewElectronic = {
  name: string;
  model: string;
  category: ElectronicsCategory;
  price: string;
  stock: string;
  usage: "New" | "Used";
  /** Marca escrita a mano (opcional, TIE-10). */
  brand?: string;
  /** Solo se escribe en usados; vacío a propósito para probar que se exige. */
  condition?: string;
  description: string;
  active: boolean;
  photo?: Photo | Photo[];
};

/** Catálogo del panel (019 intercomunicación, 023 electrónicos): las pestañas, la lista, Agregar producto y Editar producto. */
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
  readonly intercomTab: Locator;
  readonly electronicsTab: Locator;
  readonly conditionError: Locator;
  readonly usageError: Locator;
  /** El campo «Marca» del formulario: texto en electrónicos, lista en intercomunicación. */
  readonly brand: Locator;
  readonly brandHelp: Locator;
  /** «Capacidad (apartamentos)» (028.7): el campo con su etiqueta, el campo numérico, su ayuda y su error. */
  readonly capacityField: Locator;
  readonly capacity: Locator;
  readonly capacityHelp: Locator;
  readonly capacityError: Locator;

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
    this.intercomTab = this.byId("catalogo-pestana-intercomunicacion");
    this.electronicsTab = this.byId("catalogo-pestana-electronicos");
    this.conditionError = this.byId("producto-condicion-error");
    this.usageError = this.byId("producto-estado-error");
    this.brand = this.byId("producto-marca");
    this.brandHelp = this.byId("producto-marca-ayuda");
    this.capacityField = this.byId("producto-capacidad-campo");
    this.capacity = this.byId("producto-capacidad");
    this.capacityHelp = this.byId("producto-capacidad-ayuda");
    this.capacityError = this.byId("producto-capacidad-error");
  }

  /** En celular abre el menú de áreas; con la barra lateral no hace nada. */
  async openMenu() {
    await new PanelMenuComponent(this.page).open();
  }

  async open() {
    await this.page.goto("/panel/catalogo");
  }

  /** El catálogo ya en la pestaña de electrónicos (la dirección es la misma que usa «Volver al catálogo»). */
  async openElectronics() {
    await this.page.goto("/panel/catalogo?area=electronicos");
  }

  /** La pantalla de crear un electrónico, escribiendo su dirección (no por la pestaña). */
  async openNewElectronicByAddress() {
    await this.page.goto("/panel/catalogo/nuevo?area=electronicos");
  }

  /** La pantalla de crear un equipo de intercomunicación, escribiendo su dirección. */
  async openNewIntercomByAddress() {
    await this.page.goto("/panel/catalogo/nuevo");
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
    if (product.capacity !== undefined) await this.capacity.fill(product.capacity);
    await this.byId("producto-descripcion").fill(product.description);
    for (const type of product.propertyTypes) await this.byId(`producto-inmueble-${type}`).check();
    if (product.active) await this.byId("producto-activo").check();
    if (product.photo) {
      await this.photoInput.setInputFiles(product.photo);
      const count = Array.isArray(product.photo) ? product.photo.length : 1;
      // La foto se sube sola; se guarda cuando termina (sin esperas fijas).
      await expect(this.page.locator("[data-testid^='fotos-foto-'][data-status='ready']").filter({ visible: true })).toHaveCount(count);
    }
  }

  async create(product: NewProduct) {
    await this.add.click();
    await this.formTitle.waitFor();
    await this.fill(product);
    await this.save.click();
  }

  async fillElectronic(product: NewElectronic) {
    await this.byId("producto-nombre").fill(product.name);
    await this.byId("producto-modelo").fill(product.model);
    if (product.brand !== undefined) await this.brand.fill(product.brand);
    await this.byId("producto-categoria").selectOption(product.category);
    await this.byId("producto-precio").fill(product.price);
    await this.byId("producto-existencia").fill(product.stock);
    await this.byId("producto-estado").selectOption(product.usage);
    if (product.condition !== undefined) await this.byId("producto-condicion").fill(product.condition);
    await this.byId("producto-descripcion").fill(product.description);
    if (product.active) await this.byId("producto-activo").check();
    if (product.photo) {
      await this.photoInput.setInputFiles(product.photo);
      const count = Array.isArray(product.photo) ? product.photo.length : 1;
      await expect(this.page.locator("[data-testid^='fotos-foto-'][data-status='ready']").filter({ visible: true })).toHaveCount(count);
    }
  }

  /** Una marca sugerida del campo de texto (las ya escritas en otros electrónicos). */
  brandSuggestion(value: string): Locator {
    return this.page.locator(`datalist option[value="${value}"]`);
  }

  /** Escribe (o reemplaza) la condición de un usado. */
  async fillCondition(text: string) {
    await this.byId("producto-condicion").fill(text);
  }

  async setUsage(usage: "New" | "Used") {
    await this.byId("producto-estado").selectOption(usage);
  }

  /** Desde la pestaña de electrónicos: Agregar producto, llenarlo y guardar. */
  async createElectronic(product: NewElectronic) {
    await this.add.click();
    await this.formTitle.waitFor();
    await this.fillElectronic(product);
    await this.save.click();
  }

  /** Abre la edición del primer producto de la lista. */
  async openFirstProduct() {
    await this.page.locator("[data-testid^='catalogo-nombre-']").first().click();
  }

  async openProduct(name: string) {
    await this.row(name).locator("[data-testid^='catalogo-nombre-']").click();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
