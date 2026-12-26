import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

export type DraftContact = { name: string; phone: string; email?: string };

/**
 * Completar el borrador del chat (028.5, /completar/<código>): el resumen, los datos, la dirección (reparación e instalación) o
 * el punto de recogida (electrónicos), el día y la hora, la forma de pago, los términos y el aviso del enlace sin validez.
 * Reutiliza los pasos de la web, por eso la ubicación y las horas de la visita llevan los identificadores `ubicacion-…` y `cita-…`.
 */
export class CompleteDraftPage {
  readonly loading: Locator;
  readonly step: Locator;
  readonly summary: Locator;
  readonly badge: Locator;
  readonly service: Locator;
  readonly equipment: Locator;
  readonly symptoms: Locator;
  readonly lines: Locator;
  readonly summaryTotal: Locator;
  readonly chatDay: Locator;
  readonly expiry: Locator;
  readonly name: Locator;
  readonly phone: Locator;
  readonly email: Locator;
  readonly propertyError: Locator;
  /** El selector «¿Dónde está instalado?» (028.8) y su etiqueta «Del chat» (solo si el tipo elegido es el que mandó el chat). */
  readonly typeField: Locator;
  readonly typeChat: Locator;
  /** El botón flotante de WhatsApp del sitio. */
  readonly whatsAppButton: Locator;
  /** «Cantidad de apartamentos» (028.7): solo con Edificio; «Del chat» si vino prellenada. */
  readonly apartmentsField: Locator;
  readonly apartments: Locator;
  readonly apartmentsChatTag: Locator;
  readonly apartmentsHelp: Locator;
  readonly apartmentsError: Locator;
  // Ubicación (reparación e instalación)
  readonly address: Locator;
  readonly city: Locator;
  readonly map: Locator;
  readonly continueLocation: Locator;
  // Electrónicos
  readonly pickupPoint: Locator;
  readonly continuePickup: Locator;
  readonly pickupHoursError: Locator;
  readonly pickupChatDayLegend: Locator;
  readonly pickupTotal: Locator;
  // Cita de la visita
  readonly visitChatDayLegend: Locator;
  readonly visitHours: Locator;
  readonly visitDays: Locator;
  readonly sendVisit: Locator;
  // Cierre
  readonly terms: Locator;
  readonly termsError: Locator;
  readonly sendPickup: Locator;
  readonly error: Locator;
  readonly hourTaken: Locator;
  readonly back: Locator;
  // Orden creada
  readonly done: Locator;
  readonly orderNumber: Locator;
  readonly doneTotal: Locator;
  readonly viewOrder: Locator;
  readonly linkUsed: Locator;
  readonly orderLinkUrl: Locator;
  // Enlace sin validez
  readonly invalid: Locator;
  readonly newLink: Locator;
  readonly noWhatsApp: Locator;
  readonly home: Locator;

  constructor(private readonly page: Page) {
    this.loading = page.getByTestId("completar-cargando");
    this.step = page.getByTestId("completar-paso");
    this.summary = page.getByTestId("completar-resumen");
    this.badge = page.getByTestId("completar-insignia");
    this.service = page.getByTestId("completar-resumen-servicio");
    this.equipment = page.getByTestId("completar-resumen-equipo");
    this.symptoms = page.getByTestId("completar-resumen-sintomas");
    this.lines = page.getByTestId("completar-resumen-lineas");
    this.summaryTotal = page.getByTestId("completar-resumen-total");
    this.chatDay = page.getByTestId("completar-resumen-dia");
    this.expiry = page.getByTestId("completar-resumen-vence");
    this.name = page.getByTestId("completar-nombre");
    this.phone = page.getByTestId("completar-celular");
    this.email = page.getByTestId("completar-correo");
    this.propertyError = page.getByTestId("completar-inmueble-error");
    this.typeField = page.getByTestId("completar-tipo-campo");
    this.typeChat = page.getByTestId("completar-tipo-chat");
    this.whatsAppButton = page.getByTestId("sitio-whatsapp");
    this.apartmentsField = page.getByTestId("completar-apartamentos-campo");
    this.apartments = page.getByTestId("completar-apartamentos");
    this.apartmentsChatTag = page.getByTestId("completar-apartamentos-chat");
    this.apartmentsHelp = page.getByTestId("completar-apartamentos-ayuda");
    this.apartmentsError = page.getByTestId("completar-apartamentos-error");
    this.address = page.getByTestId("ubicacion-direccion");
    this.city = page.getByTestId("ubicacion-ciudad");
    this.map = page.getByTestId("ubicacion-mapa");
    this.continueLocation = page.getByTestId("ubicacion-continuar");
    this.pickupPoint = page.getByTestId("completar-punto");
    this.continuePickup = page.getByTestId("completar-continuar");
    this.pickupHoursError = page.getByTestId("completar-error-hora");
    this.pickupChatDayLegend = page.getByTestId("completar-leyenda-dia-chat");
    this.pickupTotal = page.getByTestId("completar-total");
    this.visitChatDayLegend = page.getByTestId("cita-leyenda-dia-chat");
    this.visitHours = page.locator('[data-testid^="cita-hora-"]');
    this.visitDays = page.locator('[data-testid^="cita-dia-"]');
    this.sendVisit = page.getByTestId("cita-continuar");
    this.terms = page.getByTestId("completar-terminos");
    this.termsError = page.getByTestId("completar-terminos-error");
    this.sendPickup = page.getByTestId("completar-enviar");
    this.error = page.getByTestId("completar-error");
    this.hourTaken = page.getByTestId("completar-hora-ocupada");
    this.back = page.getByTestId("completar-volver");
    this.done = page.getByTestId("completar-listo");
    this.orderNumber = page.getByTestId("completar-orden");
    this.doneTotal = page.getByTestId("completar-listo-total");
    this.viewOrder = page.getByTestId("completar-ver-orden");
    this.linkUsed = page.getByTestId("completar-enlace-usado");
    this.orderLinkUrl = page.getByTestId("completar-listo-enlace-url");
    this.invalid = page.getByTestId("completar-invalido");
    this.newLink = page.getByTestId("completar-nuevo-enlace");
    this.noWhatsApp = page.getByTestId("completar-sin-whatsapp");
    this.home = page.getByTestId("completar-inicio");
  }

  /** Abre el enlace del borrador (solo la ruta: el sitio es el de la prueba) y espera a que deje de cargar. */
  async open(path: string) {
    await this.page.goto(path);
    await expect(this.loading).toHaveCount(0);
  }

  /** Abre el enlace y espera el resumen del borrador. */
  async openSummary(path: string) {
    await this.open(path);
    await expect(this.summary).toBeVisible();
  }

  async expectInvalid() {
    await expect(this.invalid).toBeVisible();
    await expect(this.summary).toHaveCount(0);
  }

  property(value: "House" | "Apartment" | "Building"): Locator {
    return this.page.getByTestId(`completar-inmueble-${value}`);
  }

  /** La etiqueta de una opción del selector (Casa, Apartamento, Edificio). */
  typeLabel(label: "Casa" | "Apartamento" | "Edificio"): Locator {
    return this.page.getByTestId(`completar-tipo-${label}`);
  }

  /** Ninguna de las tres opciones está marcada. */
  async expectNoPropertySelected() {
    for (const value of ["House", "Apartment", "Building"] as const) await expect(this.property(value)).not.toBeChecked();
  }

  private async widthOf(target: Locator): Promise<number> {
    await expect(target).toBeVisible();
    const box = await target.boundingBox();
    if (!box) throw new Error("El elemento no tiene caja");
    return box.width;
  }

  /** Paso 1 de reparación e instalación: «Continuar» mide lo mismo que un campo (la columna completa del formulario). */
  async expectContinueFillsColumn() {
    const field = await this.widthOf(this.address);
    const button = await this.widthOf(this.continueLocation);
    expect(Math.abs(button - field)).toBeLessThanOrEqual(1.5);
  }

  /** Paso 2: «Enviar solicitud» / «Enviar pedido» mide el ancho de la columna (el `main` menos sus 20 px de relleno por lado). */
  async expectSendFillsColumn() {
    const column = (await this.widthOf(this.page.locator("main").first())) - 40;
    const button = await this.widthOf(this.sendVisit);
    expect(Math.abs(button - column)).toBeLessThanOrEqual(1.5);
  }

  /** Baja hasta el final de la página y comprueba que «Continuar» no se solapa con el botón flotante de WhatsApp. */
  async expectContinueClearOfWhatsApp() {
    await this.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(this.whatsAppButton).toBeVisible();
    await expect(this.continueLocation).toBeInViewport();
    const [button, whatsApp] = [await this.continueLocation.boundingBox(), await this.whatsAppButton.boundingBox()];
    if (!button || !whatsApp) throw new Error("Falta la caja de «Continuar» o del botón de WhatsApp");
    const overlap = button.x < whatsApp.x + whatsApp.width && whatsApp.x < button.x + button.width && button.y < whatsApp.y + whatsApp.height && whatsApp.y < button.y + button.height;
    expect(overlap).toBe(false);
  }

  async fillContact(contact: DraftContact) {
    await this.name.fill(contact.name);
    await this.phone.fill(contact.phone);
    if (contact.email) await this.email.fill(contact.email);
  }

  async fillAddress(address: string, city: string) {
    await this.address.fill(address);
    await this.city.fill(city);
  }

  /** Mueve el mapa con el teclado hasta que el punto cambia (Leaflet pierde las flechas que llegan mientras anima). */
  async moveMap(key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown", presses: number) {
    await expect(this.map).toBeVisible();
    for (let i = 0; i < presses; i++) {
      const before = await this.map.getAttribute("data-point");
      await expect(async () => {
        await this.map.focus();
        await this.page.keyboard.press(key);
        await expect(this.map).not.toHaveAttribute("data-point", before ?? "", { timeout: 2_000 });
      }).toPass({ timeout: 15_000 });
    }
  }

  /** «Continuar» de la ubicación: calcula la distancia y pasa al paso 2 (día, hora, pago y términos). */
  async continueToVisitStep() {
    await this.continueLocation.click();
    await expect(this.step).toContainText("Paso 2 de 2");
  }

  /** Las horas libres de la visita, ordenadas (08:00, 08:30…). */
  async visitHourTimes(): Promise<string[]> {
    await expect(this.visitHours.first()).toBeVisible();
    return (await this.visitHours.evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.replace("cita-hora-", "")))).sort();
  }

  visitHour(start: string): Locator {
    return this.page.getByTestId(`cita-hora-${start}`);
  }

  /** Elige una hora de la visita (se aparta 10 minutos) y espera a que quede marcada. */
  async chooseVisitHour(start: string) {
    await this.visitHour(start).click();
    await expect(this.visitHour(start)).toHaveAttribute("aria-pressed", "true");
  }

  pickupDay(date: string): Locator {
    return this.page.getByTestId(`completar-dia-${date}`);
  }

  pickupHour(start: string): Locator {
    return this.page.getByTestId(`completar-hora-${start}`);
  }

  async choosePickupHour(start: string) {
    await this.pickupHour(start).click();
    await expect(this.pickupHour(start)).toHaveAttribute("aria-pressed", "true");
  }

  /** Paso 1 de electrónicos: «Continuar» lleva al día y la hora de recogida. */
  async continueToPickupStep() {
    await this.continuePickup.click();
    await expect(this.step).toContainText("Paso 2 de 2");
  }

  /** La dirección a la que apunta «Pedir un enlace nuevo» y el texto que lleva. */
  async newLinkTarget(): Promise<{ url: string; text: string | null }> {
    const href = (await this.newLink.getAttribute("href")) ?? "";
    const url = new URL(href);
    return { url: `${url.origin}${url.pathname}`, text: url.searchParams.get("text") };
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }

  /** La pantalla actual cabe en el ancho del celular (360 px): sin barra de desplazamiento horizontal. Reintenta mientras el diseño se acomoda. */
  async expectFitsViewport() {
    await expect
      .poll(() => this.page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth })))
      .toEqual(expect.objectContaining({ client: 360 }));
    await expect.poll(() => this.overflowsHorizontally()).toBe(false);
  }
}
