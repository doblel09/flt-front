import { expect, test } from "../fixtures";
import { solidPng } from "../support/images";

// E2E-07 (comprobantes y entrega de una orden de tienda, 026). Crea una cuenta, un punto con horas, un producto y órdenes por la API,
// así que corre con las demás de cierre-*: antes de cierre-contrasena (el vendedor inicia sesión con la contraseña por defecto).
// Crea todo lo suyo, no depende de cierre-catalogo-tienda-orden. Corre a 360 px.
test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 360, height: 740 } });

const suffix = Date.now().toString(36);
const POINT = `Punto de comprobantes ${suffix}`;
const PRODUCT = `Monitor usado ${suffix}`;
const BANK = `Banco de Comprobantes ${suffix}`;

// Un PDF mínimo válido por su firma (empieza con %PDF- y termina con %%EOF).
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n", "ascii");
const proofPng = () => ({ name: "comprobante.png", mimeType: "image/png", buffer: solidPng(64, 48, [20, 120, 60]) });
const proofPdf = () => ({ name: "comprobante.pdf", mimeType: "application/pdf", buffer: PDF });

type Placed = { id: string; number: string; link: string };
const shared: { point?: { id: string; date: string }; transfer?: Placed; cash?: Placed; unpaid?: Placed } = {};

test.describe("Comprobantes y entrega (E2E-07, TIE-03, TIE-04)", () => {
  test("preparación: el administrador crea una cuenta bancaria ficticia y un punto de recogida con horas", async ({ signInAs, storeSetup }) => {
    await signInAs("administrator");
    await storeSetup.createBankAccount(BANK, "000777666", "Titular de Prueba");
    shared.point = await storeSetup.createPointWithHours(POINT, "Calle Ficticia 12, Santo Domingo Este", 3, 3, "08:00", "12:00");
  });

  test("preparación: el vendedor publica un usado y se crean tres órdenes (transferencia, efectivo y transferencia sin comprobante)", async ({
    signInAs, catalogPanel, productsApi, storeSetup,
  }) => {
    await signInAs("salesperson");
    await catalogPanel.openElectronics();
    await catalogPanel.createElectronic({
      name: PRODUCT, model: `MU-${suffix}`, category: "Laptop", price: "5000", stock: "5", usage: "Used", condition: "Marco rayado",
      description: "Monitor ficticio de prueba.", active: true,
      photo: { name: "monitor.png", mimeType: "image/png", buffer: solidPng(64, 48, [90, 90, 160]) },
    });
    await expect(catalogPanel.row(PRODUCT)).toBeVisible();
    const productId = await productsApi.idOf("Electronics", PRODUCT);
    const place = async (start: string, method: "Cash" | "Transfer", letter: string): Promise<Placed> => {
      const point = shared.point!;
      const order = await storeSetup.createStoreOrder({ pointId: point.id, date: point.date, start, productId, email: `comprobantes.${suffix}.${letter}@example.com`, method });
      return { id: order.id, number: order.number, link: `/mi-orden/${order.trackingCode}` };
    };
    shared.transfer = await place("08:00", "Transfer", "a");
    shared.cash = await place("09:00", "Cash", "b");
    shared.unpaid = await place("10:00", "Transfer", "c");
  });

  test("TIE-03 y TIE-04: sube imagen, se rechaza con motivo, sube PDF, se aprueba y se entrega", async ({
    signInAs, orderTrackingPage: tracking, ordersPanelPage: orders,
  }) => {
    const order = shared.transfer!;

    // El cliente: el archivo erróneo por contenido (dice ser PNG y es texto) lo rechaza el servidor y no queda comprobante.
    await tracking.open(order.link);
    await tracking.expectLoaded();
    await expect(tracking.proofStatus).toContainText("Sube el comprobante de tu transferencia");
    await expect(tracking.proofHelp).toContainText("10 MB");
    await tracking.chooseProof({ name: "falso.png", mimeType: "image/png", buffer: Buffer.from("esto no es una imagen") });
    await expect(tracking.proofError).toBeVisible();
    await expect(tracking.proofStatus).toContainText("Sube el comprobante de tu transferencia");

    // Un tipo que el navegador ya descarta (texto): ni siquiera llega al servidor.
    await tracking.chooseProof({ name: "nota.txt", mimeType: "text/plain", buffer: Buffer.from("nota") });
    await expect(tracking.proofError).toContainText("JPG, PNG o WebP, o un PDF");

    // Sube la imagen: queda por revisar.
    await tracking.chooseProof(proofPng());
    await expect(tracking.proofStatus).toContainText("Lo estamos revisando");
    await expect(tracking.proofError).toHaveCount(0);
    expect(await tracking.overflowsHorizontally()).toBe(false);

    // El vendedor: ve el comprobante, no puede entregar todavía y rechaza sin y con motivo.
    await signInAs("salesperson");
    await orders.openList();
    await orders.openOrder(order.id);
    await expect(orders.proofStatus).toContainText("Por revisar");
    await expect(orders.proofFile).toContainText("comprobante.png");
    expect(await orders.viewProof()).toMatch(/^https?:\/\//);
    await expect(orders.deliver).toBeDisabled();
    await expect(orders.deliverReason).toContainText("Verifica el comprobante");
    expect(await orders.overflowsHorizontally()).toBe(false);

    await orders.proofReject.click();
    await orders.proofConfirmReject.click();
    await expect(orders.proofReasonError).toBeVisible();
    await expect(orders.proofStatus).toContainText("Por revisar");
    await orders.proofReason.fill("No se ve el monto transferido");
    await orders.proofConfirmReject.click();
    await expect(orders.proofStatus).toContainText("Rechazado");
    await expect(orders.proofRejection).toContainText("No se ve el monto transferido");
    await expect(orders.deliver).toBeDisabled();

    // El cliente ve el motivo y sube un PDF.
    await tracking.open(order.link);
    await tracking.expectLoaded();
    await expect(tracking.proofStatus).toContainText("No pudimos aceptar tu comprobante");
    await expect(tracking.proofReason).toContainText("No se ve el monto transferido");
    await expect(tracking.proofUpload).toHaveText("Subir otro comprobante");
    await tracking.chooseProof(proofPdf());
    await expect(tracking.proofStatus).toContainText("Lo estamos revisando");
    await expect(tracking.proofReason).toHaveCount(0);

    // El vendedor lo aprueba y entrega: la orden queda Entregada.
    await orders.open();
    await orders.openOrder(order.id);
    await expect(orders.proofFile).toContainText("comprobante.pdf");
    await orders.proofApprove.click();
    await expect(orders.proofStatus).toContainText("Aprobado");
    await expect(orders.deliver).toBeEnabled();
    await orders.deliver.click();
    await expect(orders.status).toHaveText("Entregada");
    await expect(orders.deliver).toHaveCount(0);
    await expect(orders.cancelOrder).toHaveCount(0);

    // La lista la marca Entregada y el filtro «Entregadas» la muestra.
    await orders.open();
    await orders.filter("closed").click();
    await expect(orders.filter("closed")).toHaveText("Entregadas");
    await expect(orders.row(order.id)).toBeVisible();
    await expect(orders.rowStatus(order.id)).toHaveText("Entregada");

    // El cliente ve su orden entregada y ya no puede subir otro comprobante.
    await tracking.open(order.link);
    await expect(tracking.title).toHaveText("Tu orden fue entregada");
    await expect(tracking.proofStatus).toContainText("Aprobamos tu comprobante");
    await expect(tracking.proofUpload).toHaveCount(0);
  });

  test("TIE-04: una orden en efectivo se entrega con la confirmación, y una sin pago no se entrega", async ({
    signInAs, orderTrackingPage: tracking, ordersPanelPage: orders, storeSetup,
  }) => {
    const { cash, unpaid } = shared;
    await signInAs("salesperson");
    await orders.openList();

    // Efectivo: sin la casilla no se entrega; con ella, sí. Mi orden no ofrece comprobante.
    await orders.openOrder(cash!.id);
    await expect(orders.proofStatus).toHaveCount(0);
    await expect(orders.deliver).toBeDisabled();
    await expect(orders.deliverReason).toContainText("Confirma que recibiste el efectivo");
    await orders.cashReceived.check();
    await expect(orders.deliver).toBeEnabled();
    await orders.deliver.click();
    await expect(orders.status).toHaveText("Entregada");
    await tracking.open(cash!.link);
    await expect(tracking.title).toHaveText("Tu orden fue entregada");
    await expect(tracking.proofCard).toHaveCount(0);

    // Transferencia sin comprobante: el botón queda deshabilitado, el panel dice que falta y la API rechaza con PAGO_REQUERIDO.
    await orders.open();
    await orders.openOrder(unpaid!.id);
    await expect(orders.proofEmpty).toContainText("todavía no subió el comprobante");
    await expect(orders.deliver).toBeDisabled();
    expect(await storeSetup.deliver(unpaid!.id)).toEqual({ status: 409, code: "PAGO_REQUERIDO" });
    await orders.open();
    await expect(orders.rowStatus(unpaid!.id)).toHaveText("Pendiente");
  });
});
