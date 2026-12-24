import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** El correo es opcional (REP-08). */
export type StoreContact = { name: string; phone: string; email?: string };

/**
 * La compra de electrónicos del cliente (025): la pestaña Electrónicos del carrito (/carrito), «Recoge tu orden»
 * (/comprar-electronicos/recogida) y la confirmación (/comprar-electronicos/confirmar).
 */
export class StoreCheckoutPage {
  // Carrito
  readonly equipmentTab: Locator;
  readonly electronicsTab: Locator;
  readonly cartTotal: Locator;
  readonly cartContinue: Locator;
  readonly cartBlocked: Locator;
  readonly cartEmpty: Locator;
  // Recoge tu orden
  readonly pickupTitle: Locator;
  readonly otherPoint: Locator;
  readonly otherPointWhatsApp: Locator;
  readonly name: Locator;
  readonly phone: Locator;
  readonly email: Locator;
  readonly cash: Locator;
  readonly transfer: Locator;
  readonly terms: Locator;
  readonly total: Locator;
  readonly deadline: Locator;
  readonly send: Locator;
  readonly pickupError: Locator;
  readonly formError: Locator;
  readonly stockProblems: Locator;
  readonly termsError: Locator;
  // Confirmación
  readonly confirmation: Locator;
  readonly orderNumber: Locator;
  readonly point: Locator;
  readonly address: Locator;
  readonly hour: Locator;
  readonly confirmationTotal: Locator;
  readonly accounts: Locator;
  readonly cashNote: Locator;
  readonly viewOrder: Locator;
  readonly emailHelp: Locator;
  readonly emailError: Locator;
  readonly doneContact: Locator;
  readonly orderLink: Locator;
  readonly copyLink: Locator;
  readonly copyStatus: Locator;

  /** Solo lo que se ve: Next deja ocultas las pantallas anteriores en el documento, con los mismos identificadores. */
  private byId(id: string): Locator {
    return this.page.getByTestId(id).filter({ visible: true });
  }

  constructor(private readonly page: Page) {
    this.equipmentTab = this.byId("carrito-pestana-equipos");
    this.electronicsTab = this.byId("carrito-pestana-electronicos");
    this.cartTotal = this.byId("carrito-electronicos");
    this.cartContinue = this.byId("carrito-continuar");
    this.cartBlocked = this.byId("carrito-bloqueado");
    this.cartEmpty = this.byId("carrito-vacio");
    this.pickupTitle = this.page.getByRole("heading", { name: "Recoge tu orden" }).filter({ visible: true });
    this.otherPoint = this.byId("recogida-otro-punto");
    this.otherPointWhatsApp = this.byId("recogida-otro-punto-whatsapp");
    this.name = this.byId("recogida-nombre");
    this.phone = this.byId("recogida-celular");
    this.email = this.byId("recogida-correo");
    this.cash = this.byId("recogida-pago-Cash");
    this.transfer = this.byId("recogida-pago-Transfer");
    this.terms = this.byId("recogida-terminos");
    this.total = this.byId("recogida-total");
    this.deadline = this.byId("recogida-plazo");
    this.send = this.byId("recogida-enviar");
    this.pickupError = this.byId("recogida-error-recogida");
    this.formError = this.byId("recogida-error");
    this.stockProblems = this.byId("recogida-existencia");
    this.termsError = this.byId("recogida-terminos-error");
    this.confirmation = this.byId("confirmacion-listo");
    this.orderNumber = this.byId("confirmacion-orden");
    this.point = this.byId("confirmacion-punto");
    this.address = this.byId("confirmacion-direccion");
    this.hour = this.byId("confirmacion-hora");
    this.confirmationTotal = this.byId("confirmacion-total");
    this.accounts = this.byId("confirmacion-cuentas");
    this.cashNote = this.byId("confirmacion-pago");
    this.viewOrder = this.byId("confirmacion-ver-orden");
    this.emailHelp = this.byId("recogida-correo-ayuda");
    this.emailError = this.byId("recogida-correo-error");
    this.doneContact = this.byId("confirmacion-listo-contacto");
    this.orderLink = this.byId("confirmacion-listo-enlace-url");
    this.copyLink = this.byId("confirmacion-listo-copiar");
    this.copyStatus = this.byId("confirmacion-listo-copiado");
  }

  /** El carrito, ya en la pestaña de electrónicos y con sus líneas revisadas contra el catálogo. */
  async openElectronicsCart() {
    await this.page.goto("/carrito?pestana=electronicos");
    await expect(this.electronicsTab).toHaveAttribute("aria-selected", "true");
    await expect(this.byId("carrito-cargando")).toHaveCount(0);
  }

  cartLine(name: string): Locator {
    return this.page.locator("[data-testid^='carrito-linea-']").filter({ visible: true }).filter({ hasText: name });
  }

  cartCondition(name: string): Locator {
    return this.cartLine(name).locator("[data-testid^='carrito-estado-']");
  }

  cartQuantity(name: string): Locator {
    return this.cartLine(name).locator("[data-testid^='carrito-cantidad-']");
  }

  cartWarning(name: string): Locator {
    return this.cartLine(name).locator("[data-testid^='carrito-aviso-']");
  }

  /** El mismo punto de recogida (el nombre incluye su dirección en la tarjeta). */
  pointOption(name: string): Locator {
    return this.pointCard(name).locator("label");
  }

  /** La tarjeta del punto: su opción de radio y, si tiene ubicación, «Ver en el mapa» (TIE-08). */
  pointCard(name: string): Locator {
    return this.page.locator("[data-testid^='recogida-punto-tarjeta-']").filter({ visible: true }).filter({ hasText: name });
  }

  /** «Ver en el mapa» de un punto (TIE-08): un enlace a Google Maps que no se abre en la prueba. */
  pointMapLink(name: string): Locator {
    return this.pointCard(name).locator("[data-testid^='recogida-punto-mapa-']");
  }

  async resizeTo(width: number, height: number) {
    await this.page.setViewportSize({ width, height });
  }

  async choosePoint(name: string) {
    await this.pointOption(name).click();
    await expect(this.pointOption(name).locator("input")).toBeChecked();
  }

  day(date: string): Locator {
    return this.byId(`recogida-dia-${date}`);
  }

  hourOption(start: string): Locator {
    return this.byId(`recogida-hora-${start}`);
  }

  /** Los días con horas que se ofrecen. */
  get days(): Locator {
    return this.page.locator("[data-testid^='recogida-dia-']").filter({ visible: true });
  }

  async chooseDayAndHour(date: string, start: string) {
    await this.day(date).click();
    await this.hourOption(start).click();
    await expect(this.hourOption(start)).toHaveAttribute("aria-pressed", "true");
  }

  async fillContact(contact: StoreContact) {
    await this.name.fill(contact.name);
    await this.phone.fill(contact.phone);
    if (contact.email) await this.email.fill(contact.email);
  }

  stockProblem(productId: string): Locator {
    return this.byId(`recogida-existencia-${productId}`);
  }

  /** Lo que quedó copiado en el portapapeles (el contexto debe tener el permiso). */
  async clipboardText() {
    return this.page.evaluate(() => navigator.clipboard.readText());
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
