import { expect, test } from "../fixtures";

// Corre después de cierre-reparacion-citas: usa las tarifas de cierre-ajustes y las horas que esa prueba publicó.
test.describe.configure({ mode: "serial" });

/** «RD$3,580» o «−RD$1,420» → 3580 o 1420. */
const amountOf = (text: string) => Number(text.replace(/[^\d]/g, ""));
const pesos = (amount: number) => `RD$${amount.toLocaleString("en-US")}`;

test.describe("Facturas y garantías (E2E-13, FAC-01 a FAC-09, GAR-01, GAR-02)", () => {
  test("sin configurar, la factura lo dice; el administrador configura las garantías en Ajustes (GAR-01)", async ({ signInAs, invoicesPage: invoices }) => {
    await signInAs("administrator");
    await invoices.openList();
    await invoices.create.click();
    await invoices.sourceBlank.click();
    await expect(invoices.warrantyCheckbox).toBeDisabled();
    await expect(invoices.warrantyNotConfigured).toContainText("Configura la garantía en Ajustes");
    expect(await invoices.overflowsHorizontally()).toBe(false);

    await invoices.openWarranties();
    expect(await invoices.overflowsHorizontally()).toBe(false);
    await invoices.fillWarranty("Repair", "90", "Mano de obra y repuestos instalados", "Golpes y humedad");
    await invoices.fillWarranty("Electronics", "30", "Política para nuevos y para usados", "Mal uso");
    await invoices.saveWarranties.click();
    await expect(invoices.warrantiesSaved).toContainText("Garantías guardadas");

    await invoices.openWarranties();
    await expect(invoices.warrantyField("Repair", "dias")).toHaveValue("90");
    await expect(invoices.warrantyField("Repair", "cobertura")).toHaveValue("Mano de obra y repuestos instalados");
  });

  test("facturar una reparación: descuenta la visita pagada, emite, cobra en parcial y descarga el PDF (E2E-13)", async ({
    signInAs, ordersApi, ordersPanelPage: panel, invoicesPage: invoices,
  }) => {
    const days = await ordersApi.daysWithHours();
    const far = days[days.length - 1];
    const order = await ordersApi.create(far, (await ordersApi.freeHours(far))[0], "factura@correo.com");

    await signInAs("administrator");
    await panel.openList();
    await panel.openOrder(order.id);
    await panel.approve.click();
    await expect(panel.status).toHaveText("Confirmada");
    await panel.evaluate.click();
    await expect(panel.status).toHaveText("Evaluada");
    const visit = amountOf(await panel.visitTotal.innerText());
    expect(visit).toBeGreaterThan(0);
    await panel.registerPayment.click();
    await expect(panel.registerPayment).toHaveCount(0);

    // Crear factura desde la orden: ya viene la orden y el cliente.
    await panel.createInvoice.click();
    await expect(invoices.orderSelect).toHaveValue(order.id);
    await expect(invoices.customer).toHaveValue("Luis Prueba");
    await expect(invoices.invoiceType("Repair")).toBeDisabled();
    await expect(invoices.warrantyCheckbox).toBeChecked();
    await invoices.fillLine(0, "Mano de obra", "1", "3000");
    await invoices.addLine.click();
    await invoices.fillLine(1, "Fuente de poder", "1", "2000");
    await expect(invoices.subtotal).toHaveText("RD$5,000");
    expect(await invoices.overflowsHorizontally()).toBe(false);
    await invoices.issue.click();

    // El servidor calcula: la visita pagada se descuenta completa.
    await expect(invoices.heading).toHaveText(/Factura \d{4}/);
    await expect(invoices.status).toHaveText("Emitida");
    await expect(invoices.subtotalDetail).toContainText("RD$5,000");
    await expect(invoices.evaluationDiscount).toContainText(`−${pesos(visit)}`);
    const total = amountOf(await invoices.total.innerText());
    expect(Math.abs(total - (5000 - visit))).toBeLessThanOrEqual(1);
    await expect(invoices.warranty).toContainText("Mano de obra y repuestos instalados");
    expect(await invoices.overflowsHorizontally()).toBe(false);

    // FAC-06: pago parcial.
    await invoices.paymentAmount.fill("2000");
    await invoices.registerPayment.click();
    await expect(invoices.status).toHaveText("Pago parcial");
    expect(amountOf(await invoices.balance.innerText())).toBe(total - 2000);

    // FAC-09: PDF, correo y WhatsApp.
    const pdf = await invoices.downloadPdf();
    expect(pdf.subarray(0, 4).toString("latin1")).toBe("%PDF");
    await invoices.sendEmail.click();
    await expect(invoices.sent).toContainText("Factura enviada");
    await expect(invoices.whatsApp).toHaveAttribute("href", /^https:\/\/wa\.me\/18095550111\?text=/);

    // El listado la muestra por cobrar.
    await invoices.openList();
    await expect(invoices.pending).toContainText("RD$");
  });

  test("una factura en blanco se guarda como borrador, se emite y se anula con motivo (FAC-01, FAC-05, FAC-07)", async ({ signInAs, invoicesPage: invoices }) => {
    await signInAs("administrator");
    await invoices.openList();
    await invoices.create.click();
    await invoices.sourceBlank.click();
    await invoices.invoiceType("Electronics").click();
    await invoices.customer.fill("Pedro Santos");
    await invoices.phone.fill("809 555 0122");
    await invoices.email.fill("pedro@correo.com");
    await invoices.fillLine(0, "Cable HDMI", "2", "250");
    await expect(invoices.subtotal).toHaveText("RD$500");
    await invoices.saveDraft.click();

    await expect(invoices.heading).toHaveText("Borrador, sin número");
    await expect(invoices.status).toHaveText("Borrador");
    await expect(invoices.total).toContainText("RD$500");
    await invoices.issueDraft.click();
    await expect(invoices.heading).toHaveText(/Factura \d{4}/);
    const number = (await invoices.heading.innerText()).replace("Factura ", "");

    await invoices.voidButton.click();
    await invoices.voidConfirm.click();
    await expect(invoices.voidReasonError).toContainText("Escribe el motivo");
    await expect(invoices.status).toHaveText("Emitida");
    await invoices.voidReason.fill("Error en el cliente");
    await invoices.voidConfirm.click();
    await expect(invoices.status).toHaveText("Anulada");
    await expect(invoices.voidedNotice).toContainText("Error en el cliente");
    await expect(invoices.heading).toHaveText(`Factura ${number}`);
  });
});
