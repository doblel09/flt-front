import { PanelMenuComponent } from "../components/PanelMenuComponent";
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Órdenes del panel (/panel/ordenes) y el detalle de cada una. */
export class OrdersPanelPage {
  readonly menuEntry: Locator;
  readonly loading: Locator;
  readonly empty: Locator;
  // Detalle
  readonly number: Locator;
  readonly status: Locator;
  readonly appointment: Locator;
  readonly appointmentStatus: Locator;
  readonly approve: Locator;
  readonly propose: Locator;
  readonly reject: Locator;
  readonly rejectReason: Locator;
  readonly rejectConfirm: Locator;
  readonly rejectReasonError: Locator;
  readonly proposalDay: Locator;
  readonly proposalSend: Locator;
  readonly note: Locator;
  readonly saveNote: Locator;
  readonly visitNote: Locator;
  readonly evaluate: Locator;
  readonly paymentAmount: Locator;
  readonly registerPayment: Locator;
  readonly close: Locator;
  readonly error: Locator;
  readonly visitTotal: Locator;
  readonly createInvoice: Locator;
  /** Compra de equipos (021). */
  readonly lines: Locator;
  readonly equipmentSubtotal: Locator;
  readonly distanceFee: Locator;
  readonly repairEquipment: Locator;
  /** Pago inicial y saldo (022). */
  readonly initialAmount: Locator;
  readonly initialMethod: Locator;
  readonly initialAmountError: Locator;
  readonly registerInitial: Locator;
  readonly onTheWay: Locator;
  readonly onTheWayReason: Locator;
  readonly installed: Locator;
  readonly restAmount: Locator;
  readonly restMethod: Locator;
  readonly restAmountError: Locator;
  readonly registerRest: Locator;
  readonly closeOrder: Locator;
  readonly closeReason: Locator;
  readonly summaryTotal: Locator;
  readonly summaryPaid: Locator;
  readonly summaryBalance: Locator;
  readonly invoiceLink: Locator;
  readonly invoiceStatus: Locator;
  /** Orden de tienda (025). */
  readonly pickupPoint: Locator;
  readonly pickupAddress: Locator;
  readonly pickupHour: Locator;
  readonly pickupRelease: Locator;
  readonly changePickup: Locator;
  readonly savePickup: Locator;
  readonly pickupError: Locator;
  readonly cancelOrder: Locator;
  readonly cancelReason: Locator;
  readonly confirmCancelOrder: Locator;
  readonly keepOrder: Locator;
  readonly paymentMethod: Locator;
  readonly subtitle: Locator;
  /** Comprobante y entrega (026). */
  readonly proofStatus: Locator;
  readonly proofFile: Locator;
  readonly proofEmpty: Locator;
  readonly proofRejection: Locator;
  readonly proofView: Locator;
  readonly proofApprove: Locator;
  readonly proofReject: Locator;
  readonly proofReason: Locator;
  readonly proofReasonError: Locator;
  readonly proofConfirmReject: Locator;
  readonly proofError: Locator;
  readonly cashReceived: Locator;
  readonly deliver: Locator;
  readonly deliverReason: Locator;
  readonly deliverError: Locator;
  /** El canal de la orden (028.5, BOR-09): la insignia del detalle, el texto de «Origen de la orden» y la tarjeta (solo si es Chatbot). */
  readonly channelBadge: Locator;
  readonly channelText: Locator;
  readonly originCard: Locator;
  /** «Apartamentos del edificio» del detalle (028.7): solo si la reparación la trae. */
  readonly apartmentCount: Locator;

  /** Solo lo que se ve: Next deja ocultas las pantallas anteriores en el documento, con los mismos identificadores. */
  private visible(id: string): Locator {
    return this.page.getByTestId(id).filter({ visible: true });
  }

  constructor(private readonly page: Page) {
    this.menuEntry = page.getByTestId("panel-menu-ordenes");
    this.loading = page.getByTestId("ordenes-cargando");
    this.empty = page.getByTestId("ordenes-vacio");
    this.number = page.getByTestId("detalle-numero");
    this.status = page.getByTestId("detalle-estado");
    this.appointment = page.getByTestId("detalle-cita");
    this.appointmentStatus = page.getByTestId("detalle-cita-estado");
    this.approve = page.getByTestId("detalle-aprobar");
    this.propose = page.getByTestId("detalle-proponer");
    this.reject = page.getByTestId("detalle-rechazar");
    this.rejectReason = page.getByTestId("detalle-rechazo-motivo");
    this.rejectConfirm = page.getByTestId("detalle-rechazo-confirmar");
    this.rejectReasonError = page.getByTestId("detalle-rechazo-motivo-error");
    this.proposalDay = page.getByTestId("detalle-propuesta-dia");
    this.proposalSend = page.getByTestId("detalle-propuesta-enviar");
    this.note = page.getByTestId("detalle-nota");
    this.saveNote = page.getByTestId("detalle-nota-guardar");
    this.visitNote = page.getByTestId("detalle-evaluar-nota");
    this.evaluate = page.getByTestId("detalle-evaluar");
    this.paymentAmount = page.getByTestId("detalle-pago-monto");
    this.registerPayment = page.getByTestId("detalle-pago-registrar");
    this.close = page.getByTestId("detalle-cerrar");
    this.error = page.getByTestId("detalle-error");
    this.visitTotal = page.getByTestId("detalle-cobro-total");
    this.createInvoice = page.getByTestId("detalle-crear-factura");
    this.lines = page.locator("[data-testid^='detalle-linea-']");
    this.equipmentSubtotal = page.getByTestId("detalle-cobro-equipos");
    this.distanceFee = page.getByTestId("detalle-cobro-distancia");
    this.repairEquipment = page.getByTestId("detalle-equipo");
    this.initialAmount = page.getByTestId("detalle-pago-inicial-monto");
    this.initialMethod = page.getByTestId("detalle-pago-inicial-metodo");
    this.initialAmountError = page.getByTestId("detalle-pago-inicial-monto-error");
    this.registerInitial = page.getByTestId("detalle-pago-inicial-registrar");
    this.onTheWay = page.getByTestId("detalle-en-camino");
    this.onTheWayReason = page.getByTestId("detalle-en-camino-motivo");
    this.installed = page.getByTestId("detalle-instalada");
    this.restAmount = page.getByTestId("detalle-resto-monto");
    this.restMethod = page.getByTestId("detalle-resto-metodo");
    this.restAmountError = page.getByTestId("detalle-resto-monto-error");
    this.registerRest = page.getByTestId("detalle-resto-registrar");
    this.closeOrder = page.getByTestId("detalle-cerrar-orden");
    this.closeReason = page.getByTestId("detalle-cerrar-motivo");
    this.summaryTotal = page.getByTestId("detalle-resumen-total");
    this.summaryPaid = page.getByTestId("detalle-resumen-pagado");
    this.summaryBalance = page.getByTestId("detalle-resumen-saldo");
    this.invoiceLink = page.getByTestId("detalle-factura-enlace");
    this.invoiceStatus = page.getByTestId("detalle-factura-estado");
    this.pickupPoint = this.visible("detalle-recogida-punto");
    this.pickupAddress = this.visible("detalle-recogida-direccion");
    this.pickupHour = this.visible("detalle-recogida-hora");
    this.pickupRelease = this.visible("detalle-recogida-liberacion");
    this.changePickup = this.visible("detalle-recogida-cambiar");
    this.savePickup = this.visible("detalle-recogida-guardar");
    this.pickupError = this.visible("detalle-recogida-error");
    this.cancelOrder = this.visible("detalle-cancelar");
    this.cancelReason = this.visible("detalle-cancelar-motivo");
    this.confirmCancelOrder = this.visible("detalle-cancelar-confirmar");
    this.keepOrder = this.visible("detalle-cancelar-volver");
    this.paymentMethod = this.visible("detalle-pago-metodo");
    this.subtitle = this.visible("ordenes-subtitulo");
    this.proofStatus = this.visible("detalle-comprobante-estado");
    this.proofFile = this.visible("detalle-comprobante-archivo");
    this.proofEmpty = this.visible("detalle-comprobante-vacio");
    this.proofRejection = this.visible("detalle-comprobante-rechazo");
    this.proofView = this.visible("detalle-comprobante-ver");
    this.proofApprove = this.visible("detalle-comprobante-aprobar");
    this.proofReject = this.visible("detalle-comprobante-rechazar");
    this.proofReason = this.visible("detalle-comprobante-motivo");
    this.proofReasonError = this.visible("detalle-comprobante-motivo-error");
    this.proofConfirmReject = this.visible("detalle-comprobante-rechazo-confirmar");
    this.proofError = this.visible("detalle-comprobante-error");
    this.cashReceived = this.visible("detalle-efectivo-confirmar");
    this.deliver = this.visible("detalle-entregar");
    this.deliverReason = this.visible("detalle-entregar-motivo");
    this.deliverError = this.visible("detalle-entregar-error");
    this.channelBadge = this.visible("orden-canal");
    this.channelText = this.visible("orden-canal-texto");
    this.originCard = this.visible("detalle-origen");
    this.apartmentCount = this.visible("detalle-apartamentos");
  }

  filter(key: "all" | "pending" | "confirmed" | "enroute" | "installed" | "evaluated" | "closed" | "cancelled"): Locator {
    return this.page.getByTestId(`ordenes-filtro-${key}`);
  }

  row(id: string): Locator {
    return this.page.getByTestId(`ordenes-fila-${id}`);
  }

  rowStatus(id: string): Locator {
    return this.page.getByTestId(`ordenes-estado-${id}`);
  }

  /** El tipo de la orden en la lista («Reparación» o «Compra de equipos»). */
  rowType(id: string): Locator {
    return this.page.getByTestId(`ordenes-tipo-${id}`);
  }

  /** La recogida (hora y punto) que muestra la fila de una orden de tienda. */
  rowPickup(id: string): Locator {
    return this.page.getByTestId(`ordenes-recogida-${id}`);
  }

  /** Las filas de la lista cuyo tipo no es una compra de electrónicos (el vendedor no debe ver ninguna). */
  get nonStoreRows(): Locator {
    return this.page.locator("[data-testid^='ordenes-tipo-']").filter({ hasNotText: "Compra de electrónicos" });
  }

  /** Los días y las horas del cambio de hora de recogida. */
  pickupDay(date: string): Locator {
    return this.visible(`detalle-recogida-dia-${date}`);
  }

  pickupHourOption(start: string): Locator {
    return this.visible(`detalle-recogida-hora-${start}`);
  }

  get pickupDays(): Locator {
    return this.page.locator("[data-testid^='detalle-recogida-dia-']").filter({ visible: true });
  }

  /** La fila de la lista con ese número de orden. */
  rowByNumber(number: string): Locator {
    return this.page.locator("[data-testid^='ordenes-fila-']").filter({ hasText: number });
  }

  /** Las filas de la lista de un cliente (por su nombre). */
  rowsOfCustomer(name: string): Locator {
    return this.page.locator("[data-testid^='ordenes-fila-']").filter({ hasText: name });
  }

  /** La insignia de canal («Chatbot» o «Web») de la fila de esa orden en la lista. */
  channelOfRow(number: string): Locator {
    return this.rowByNumber(number).locator("[data-testid^='ordenes-canal-']");
  }

  /** El identificador de la orden con ese número, tomado de su fila en la lista. */
  async idOfRow(number: string): Promise<string> {
    const testId = await this.rowByNumber(number).getAttribute("data-testid");
    return testId!.replace("ordenes-fila-", "");
  }

  proposalHour(start: string): Locator {
    return this.page.getByTestId(`detalle-propuesta-hora-${start}`);
  }

  /** En celular abre el menú de áreas; con la barra lateral no hace nada. */
  async openMenu() {
    await new PanelMenuComponent(this.page).open();
  }

  /** Entra por el menú del panel y espera la lista. */
  /** La lista de órdenes en pantalla ancha: una tabla. */
  table(): Locator {
    return this.page.getByRole("table", { name: "Órdenes" });
  }

  /** La lista de órdenes en celular: tarjetas. */
  cards(): Locator {
    return this.page.getByRole("list", { name: "Órdenes" });
  }

  /** Las filas de la lista (tarjetas o tabla). */
  rows(): Locator {
    return this.page.locator("[data-testid^='ordenes-fila-']");
  }

  /** Lo que muestra cada orden de la lista (número, tipo y estado), en el orden en que salen; igual en tarjetas y en tabla. */
  async listedOrders() {
    const rows = this.page.locator("[data-testid^='ordenes-fila-']");
    const ids = (await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.replace("ordenes-fila-", ""))));
    const result: { id: string; number: string; type: string; status: string }[] = [];
    for (const id of ids) {
      result.push({
        id,
        number: (await this.page.getByTestId(`ordenes-numero-${id}`).textContent())!.trim(),
        type: (await this.page.getByTestId(`ordenes-tipo-${id}`).textContent())!.trim(),
        status: (await this.page.getByTestId(`ordenes-estado-${id}`).textContent())!.trim(),
      });
    }
    return result;
  }

  async openList() {
    await this.openMenu();
    await this.menuEntry.click();
    await expect(this.page.getByTestId("ordenes-filtro-all")).toBeVisible();
    await expect(this.loading).toHaveCount(0);
  }

  /** «Ver comprobante» abre el archivo en otra pestaña: devuelve la dirección temporal a la que fue. */
  async viewProof(): Promise<string> {
    const [popup] = await Promise.all([this.page.waitForEvent("popup"), this.proofView.click()]);
    const url = popup.url();
    await popup.close();
    return url;
  }

  /** Abre la lista directamente (ya con sesión). */
  async open() {
    await this.page.goto("/panel/ordenes");
    await expect(this.page.getByTestId("ordenes-filtro-all")).toBeVisible();
    await expect(this.loading).toHaveCount(0);
  }

  async openOrder(id: string) {
    await this.row(id).click();
    await expect(this.number).toBeVisible();
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
