import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** El carrito de equipos (/carrito, 021): las líneas, la cantidad, el subtotal y «Continuar con la dirección». */
export class EquipmentCartPage {
  readonly title: Locator;
  readonly empty: Locator;
  readonly catalogLink: Locator;
  readonly loading: Locator;
  readonly error: Locator;
  readonly retry: Locator;
  readonly equipmentTotal: Locator;
  readonly distance: Locator;
  readonly subtotal: Locator;
  readonly payment: Locator;
  readonly blocked: Locator;
  readonly continueButton: Locator;
  readonly counter: Locator;

  /** Solo lo que se ve: Next deja ocultas las pantallas anteriores en el documento, con los mismos identificadores. */
  private byId(id: string): Locator {
    return this.page.getByTestId(id).filter({ visible: true });
  }

  constructor(private readonly page: Page) {
    this.title = this.byId("carrito-titulo");
    this.empty = this.byId("carrito-vacio");
    this.catalogLink = this.byId("carrito-catalogo");
    this.loading = this.byId("carrito-cargando");
    this.error = this.byId("carrito-error");
    this.retry = this.byId("carrito-reintentar");
    this.equipmentTotal = this.byId("carrito-equipos");
    this.distance = this.byId("carrito-distancia");
    this.subtotal = this.byId("carrito-subtotal");
    this.payment = this.byId("carrito-pago");
    this.blocked = this.byId("carrito-bloqueado");
    this.continueButton = this.byId("carrito-continuar");
    this.counter = this.byId("sitio-carrito-contador");
  }

  async open() {
    await this.page.goto("/carrito");
    await this.expectOpen();
  }

  /** El carrito ya se dibujó y terminó de revisar sus equipos contra el catálogo. */
  async expectOpen() {
    await expect(this.title).toBeVisible();
    await expect(this.loading).toHaveCount(0);
  }

  line(name: string): Locator {
    return this.page.locator("[data-testid^='carrito-linea-']").filter({ visible: true }).filter({ hasText: name });
  }

  quantity(name: string): Locator {
    return this.line(name).locator("[data-testid^='carrito-cantidad-']");
  }

  more(name: string): Locator {
    return this.line(name).locator("[data-testid^='carrito-mas-']");
  }

  less(name: string): Locator {
    return this.line(name).locator("[data-testid^='carrito-menos-']");
  }

  remove(name: string): Locator {
    return this.line(name).locator("[data-testid^='carrito-quitar-']");
  }

  price(name: string): Locator {
    return this.line(name).locator("[data-testid^='carrito-precio-']");
  }

  installation(name: string): Locator {
    return this.line(name).locator("[data-testid^='carrito-instalacion-']");
  }

  image(name: string): Locator {
    return this.line(name).locator("[data-testid^='carrito-imagen-']");
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
