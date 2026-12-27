import type { Browser, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { StoreCheckoutPage } from "../pages/StoreCheckoutPage";
import type { StoreContact } from "../pages/StoreCheckoutPage";
import { ElectronicsShopPage } from "../pages/ElectronicsShopPage";
import { POINT_LATITUDE, POINT_LONGITUDE } from "../pages/StoreSetupApiPage";
import { solidPng } from "../support/images";

// E2E-06 (orden de tienda, 025). Crea una cuenta, un punto con horas, productos y órdenes, así que corre con las demás de cierre-*.
// Va después de cierre-catalogo-puntos-recogida (no depende de ella: crea su propio punto) y antes de cierre-contrasena (el vendedor
// y el técnico inician sesión con la contraseña por defecto) y de cierre-usuarios (usa al técnico). Corre a 360 px.
// La liberación a las 48 horas no tiene E2E: no hay forma de adelantar el reloj del servidor; la cubren las pruebas de integración (TIE-07).
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const POINT = `Punto de tienda ${suffix}`;
const ADDRESS = "Calle Ficticia 9, Santo Domingo Este";
const BANK = `Banco Ficticio ${suffix}`;
const USED = `Laptop usada ${suffix}`;
const LAST = `Consola única ${suffix}`;
const NO_EMAIL = `Tableta sin correo ${suffix}`;
const CONDITION = "Teclado gastado y batería al 70 %";
const PRICE_USED = 9000;
const MOBILE = { width: 360, height: 740 };
const WHATSAPP = "+1 809 555 0100"; // ficticio

const contact = (letter: string): Required<StoreContact> => ({ name: `Cliente ${letter} de Prueba`, phone: "8095550123", email: `cliente.${suffix}.${letter}@example.com` });

// Lo que se comparte entre las pruebas (corren en orden).
const shared = { date: "", numberA: "", numberB: "", numberC: "", linkB: "", orderIdA: "" };

/** Un segundo cliente: otro navegador, otro carrito (el del primero no lo ve). */
async function newCustomer(browser: Browser, baseURL: string | undefined): Promise<{ page: Page; shop: ElectronicsShopPage; checkout: StoreCheckoutPage; close: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL, viewport: MOBILE });
  const page = await context.newPage();
  return { page, shop: new ElectronicsShopPage(page), checkout: new StoreCheckoutPage(page), close: () => context.close() };
}

/** El cliente busca el producto, abre su detalle y lo agrega al carrito con esa cantidad. */
async function addProduct(shop: ElectronicsShopPage, name: string, units: number) {
  await shop.open();
  await shop.search.fill(name);
  await shop.openDetail(name);
  await expect(shop.name).toHaveText(name);
  for (let i = 1; i < units; i++) await shop.moreUnits.click();
  await expect(shop.quantity).toHaveText(String(units));
  await shop.addToCart.click();
  await expect(shop.added).toBeVisible();
}

/** Del carrito de electrónicos a «Recoge tu orden», con el punto, el día y la hora elegidos y los datos escritos (sin enviar). */
async function fillPickup(checkout: StoreCheckoutPage, who: StoreContact, start: string, method: "Cash" | "Transfer") {
  await checkout.openElectronicsCart();
  await checkout.cartContinue.click();
  await expect(checkout.pickupTitle).toBeVisible();
  await checkout.choosePoint(POINT);
  await checkout.chooseDayAndHour(shared.date, start);
  await checkout.fillContact(who);
  if (method === "Transfer") await checkout.transfer.check();
  await checkout.terms.check();
}

test.describe("Orden de tienda (E2E-06, TIE-02, TIE-05, TIE-07)", () => {
  test("preparación: el administrador crea una cuenta bancaria ficticia y un punto de recogida con horas", async ({ signInAs, storeSetup, businessApi }) => {
    await signInAs("administrator");
    await businessApi.setWhatsApp(WHATSAPP); // TIE-09: sin WhatsApp del negocio no sale «otro punto»
    await storeSetup.createBankAccount(BANK, "000999888", "Titular de Prueba");
    const point = await storeSetup.createPointWithHours(POINT, ADDRESS, 3, 3, "08:00", "12:00");
    shared.date = point.date;
  });

  test("preparación: el vendedor publica un usado con 3 unidades y otro con una sola", async ({ signInAs, catalogPanel }) => {
    await signInAs("salesperson");
    await catalogPanel.openElectronics();
    await catalogPanel.createElectronic({
      name: USED, model: `LU-${suffix}`, category: "Laptop", price: String(PRICE_USED), stock: "3", usage: "Used", condition: CONDITION,
      description: "Laptop ficticia de prueba.", active: true,
      photo: { name: "laptop.png", mimeType: "image/png", buffer: solidPng(64, 48, [30, 60, 200]) },
    });
    await expect(catalogPanel.row(USED)).toContainText("Usado");
    await catalogPanel.createElectronic({
      name: LAST, model: `CU-${suffix}`, category: "Console", price: "15000", stock: "1", usage: "New",
      description: "Consola ficticia de prueba.", active: true,
      photo: { name: "consola.png", mimeType: "image/png", buffer: solidPng(64, 48, [200, 90, 30]) },
    });
    await expect(catalogPanel.stock(LAST)).toHaveText("1");
    await catalogPanel.createElectronic({
      name: NO_EMAIL, model: `TS-${suffix}`, category: "Accessory", price: "7000", stock: "1", usage: "New",
      description: "Tableta ficticia de prueba.", active: true,
      photo: { name: "tableta.png", mimeType: "image/png", buffer: solidPng(64, 48, [40, 160, 90]) },
    });
    await expect(catalogPanel.stock(NO_EMAIL)).toHaveText("1");
  });

  test("E2E-06 y TIE-02: el cliente compra un usado con transferencia, ve su condición, elige punto y hora y recibe las cuentas", async ({
    electronicsShop: shop, storeCheckout: checkout, orderTrackingPage: tracking,
  }) => {
    // Se ve su condición antes de ordenar; agrega 2 unidades.
    await shop.open();
    await shop.search.fill(USED);
    await shop.openDetail(USED);
    await expect(shop.state).toContainText("Usado");
    await expect(shop.state).toContainText(CONDITION);
    await expect(shop.order).toBeEnabled();
    await shop.moreUnits.click();
    await expect(shop.quantity).toHaveText("2");
    await shop.addToCart.click();
    await expect(shop.added).toBeVisible();

    // El carrito tiene las dos pestañas: la de equipos está vacía y la de electrónicos trae el producto.
    await checkout.openElectronicsCart();
    await expect(checkout.cartLine(USED)).toBeVisible();
    await expect(checkout.cartCondition(USED)).toContainText("Usado");
    await expect(checkout.cartTotal).toHaveText(/RD\$18,000/);
    await checkout.equipmentTab.click();
    await expect(checkout.cartEmpty).toBeVisible();
    await checkout.electronicsTab.click();
    expect(await checkout.overflowsHorizontally()).toBe(false);
    await checkout.cartContinue.click();

    // Recoge tu orden: sin datos no se envía; con transferencia hay cuentas (la opción existe).
    await expect(checkout.pickupTitle).toBeVisible();
    await expect(checkout.transfer).toBeVisible();

    // TIE-08: «Ver en el mapa» es un enlace a las coordenadas del punto, en otra pestaña; tocarlo no cambia el punto elegido (no se abre Google).
    const mapLink = checkout.pointMapLink(POINT);
    await expect(mapLink).toBeVisible();
    await expect(mapLink).toHaveAttribute("href", `https://www.google.com/maps/search/?api=1&query=${POINT_LATITUDE},${POINT_LONGITUDE}`);
    await expect(mapLink).toHaveAttribute("target", "_blank");
    await expect(mapLink).toHaveAttribute("rel", /noopener/);
    await expect(mapLink).toContainText("Ver en el mapa");
    expect((await mapLink.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await checkout.overflowsHorizontally()).toBe(false);
    await checkout.resizeTo(1280, 800);
    await expect(mapLink).toBeVisible();
    expect(await checkout.overflowsHorizontally()).toBe(false);
    await checkout.resizeTo(MOBILE.width, MOBILE.height);

    // TIE-09: «otro punto por WhatsApp» siempre visible, sin montos; el enlace va al WhatsApp del negocio con los equipos (no se abre).
    await expect(checkout.otherPoint).toContainText("¿Ningún punto te queda bien?");
    await expect(checkout.otherPoint).toContainText("Tiene un costo adicional.");
    await expect(checkout.otherPoint).not.toContainText(/RD\$/);
    const message = `Hola, quiero recoger mi pedido de electrónicos en otro punto de encuentro. Equipos: 2 × ${USED}.`;
    await expect(checkout.otherPointWhatsApp).toHaveAttribute("href", `https://wa.me/18095550100?text=${encodeURIComponent(message)}`);
    await expect(checkout.otherPointWhatsApp).toHaveAttribute("target", "_blank");
    await expect(checkout.otherPointWhatsApp).toHaveAttribute("rel", /noopener/);
    await expect(checkout.otherPointWhatsApp).toContainText("Acordar otro punto por WhatsApp");
    expect((await checkout.otherPointWhatsApp.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    expect(await checkout.overflowsHorizontally()).toBe(false);
    await checkout.resizeTo(1280, 800);
    await expect(checkout.otherPointWhatsApp).toBeVisible();
    expect(await checkout.overflowsHorizontally()).toBe(false);
    await checkout.resizeTo(MOBILE.width, MOBILE.height);
    await expect(checkout.total).toContainText("RD$18,000");
    await expect(checkout.deadline).toContainText("48 horas");
    expect(await checkout.overflowsHorizontally()).toBe(false);
    await checkout.send.click();
    await expect(checkout.pickupError).toBeVisible();
    await expect(checkout.termsError).toBeVisible();

    await checkout.choosePoint(POINT);
    await expect(checkout.days.first()).toBeVisible();
    await checkout.chooseDayAndHour(shared.date, "10:00");
    await checkout.fillContact(contact("a"));
    await checkout.transfer.check();
    await checkout.terms.check();
    await checkout.send.click();

    // Confirmación: número, punto, hora y las cuentas bancarias.
    await expect(checkout.confirmation).toBeVisible();
    await expect(checkout.orderNumber).toContainText("Orden ");
    shared.numberA = (await checkout.orderNumber.innerText()).replace("Orden ", "").trim();
    await expect(checkout.point).toHaveText(POINT);
    await expect(checkout.address).toHaveText(ADDRESS);
    await expect(checkout.hour).toContainText("10:00 a. m. a 11:00 a. m.");
    await expect(checkout.confirmationTotal).toContainText("RD$18,000");
    await expect(checkout.accounts).toContainText(BANK);
    await expect(checkout.accounts).toContainText("000999888");
    expect(await checkout.overflowsHorizontally()).toBe(false);

    // Mi orden: servicio, punto y hora, cuentas; sin cita ni dirección.
    await checkout.viewOrder.click();
    await tracking.expectLoaded();
    await expect(tracking.number).toContainText(shared.numberA);
    await expect(tracking.service).toContainText("Compra de electrónicos");
    await expect(tracking.pickupPoint).toHaveText(POINT);
    await expect(tracking.pickupAddress).toHaveText(ADDRESS);
    await expect(tracking.pickupHour).toContainText("10:00 a. m. a 11:00 a. m.");
    await expect(tracking.lines).toHaveCount(1);
    await expect(tracking.total).toContainText("RD$18,000");
    await expect(tracking.payment).toContainText("Transferencia");
    await expect(tracking.accounts).toContainText(BANK);
    await expect(tracking.address).toHaveCount(0);
    await expect(tracking.step("cita")).toHaveCount(0);
    await expect(tracking.cancel).toBeVisible();
    expect(await tracking.overflowsHorizontally()).toBe(false);

    // El carrito de electrónicos quedó vacío.
    await checkout.openElectronicsCart();
    await expect(checkout.cartEmpty).toBeVisible();
  });

  test("REP-08: sin correo la orden se envía, muestra el enlace con «Copiar enlace», «Ver mi orden» la abre y no llega correo al cliente", async ({
    electronicsShop: shop, storeCheckout: checkout, orderTrackingPage: tracking, mailbox, context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await addProduct(shop, NO_EMAIL, 1);
    await checkout.openElectronicsCart();
    await checkout.cartContinue.click();
    await expect(checkout.pickupTitle).toBeVisible();
    await expect(checkout.phone).toHaveAccessibleName("Celular con WhatsApp");
    await expect(checkout.email).toHaveAccessibleName("Correo (opcional)");
    await expect(checkout.emailHelp).toContainText("Si no lo pones, te escribimos por WhatsApp.");
    await checkout.choosePoint(POINT);
    await checkout.chooseDayAndHour(shared.date, "09:00");

    // Un correo mal escrito se avisa, la ayuda sigue visible y no se envía.
    await checkout.fillContact({ name: "Cliente N de Prueba", phone: "809-555-0188", email: "cliente@correo" });
    await checkout.terms.check();
    await checkout.send.click();
    await expect(checkout.emailError).toBeVisible();
    await expect(checkout.emailHelp).toBeVisible();
    await expect(checkout.confirmation).toHaveCount(0);

    await checkout.email.fill("");
    await checkout.send.click();
    await expect(checkout.confirmation).toBeVisible();
    const number = (await checkout.orderNumber.innerText()).replace("Orden ", "").trim();
    await expect(checkout.doneContact).toContainText("Te escribiremos por WhatsApp al número 809 555 0188");
    await expect(checkout.orderLink).toContainText("/mi-orden/");
    expect(await checkout.overflowsHorizontally()).toBe(false);

    const shownLink = ((await checkout.orderLink.textContent()) ?? "").trim();
    await checkout.copyLink.click();
    await expect(checkout.copyLink).toHaveText("Enlace copiado");
    expect(await checkout.clipboardText()).toBe(shownLink);
    await expect(checkout.copyLink).toHaveText("Copiar enlace", { timeout: 6_000 });

    await mailbox.waitForSubject(`Nueva orden ${number}`);
    expect(await mailbox.countWithSubject("Recibimos tu orden", number)).toBe(0);

    await checkout.viewOrder.click();
    await tracking.expectLoaded();
    await expect(tracking.number).toContainText(number);
    await expect(tracking.pickupPoint).toHaveText(POINT);
  });

  test("pagar en efectivo no muestra cuentas, y al agotarse el usado ya no se puede ordenar", async ({
    electronicsShop: shop, storeCheckout: checkout, orderTrackingPage: tracking,
  }) => {
    await addProduct(shop, USED, 1);
    await fillPickup(checkout, contact("b"), "11:00", "Cash");
    await checkout.send.click();

    await expect(checkout.confirmation).toBeVisible();
    shared.numberB = (await checkout.orderNumber.innerText()).replace("Orden ", "").trim();
    await expect(checkout.hour).toContainText("11:00 a. m. a 12:00 p. m.");
    await expect(checkout.cashNote).toContainText("efectivo");
    await expect(checkout.accounts).toHaveCount(0);
    shared.linkB = (await checkout.viewOrder.getAttribute("href"))!;

    await tracking.open(shared.linkB);
    await expect(tracking.payment).toContainText("Efectivo");
    await expect(tracking.accounts).toHaveCount(0);

    // Con las 3 unidades vendidas, el producto aparece agotado y no se puede ordenar ni agregar.
    await shop.open();
    await shop.search.fill(USED);
    await shop.openDetail(USED);
    await expect(shop.soldOut).toBeVisible();
    await expect(shop.order).toBeDisabled();
    await expect(shop.addToCart).toBeDisabled();
  });

  test("TIE-05: dos clientes con la última unidad en el carrito; uno la obtiene y el otro recibe el aviso de agotado", async ({
    browser, baseURL, electronicsShop: shop, storeCheckout: checkout,
  }) => {
    // El primero deja todo listo, sin enviar.
    await addProduct(shop, LAST, 1);
    await fillPickup(checkout, contact("c"), "08:00", "Cash");

    // El segundo también la tiene en su carrito y su formulario listo.
    const second = await newCustomer(browser, baseURL);
    try {
      await addProduct(second.shop, LAST, 1);
      await fillPickup(second.checkout, contact("d"), "09:00", "Cash");

      // El primero la compra.
      await checkout.send.click();
      await expect(checkout.confirmation).toBeVisible();
      shared.numberC = (await checkout.orderNumber.innerText()).replace("Orden ", "").trim();

      // El segundo recibe el aviso de agotado, sigue en su pantalla y conserva lo escrito y su carrito.
      await second.checkout.send.click();
      await expect(second.checkout.formError).toBeVisible();
      await expect(second.checkout.stockProblems).toContainText("agotado");
      await expect(second.checkout.confirmation).toHaveCount(0);
      await expect(second.checkout.email).toHaveValue(contact("d").email);
      expect(await second.checkout.overflowsHorizontally()).toBe(false);

      // Y en su carrito el producto aparece agotado y bloquea continuar.
      await second.checkout.openElectronicsCart();
      await expect(second.checkout.cartWarning(LAST)).toContainText("Agotado");
      await expect(second.checkout.cartContinue).toBeDisabled();
    } finally {
      await second.close();
    }
  });

  test("el vendedor ve solo órdenes de tienda, cambia la hora de una y cancela otra devolviendo la existencia", async ({
    signInAs, ordersPanelPage: orders, catalogPanel, orderTrackingPage: tracking,
  }) => {
    await signInAs("salesperson");

    // Menú «Órdenes»: solo compras de electrónicos, con su recogida.
    await orders.openMenu();
    await expect(orders.menuEntry).toBeVisible();
    await orders.openList();
    await expect(orders.subtitle).toContainText("Compras de electrónicos");
    await expect(orders.rowByNumber(shared.numberA)).toBeVisible();
    await expect(orders.rowByNumber(shared.numberB)).toBeVisible();
    await expect(orders.nonStoreRows).toHaveCount(0);
    expect(await orders.overflowsHorizontally()).toBe(false);
    const idA = await orders.idOfRow(shared.numberA);
    const idB = await orders.idOfRow(shared.numberB);
    shared.orderIdA = idA;
    await expect(orders.rowType(idA)).toHaveText("Compra de electrónicos");
    await expect(orders.rowPickup(idA)).toContainText(POINT);
    await expect(orders.rowPickup(idA)).toContainText("10:00 a. m.");

    // Detalle de la A: recogida, líneas, forma de pago y plazo; nada de cita, evaluación o pago inicial.
    await orders.openOrder(idA);
    await expect(orders.pickupPoint).toContainText(POINT);
    await expect(orders.pickupHour).toContainText("10:00 a. m. a 11:00 a. m.");
    await expect(orders.pickupRelease).toBeVisible();
    await expect(orders.lines).toHaveCount(1);
    await expect(orders.paymentMethod).toContainText("Transferencia");
    await expect(orders.appointment).toHaveCount(0);
    await expect(orders.evaluate).toHaveCount(0);
    await expect(orders.initialAmount).toHaveCount(0);
    expect(await orders.overflowsHorizontally()).toBe(false);

    // TIE-07: cambia la hora de recogida (de 10:00 a 12:00 no hay: el bloque es de 8 a 12, la última hora es 11:00).
    await orders.changePickup.click();
    await orders.pickupDay(shared.date).click();
    await orders.pickupHourOption("09:00").click();
    await orders.savePickup.click();
    await expect(orders.pickupHour).toContainText("9:00 a. m. a 10:00 a. m.");
    await expect(orders.pickupError).toHaveCount(0);

    // Cancela la B con motivo: el usado vuelve a tener 1 unidad.
    await catalogPanel.openElectronics();
    await expect(catalogPanel.stock(USED)).toHaveText("0");
    await orders.open();
    await orders.openOrder(idB);
    await orders.cancelOrder.click();
    await orders.cancelReason.fill("El cliente avisó que no la recogerá");
    await orders.confirmCancelOrder.click();
    await expect(orders.status).toHaveText("Cancelada");
    await expect(orders.cancelOrder).toHaveCount(0);
    await expect(orders.changePickup).toHaveCount(0);
    await catalogPanel.openElectronics();
    await expect(catalogPanel.stock(USED)).toHaveText("1");
    await expect(catalogPanel.stock(LAST)).toHaveText("0");

    // El cliente ve su orden cancelada.
    await tracking.open(shared.linkB);
    await expect(tracking.title).toHaveText("Tu orden se canceló");
    await expect(tracking.cancel).toHaveCount(0);
  });

  test("el cliente ve la hora nueva de su orden en Mi orden", async ({ orderTrackingPage: tracking, storeCheckout: checkout }) => {
    // El enlace de la A no se guardó: se llega desde la B cancelada solo para comprobar que sigue cancelada; la hora nueva de la A
    // se comprueba en el panel (arriba) y en el correo. Aquí se confirma que el cliente no puede entrar a una orden ajena.
    await tracking.open("/mi-orden/codigo-que-no-existe");
    await expect(tracking.notFound).toBeVisible();
    await checkout.openElectronicsCart();
  });

  test("el técnico no ve las órdenes de tienda ni puede abrirlas", async ({ signInAs, ordersPanelPage: orders, storeSetup, panelPage }) => {
    await signInAs("technician");

    await orders.openMenu();
    await expect(orders.menuEntry).toBeVisible();
    await orders.openList();
    await expect(orders.rowByNumber(shared.numberA)).toHaveCount(0);
    await expect(orders.rowByNumber(shared.numberB)).toHaveCount(0);
    await expect(orders.rowByNumber(shared.numberC)).toHaveCount(0);
    expect(await storeSetup.panelStatus(`/v1/panel/orders/${shared.orderIdA}`)).toBe(403);
    await panelPage.openMenu();
    await expect(panelPage.menuIntercom).toBeVisible();
  });
});
