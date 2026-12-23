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
  }

  filter(key: "all" | "pending" | "confirmed" | "evaluated" | "closed" | "cancelled"): Locator {
    return this.page.getByTestId(`ordenes-filtro-${key}`);
  }

  row(id: string): Locator {
    return this.page.getByTestId(`ordenes-fila-${id}`);
  }

  rowStatus(id: string): Locator {
    return this.page.getByTestId(`ordenes-estado-${id}`);
  }

  proposalHour(start: string): Locator {
    return this.page.getByTestId(`detalle-propuesta-hora-${start}`);
  }

  /** Entra por el menú del panel y espera la lista. */
  async openList() {
    await this.menuEntry.click();
    await expect(this.page.getByTestId("ordenes-filtro-all")).toBeVisible();
    await expect(this.loading).toHaveCount(0);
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
