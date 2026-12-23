import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Mi orden (/mi-orden/{código}): el seguimiento con el enlace privado del correo. */
export class OrderTrackingPage {
  readonly number: Locator;
  readonly title: Locator;
  readonly message: Locator;
  readonly service: Locator;
  readonly address: Locator;
  readonly total: Locator;
  readonly notFound: Locator;
  readonly proposalHour: Locator;
  readonly accept: Locator;
  readonly decline: Locator;
  readonly cancel: Locator;
  readonly confirmCancel: Locator;
  readonly cancelHelp: Locator;
  readonly whatsApp: Locator;
  readonly actionError: Locator;
  /** Compra de equipos (021). */
  readonly lines: Locator;
  readonly distance: Locator;
  /** Compra de electrónicos (025). */
  readonly pickupPoint: Locator;
  readonly pickupAddress: Locator;
  readonly pickupHour: Locator;
  readonly payment: Locator;
  readonly accounts: Locator;
  readonly cancelConfirm: Locator;
  readonly keep: Locator;
  /** Comprobante de la transferencia (026). */
  readonly proofCard: Locator;
  readonly proofStatus: Locator;
  readonly proofReason: Locator;
  readonly proofHelp: Locator;
  readonly proofUploading: Locator;
  readonly proofError: Locator;
  readonly proofUpload: Locator;
  private readonly proofInput: Locator;

  constructor(private readonly page: Page) {
    this.number = page.getByTestId("orden-numero");
    this.title = page.getByTestId("orden-titulo");
    this.message = page.getByTestId("orden-mensaje");
    this.service = page.getByTestId("orden-servicio");
    this.address = page.getByTestId("orden-direccion");
    this.total = page.getByTestId("orden-total");
    this.notFound = page.getByTestId("orden-no-encontrada");
    this.proposalHour = page.getByTestId("orden-propuesta-hora");
    this.accept = page.getByTestId("orden-aceptar");
    this.decline = page.getByTestId("orden-rechazar");
    this.cancel = page.getByTestId("orden-cancelar");
    this.confirmCancel = page.getByTestId("orden-cancelar-confirmar");
    this.cancelHelp = page.getByTestId("orden-cancelar-ayuda");
    this.whatsApp = page.getByTestId("orden-whatsapp");
    this.actionError = page.getByTestId("orden-accion-error");
    this.lines = page.locator("[data-testid^='orden-linea-']");
    this.distance = page.getByTestId("orden-distancia");
    this.pickupPoint = page.getByTestId("orden-punto");
    this.pickupAddress = page.getByTestId("orden-punto-direccion");
    this.pickupHour = page.getByTestId("orden-hora-recogida");
    this.payment = page.getByTestId("orden-pago");
    this.accounts = page.getByTestId("orden-cuentas");
    this.cancelConfirm = page.getByTestId("orden-cancelar-confirmar");
    this.keep = page.getByTestId("orden-cancelar-volver");
    this.proofCard = page.getByTestId("orden-comprobante");
    this.proofStatus = page.getByTestId("orden-comprobante-estado");
    this.proofReason = page.getByTestId("orden-comprobante-motivo");
    this.proofHelp = page.getByTestId("orden-comprobante-ayuda");
    this.proofUploading = page.getByTestId("orden-comprobante-subiendo");
    this.proofError = page.getByTestId("orden-comprobante-error");
    this.proofUpload = page.getByTestId("orden-comprobante-subir");
    this.proofInput = page.getByTestId("orden-comprobante-input");
  }

  step(id: "recibida" | "cita" | "camino" | "visita" | "cerrada" | "recogida"): Locator {
    return this.page.getByTestId(`orden-paso-${id}`);
  }

  /** Elige el archivo del comprobante (imagen o PDF) con el selector de la tarjeta. */
  async chooseProof(file: { name: string; mimeType: string; buffer: Buffer }) {
    await this.proofInput.setInputFiles(file);
  }

  /** Abre el enlace que llegó en el correo (o uno cualquiera). */
  async open(link: string) {
    await this.page.goto(link);
  }

  async expectLoaded() {
    await expect(this.number).toBeVisible();
  }

  text(value: string): Locator {
    return this.page.getByText(value);
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
