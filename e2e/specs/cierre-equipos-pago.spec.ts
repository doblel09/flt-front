import { expect, test } from "../fixtures";
import { solidPng } from "../support/images";

// Corre después de cierre-equipos-compra (alfabético) y usa su propio equipo ficticio y un día lejano distinto (el 11): publica sus horas.
// Deja cerrada la orden de la compra; las horas que usa quedan ocupadas en ese día.
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const EQUIPMENT = `Videoportero de pago ${suffix}`;
const PRICE = 6500;
const INITIAL = 5000;

let productId = "";
let orderNumber = "";
let trackingLink = "";
let total = 0;
let invoiceId = "";

const pesosText = (amount: number) => `RD$${amount.toLocaleString("en-US")}`;
const amountIn = (text: string | null) => Number((text ?? "").match(/RD\$([\d,]+)\s*$/)?.[1].replaceAll(",", ""));

test.describe("Pago inicial y saldo de una compra de equipos (E2E-12, EQU-06, EQU-07)", () => {
  test("el administrador crea un equipo con instalación y publica horas en un día lejano", async ({ signInAs, catalogPanel, productsApi, availabilityPage }) => {
    await signInAs("administrator");
    await catalogPanel.open();
    await catalogPanel.create({
      name: EQUIPMENT, model: `FP-${suffix}`, category: "VideoIntercom", price: String(PRICE), stock: "5", minutes: "60",
      description: "Equipo ficticio para el pago inicial.", propertyTypes: ["House"], active: true,
      photo: { name: "equipo.png", mimeType: "image/png", buffer: solidPng(64, 64, [30, 90, 200]) },
    });
    await expect(catalogPanel.row(EQUIPMENT)).toContainText(pesosText(PRICE));
    productId = await productsApi.idOf("Intercom", EQUIPMENT);

    await availabilityPage.open();
    await availabilityPage.chooseDay(11);
    await availabilityPage.setSingleBlock("08:00", "17:00");
    await availabilityPage.apply.click();
    await expect(availabilityPage.notice).toContainText("Horas guardadas");
  });

  test("el cliente compra dos equipos y envía la orden", async ({
    catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm, orderTrackingPage: tracking, page,
  }) => {
    await catalog.openDetail(productId);
    await catalog.quantityMore.click();
    await catalog.order.click();
    await cart.expectOpen();
    await cart.continueButton.click();
    await expect(location.map).toBeVisible();
    await location.fillAddress("Calle de Prueba 5, Los Mameyes", "Santo Domingo Este");
    await location.moveMap("ArrowLeft", 1);
    await expect(location.status).toContainText(/Llegamos a tu zona/);
    await location.continueButton.click();

    await appointment.expectOpen();
    const hours = await appointment.hourTimes();
    await appointment.hour(hours[0]).click();
    const distanceFee = amountIn(await appointment.distance.textContent());
    await appointment.continueButton.click();
    await confirm.expectOpen();
    await confirm.fillContact({ name: "Marta Reyes", phone: "809 555 0140", email: "equipos.pago@correo.com" });
    await confirm.terms.check();
    await confirm.send.click();
    await expect(confirm.orderNumber).toHaveText(/^Orden \d{4}$/);
    orderNumber = ((await confirm.orderNumber.textContent()) ?? "").replace("Orden ", "");
    total = PRICE * 2 + distanceFee;

    await confirm.viewOrder.click();
    await tracking.expectLoaded();
    trackingLink = page.url();
    await expect(tracking.total).toContainText(pesosText(total));
    await expect(tracking.step("camino")).toHaveAttribute("data-done", "false");
  });

  test("sin pago inicial no se puede marcar en camino ni cerrar, y el monto se valida (EQU-06)", async ({ signInAs, ordersPanelPage: panel }) => {
    await signInAs("administrator");
    await panel.openList();
    await panel.rowByNumber(orderNumber).first().click();
    await expect(panel.number).toHaveText(`Orden ${orderNumber}`);

    // Pendiente: todavía no hay nada de pago inicial.
    await expect(panel.initialAmount).toHaveCount(0);
    await panel.approve.click();
    await expect(panel.status).toHaveText("Confirmada");

    await expect(panel.initialAmount).toBeVisible();
    await expect(panel.onTheWay).toBeDisabled();
    await expect(panel.onTheWayReason).toContainText("cuando registres el pago inicial");
    await expect(panel.closeOrder).toHaveCount(0);
    await expect(panel.summaryTotal).toContainText(pesosText(total));
    await expect(panel.summaryBalance).toContainText(pesosText(total));
    expect(await panel.overflowsHorizontally()).toBe(false);

    await panel.initialAmount.fill("0");
    await panel.registerInitial.click();
    await expect(panel.initialAmountError).toContainText("mayor que cero");
    await panel.initialAmount.fill(String(total + 1));
    await panel.registerInitial.click();
    await expect(panel.initialAmountError).toContainText("no puede pasar del total");
    await expect(panel.initialAmount).toBeVisible();
  });

  test("registra RD$5,000 de pago inicial: nace la factura, el saldo es el resto y ya se puede marcar en camino (EQU-06, EQU-07)", async ({
    signInAs, ordersPanelPage: panel, invoicesPage: invoices,
  }) => {
    await signInAs("administrator");
    await panel.openList();
    await panel.rowByNumber(orderNumber).first().click();

    await panel.initialAmount.fill(String(INITIAL));
    await panel.initialMethod.selectOption("Transfer");
    await panel.registerInitial.click();

    await expect(panel.initialAmount).toHaveCount(0);
    await expect(panel.summaryPaid).toContainText(pesosText(INITIAL));
    await expect(panel.summaryBalance).toContainText(pesosText(total - INITIAL));
    await expect(panel.invoiceStatus).toHaveText("Pago parcial");
    await expect(panel.onTheWay).toBeEnabled();
    await expect(panel.onTheWayReason).toHaveCount(0);
    // Con saldo, no se puede cerrar.
    await expect(panel.closeOrder).toBeDisabled();
    expect(await panel.overflowsHorizontally()).toBe(false);

    invoiceId = ((await panel.invoiceLink.getAttribute("href")) ?? "").split("/").pop() ?? "";
    expect(invoiceId).not.toBe("");
    await invoices.openList();
    await expect(invoices.row(invoiceId)).toContainText(pesosText(total));
    await expect(invoices.rowStatus(invoiceId)).toHaveText("Pago parcial");
  });

  test("en camino e instalada: el cliente lo ve en Mi orden; con saldo no se cierra (EQU-06, EQU-07)", async ({
    signInAs, ordersPanelPage: panel, orderTrackingPage: tracking,
  }) => {
    await signInAs("administrator");
    await panel.openList();
    await panel.rowByNumber(orderNumber).first().click();

    await panel.onTheWay.click();
    await expect(panel.status).toHaveText("En camino");
    await expect(panel.onTheWay).toHaveCount(0);
    await expect(panel.closeOrder).toBeDisabled();
    await expect(panel.closeReason).toContainText("Primero márcala como instalada");

    await tracking.open(trackingLink);
    await expect(tracking.title).toHaveText("Vamos en camino");
    await expect(tracking.step("camino")).toHaveAttribute("data-done", "true");
    await expect(tracking.step("camino")).toContainText("En camino");
    await expect(tracking.step("visita")).toHaveAttribute("data-done", "false");
    expect(await tracking.overflowsHorizontally()).toBe(false);

    await panel.open();
    await panel.rowByNumber(orderNumber).first().click();
    await panel.installed.click();
    await expect(panel.status).toHaveText("Instalada");
    await expect(panel.closeOrder).toBeDisabled();
    await expect(panel.closeReason).toContainText(`Cobra el saldo de ${pesosText(total - INITIAL)}`);

    await tracking.open(trackingLink);
    await expect(tracking.title).toHaveText("Tus equipos están instalados");
    await expect(tracking.step("visita")).toHaveAttribute("data-done", "true");
    await expect(tracking.step("visita")).toContainText("Instalada");
    await expect(tracking.step("cerrada")).toHaveAttribute("data-done", "false");
  });

  test("el resto se cobra contra entrega, la factura queda Pagada y entonces se cierra la orden (EQU-07)", async ({
    signInAs, ordersPanelPage: panel, invoicesPage: invoices, orderTrackingPage: tracking,
  }) => {
    await signInAs("administrator");
    await panel.openList();
    await panel.rowByNumber(orderNumber).first().click();

    await panel.restAmount.fill(String(total - INITIAL + 1));
    await panel.registerRest.click();
    await expect(panel.restAmountError).toContainText("no puede pasar del saldo");
    await expect(panel.closeOrder).toBeDisabled();

    await panel.restAmount.fill(String(total - INITIAL));
    await panel.registerRest.click();
    await expect(panel.restAmount).toHaveCount(0);
    await expect(panel.summaryPaid).toContainText(pesosText(total));
    await expect(panel.summaryBalance).toContainText("RD$0");
    await expect(panel.invoiceStatus).toHaveText("Pagada");
    await expect(panel.closeOrder).toBeEnabled();
    await expect(panel.closeReason).toHaveCount(0);

    await panel.closeOrder.click();
    await expect(panel.status).toHaveText("Cerrada");
    await expect(panel.closeOrder).toHaveCount(0);

    await invoices.openList();
    await expect(invoices.rowStatus(invoiceId)).toHaveText("Pagada");

    await tracking.open(trackingLink);
    await expect(tracking.title).toHaveText("Tu orden está cerrada");
    await expect(tracking.step("cerrada")).toHaveAttribute("data-done", "true");
  });

  test("la lista filtra por En camino e Instaladas y la orden cerrada solo sale en Cerradas (EQU-06)", async ({ signInAs, ordersPanelPage: panel }) => {
    await signInAs("administrator");
    await panel.openList();
    await expect(panel.filter("enroute")).toHaveText("En camino");
    await expect(panel.filter("installed")).toHaveText("Instaladas");
    await panel.filter("closed").click();
    await expect(panel.rowByNumber(orderNumber).first()).toBeVisible();
    await panel.filter("installed").click();
    await expect(panel.loading).toHaveCount(0);
    await expect(panel.rowByNumber(orderNumber)).toHaveCount(0);
    expect(await panel.overflowsHorizontally()).toBe(false);
  });
});
