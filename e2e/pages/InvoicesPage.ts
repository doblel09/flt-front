import { PanelMenuComponent } from "../components/PanelMenuComponent";
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

type InvoiceType = "Repair" | "NewEquipment" | "Electronics";

/** Facturas del panel (015): el listado, Crear factura, el detalle y las garantías de Ajustes. */
export class InvoicesPage {
  // Listado
  readonly menuEntry: Locator;
  readonly create: Locator;
  readonly billed: Locator;
  readonly collected: Locator;
  readonly pending: Locator;
  readonly search: Locator;
  // Crear factura
  readonly sourceBlank: Locator;
  readonly orderSelect: Locator;
  readonly customer: Locator;
  readonly phone: Locator;
  readonly email: Locator;
  readonly addLine: Locator;
  readonly subtotal: Locator;
  readonly warrantyCheckbox: Locator;
  readonly warrantyNotConfigured: Locator;
  readonly paidToday: Locator;
  readonly issue: Locator;
  readonly saveDraft: Locator;
  readonly formError: Locator;
  readonly addFromCatalog: Locator;
  readonly catalogSearch: Locator;
  readonly catalogEmpty: Locator;
  readonly blankNote: Locator;
  readonly sourceOrder: Locator;
  readonly loadError: Locator;
  // Detalle
  readonly heading: Locator;
  readonly status: Locator;
  readonly subtotalDetail: Locator;
  readonly evaluationDiscount: Locator;
  readonly total: Locator;
  readonly balance: Locator;
  readonly warranty: Locator;
  readonly paymentAmount: Locator;
  readonly registerPayment: Locator;
  readonly pdf: Locator;
  readonly sendEmail: Locator;
  readonly sent: Locator;
  readonly whatsApp: Locator;
  readonly voidButton: Locator;
  readonly voidReason: Locator;
  readonly voidReasonError: Locator;
  readonly voidConfirm: Locator;
  readonly voidedNotice: Locator;
  readonly error: Locator;
  readonly issueDraft: Locator;
  // Garantías en Ajustes
  readonly warrantiesSection: Locator;
  readonly saveWarranties: Locator;
  readonly warrantiesSaved: Locator;

  constructor(private readonly page: Page) {
    this.menuEntry = page.getByTestId("panel-menu-facturas");
    this.create = page.getByTestId("facturas-crear");
    this.billed = page.getByTestId("facturas-resumen-facturado");
    this.collected = page.getByTestId("facturas-resumen-cobrado");
    this.pending = page.getByTestId("facturas-resumen-por-cobrar");
    this.search = page.getByTestId("facturas-buscar");
    this.sourceBlank = page.getByTestId("crear-origen-blanco");
    this.orderSelect = page.getByTestId("crear-orden");
    this.customer = page.getByTestId("crear-cliente");
    this.phone = page.getByTestId("crear-celular");
    this.email = page.getByTestId("crear-correo");
    this.addLine = page.getByTestId("crear-agregar-linea");
    this.subtotal = page.getByTestId("crear-subtotal");
    this.warrantyCheckbox = page.getByTestId("crear-garantia-incluir");
    this.warrantyNotConfigured = page.getByTestId("crear-garantia-sin-configurar");
    this.paidToday = page.getByTestId("crear-pago-hoy");
    this.issue = page.getByTestId("crear-emitir");
    this.saveDraft = page.getByTestId("crear-guardar");
    this.formError = page.getByTestId("crear-error");
    this.addFromCatalog = page.getByTestId("crear-catalogo");
    this.catalogSearch = page.getByTestId("crear-catalogo-buscar");
    this.catalogEmpty = page.getByTestId("crear-catalogo-vacio");
    this.blankNote = page.getByText("Lo que agregues en blanco no cambia el inventario.");
    this.sourceOrder = page.getByTestId("crear-origen-orden");
    this.loadError = page.getByTestId("factura-error-carga");
    this.heading = page.getByTestId("factura-numero");
    this.status = page.getByTestId("factura-estado");
    this.subtotalDetail = page.getByTestId("factura-subtotal");
    this.evaluationDiscount = page.getByTestId("factura-descuento-evaluacion");
    this.total = page.getByTestId("factura-total");
    this.balance = page.getByTestId("factura-saldo");
    this.warranty = page.getByTestId("factura-garantia");
    this.paymentAmount = page.getByTestId("factura-pago-monto");
    this.registerPayment = page.getByTestId("factura-pago-registrar");
    this.pdf = page.getByTestId("factura-pdf");
    this.sendEmail = page.getByTestId("factura-enviar");
    this.sent = page.getByTestId("factura-enviada");
    this.whatsApp = page.getByTestId("factura-whatsapp");
    this.voidButton = page.getByTestId("factura-anular");
    this.voidReason = page.getByTestId("factura-anular-motivo");
    this.voidReasonError = page.getByTestId("factura-anular-motivo-error");
    this.voidConfirm = page.getByTestId("factura-anular-confirmar");
    this.voidedNotice = page.getByTestId("factura-motivo-anulacion");
    this.error = page.getByTestId("factura-error");
    this.issueDraft = page.getByTestId("factura-emitir");
    this.warrantiesSection = page.getByTestId("garantias-seccion");
    this.saveWarranties = page.getByTestId("garantias-guardar");
    this.warrantiesSaved = page.getByTestId("garantias-guardado");
  }

  invoiceType(type: InvoiceType): Locator {
    return this.page.getByTestId(`crear-tipo-${type}`);
  }

  row(id: string): Locator {
    return this.page.getByTestId(`facturas-fila-${id}`);
  }

  /** El estado de la factura en el listado («Pagada», «Pago parcial»…). */
  rowStatus(id: string): Locator {
    return this.page.getByTestId(`facturas-estado-${id}`);
  }

  /** Cada tipo de factura que ofrece Crear factura. */
  typeButtons(): Locator {
    return this.page.locator("[data-testid^='crear-tipo-']");
  }

  catalogProduct(id: string): Locator {
    return this.page.getByTestId(`crear-catalogo-producto-${id}`);
  }

  /** Los productos del selector del catálogo, por nombre. */
  catalogProductNamed(name: string): Locator {
    return this.page.locator("[data-testid^='crear-catalogo-producto-']").filter({ hasText: name });
  }

  linePrice(index: number): Locator {
    return this.page.getByTestId(`crear-linea-precio-${index}`);
  }

  lineQuantity(index: number): Locator {
    return this.page.getByTestId(`crear-linea-cantidad-${index}`);
  }

  /** Abre el selector y elige el producto por su nombre. */
  async addProductFromCatalog(name: string) {
    await this.addFromCatalog.click();
    await this.catalogSearch.fill(name);
    await this.catalogProductNamed(name).click();
  }

  /** Los datos del cliente que hacen falta para emitir (ficticios). */
  async fillCustomer(name = "Cliente de Prueba") {
    await this.customer.fill(name);
    await this.phone.fill("809 555 0100");
    await this.email.fill("cliente@correo.com");
  }

  /** El id de la factura que se está viendo (/panel/facturas/{id}). */
  currentInvoiceId(): string {
    return new URL(this.page.url()).pathname.split("/").pop() ?? "";
  }

  lineDescription(index: number): Locator {
    return this.page.getByTestId(`crear-linea-descripcion-${index}`);
  }

  /** En celular abre el menú de áreas; con la barra lateral no hace nada. */
  async openMenu() {
    await new PanelMenuComponent(this.page).open();
  }

  /** Abre el listado por el menú y espera a que termine de cargar. */
  async openList() {
    await this.openMenu();
    await this.menuEntry.click();
    await expect(this.create).toBeVisible();
    await expect(this.page.getByTestId("facturas-cargando")).toHaveCount(0);
  }

  /** Abre el detalle de la primera factura de la lista. */
  async openFirst() {
    await this.page.locator("[data-testid^='facturas-fila-']").first().click();
  }

  /** Abre Crear factura, con la orden elegida si se da su id. */
  async openCreate(orderId?: string) {
    await this.page.goto(orderId ? `/panel/facturas/nueva?orderId=${orderId}` : "/panel/facturas/nueva");
    await expect(this.issue).toBeVisible();
  }

  async fillLine(index: number, description: string, quantity: string, price: string) {
    await this.lineDescription(index).fill(description);
    await this.page.getByTestId(`crear-linea-cantidad-${index}`).fill(quantity);
    await this.page.getByTestId(`crear-linea-precio-${index}`).fill(price);
  }

  async downloadPdf(): Promise<Buffer> {
    const download = this.page.waitForEvent("download");
    await this.pdf.click();
    const path = await (await download).path();
    return readFile(path);
  }

  /** Abre Ajustes y espera a que carguen las garantías. */
  async openWarranties() {
    await this.page.goto("/panel/ajustes");
    await expect(this.page.getByTestId("garantias-tarjeta-Repair")).toBeVisible();
  }

  async fillWarranty(type: InvoiceType, days: string, coverage: string, exclusions: string) {
    await this.page.getByTestId(`garantias-dias-${type}`).fill(days);
    await this.page.getByTestId(`garantias-cobertura-${type}`).fill(coverage);
    await this.page.getByTestId(`garantias-exclusiones-${type}`).fill(exclusions);
  }

  warrantyField(type: InvoiceType, field: "dias" | "cobertura" | "exclusiones"): Locator {
    return this.page.getByTestId(`garantias-${field}-${type}`);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
