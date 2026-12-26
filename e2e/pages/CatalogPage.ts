import type { Locator, Page } from "@playwright/test";
import { PhotoViewerComponent } from "../components/PhotoViewerComponent";

type Category = "VideoIntercom" | "AudioIntercom" | "AccessControl";
type PropertyType = "House" | "Apartment" | "Building";

/** El catálogo público (/equipos), el detalle de un equipo y el contador del carrito (019). */
export class CatalogPage {
  readonly title: Locator;
  readonly search: Locator;
  readonly minPrice: Locator;
  readonly maxPrice: Locator;
  readonly list: Locator;
  readonly empty: Locator;
  readonly loading: Locator;
  readonly cartCount: Locator;
  readonly headerLink: Locator;
  // Detalle
  readonly name: Locator;
  readonly price: Locator;
  readonly mainImage: Locator;
  readonly viewer: PhotoViewerComponent;
  readonly quantity: Locator;
  readonly quantityMore: Locator;
  readonly addToCart: Locator;
  readonly added: Locator;
  readonly order: Locator;
  readonly warranty: Locator;
  readonly notFound: Locator;
  readonly backLink: Locator;
  /** «Capacidad: hasta N apartamentos» de la ficha (028.7). */
  readonly capacity: Locator;

  /** Solo lo que se ve: Next deja ocultas las pantallas anteriores en el documento, con los mismos identificadores. */
  private byId(id: string): Locator {
    return this.page.getByTestId(id).filter({ visible: true });
  }

  constructor(private readonly page: Page) {
    this.title = this.byId("equipos-titulo");
    this.search = this.byId("equipos-buscar");
    this.minPrice = this.byId("equipos-precio-min");
    this.maxPrice = this.byId("equipos-precio-max");
    this.list = this.byId("equipos-lista");
    this.empty = this.byId("equipos-vacio");
    this.loading = this.byId("equipos-cargando");
    this.cartCount = this.byId("sitio-carrito-contador");
    this.headerLink = this.byId("sitio-nav-equipos");
    this.name = this.byId("equipo-nombre");
    this.price = this.byId("equipo-precio");
    this.mainImage = this.byId("equipo-imagen-principal");
    this.viewer = new PhotoViewerComponent(page, "equipo");
    this.quantity = this.byId("equipo-cantidad");
    this.quantityMore = this.byId("equipo-cantidad-mas");
    this.addToCart = this.byId("equipo-agregar");
    this.added = this.byId("equipo-agregado");
    this.order = this.byId("equipo-ordenar");
    this.warranty = this.byId("equipo-garantia");
    this.notFound = this.byId("equipo-no-encontrado");
    this.backLink = this.byId("equipo-volver");
    this.capacity = this.byId("equipo-capacidad");
  }

  async open() {
    await this.page.goto("/equipos");
  }

  /** Abre el detalle por su dirección, con el identificador que sale del enlace de la tarjeta. */
  async openDetail(id: string) {
    await this.page.goto(`/equipos/${id}`);
  }

  card(name: string): Locator {
    return this.list.getByRole("listitem").filter({ hasText: name });
  }

  /** La línea de capacidad de la tarjeta de un equipo (028.7), por su identificador. */
  cardCapacity(id: string): Locator {
    return this.page.getByTestId(`equipos-capacidad-${id}`);
  }

  /** El identificador del equipo, tomado del enlace «Ver equipo» de su tarjeta. */
  async idOf(name: string): Promise<string> {
    const href = (await this.card(name).getByRole("link", { name: "Ver equipo" }).getAttribute("href")) ?? "";
    return href.split("/").pop() ?? "";
  }

  async chooseCategory(category: Category | "todas") {
    await this.byId(`equipos-categoria-${category}`).check();
  }

  async chooseProperty(type: PropertyType | "todos") {
    await this.byId(`equipos-inmueble-${type}`).check();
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
