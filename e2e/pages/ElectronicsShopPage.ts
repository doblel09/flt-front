import type { Locator, Page } from "@playwright/test";
import { PhotoViewerComponent } from "../components/PhotoViewerComponent";

/** La tienda pública de electrónicos (/electronicos) y el detalle de un producto (023). */
export class ElectronicsShopPage {
  readonly title: Locator;
  readonly search: Locator;
  readonly list: Locator;
  readonly empty: Locator;
  readonly menuButton: Locator;
  readonly menuLink: Locator;
  readonly footerLink: Locator;
  // Detalle
  readonly name: Locator;
  readonly price: Locator;
  readonly state: Locator;
  readonly brandAndModel: Locator;
  readonly filters: Locator;
  readonly payment: Locator;
  readonly order: Locator;
  readonly addToCart: Locator;
  readonly mainImage: Locator;
  readonly viewer: PhotoViewerComponent;
  readonly notFound: Locator;
  readonly backLink: Locator;
  /** Cantidad, carrito y agotado del detalle (025). */
  readonly quantity: Locator;
  readonly moreUnits: Locator;
  readonly added: Locator;
  readonly soldOut: Locator;

  /** Solo lo que se ve: Next deja ocultas las pantallas anteriores en el documento, con los mismos identificadores. */
  private byId(id: string): Locator {
    return this.page.getByTestId(id).filter({ visible: true });
  }

  constructor(private readonly page: Page) {
    this.title = this.byId("electronicos-titulo");
    this.search = this.byId("electronicos-buscar");
    this.list = this.byId("electronicos-lista");
    this.empty = this.byId("electronicos-vacio");
    this.menuButton = this.byId("sitio-menu-boton");
    this.menuLink = this.byId("sitio-menu-electronicos");
    this.footerLink = this.byId("sitio-pie-electronicos");
    this.name = this.byId("electronico-nombre");
    this.price = this.byId("electronico-precio");
    this.state = this.byId("electronico-estado");
    this.brandAndModel = this.byId("electronico-marca-modelo");
    this.filters = this.byId("electronicos-filtros");
    this.payment = this.byId("electronico-pago");
    this.order = this.byId("electronico-ordenar");
    this.addToCart = this.byId("electronico-agregar");
    this.mainImage = this.byId("electronico-imagen-principal");
    this.viewer = new PhotoViewerComponent(page, "electronico");
    this.notFound = this.byId("electronico-no-encontrado");
    this.backLink = this.byId("electronico-volver");
    this.quantity = this.byId("electronico-cantidad");
    this.moreUnits = this.byId("electronico-cantidad-mas");
    this.added = this.byId("electronico-agregado");
    this.soldOut = this.byId("electronico-agotado");
  }

  async open() {
    await this.page.goto("/electronicos");
  }

  /** Desde Inicio, por el menú del celular (360 px). */
  async openFromMenu() {
    await this.page.goto("/");
    await this.menuButton.click();
    await this.menuLink.click();
  }

  card(name: string): Locator {
    return this.list.getByRole("listitem").filter({ hasText: name });
  }

  badge(name: string): Locator {
    return this.card(name).locator("[data-testid^='electronicos-estado-']");
  }

  /** La marca escrita que se ve en la tarjeta de un producto. */
  cardBrand(name: string): Locator {
    return this.card(name).locator("[data-testid^='electronicos-marca-']");
  }

  /** El grupo «Marca» del filtro: ya no existe (TIE-10). */
  brandFilter(): Locator {
    return this.filters.getByText("Marca", { exact: true });
  }

  /** Filtra por estado (casilla Nuevo o Usado). */
  async toggleState(state: "New" | "Used") {
    await this.byId(`electronicos-estado-${state}`).click();
  }

  async openDetail(name: string) {
    await this.card(name).getByRole("link", { name: "Ver producto" }).click();
  }

  /** Espera a que la imagen principal se haya descargado de verdad (no solo que exista la etiqueta). */
  async mainImageLoaded(): Promise<boolean> {
    await this.mainImage.waitFor();
    return this.mainImage.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      return img.naturalWidth > 0;
    });
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
