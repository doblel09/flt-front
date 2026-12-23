import type { Locator, Page } from "@playwright/test";

/** El encabezado, el menú, el pie y el botón de WhatsApp de las pantallas del cliente (017). */
export class PublicSitePage {
  readonly header: Locator;
  readonly logo: Locator;
  readonly menuButton: Locator;
  readonly menu: Locator;
  readonly cart: Locator;
  readonly cartCount: Locator;
  readonly footer: Locator;
  readonly footerCity: Locator;
  readonly footerPhone: Locator;
  readonly whatsApp: Locator;
  readonly homeTitle: Locator;
  readonly aboutTitle: Locator;
  readonly contact: Locator;
  readonly contactWhatsApp: Locator;
  readonly terms: Locator;
  readonly termsContactLink: Locator;
  readonly dataSection: Locator;

  constructor(private readonly page: Page) {
    this.header = page.getByTestId("sitio-encabezado");
    this.logo = page.getByTestId("sitio-logo");
    this.menuButton = page.getByTestId("sitio-menu-boton");
    this.menu = page.getByTestId("sitio-menu");
    this.cart = page.getByTestId("sitio-carrito");
    this.cartCount = page.getByTestId("sitio-carrito-contador");
    this.footer = page.getByTestId("sitio-pie");
    this.footerCity = page.getByTestId("sitio-pie-ciudad");
    this.footerPhone = page.getByTestId("sitio-pie-telefono");
    this.whatsApp = page.getByTestId("sitio-whatsapp");
    this.homeTitle = page.getByTestId("inicio-titulo");
    this.aboutTitle = page.getByTestId("nosotros-titulo");
    this.contact = page.getByTestId("contacto");
    this.contactWhatsApp = page.getByTestId("contacto-whatsapp-numero");
    this.terms = page.getByTestId("terminos");
    this.termsContactLink = page.getByTestId("terminos-contacto");
    this.dataSection = page.getByTestId("contacto-datos");
  }

  async open(path: string) {
    await this.page.goto(path);
  }

  menuLink(name: "inicio" | "reparar" | "nosotros" | "contacto"): Locator {
    return this.page.getByTestId(`sitio-menu-${name}`);
  }

  /** El mensaje que llevaría WhatsApp, ya decodificado. */
  async whatsAppMessage(): Promise<string> {
    const href = (await this.whatsApp.getAttribute("href")) ?? "";
    return decodeURIComponent(href.split("?text=")[1] ?? "");
  }

  /** La página no debe desbordar horizontalmente (revisión a 360 px). */
  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
