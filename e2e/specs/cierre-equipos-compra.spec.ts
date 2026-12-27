import { expect, test } from "../fixtures";
import type { AppointmentPage } from "../pages/AppointmentPage";
import type { CatalogPage } from "../pages/CatalogPage";
import type { EquipmentCartPage } from "../pages/EquipmentCartPage";
import type { EquipmentConfirmPage } from "../pages/EquipmentConfirmPage";
import type { VisitLocationPage } from "../pages/VisitLocationPage";
import { solidPng } from "../support/images";

// Necesita lo que dejó cierre-ajustes (punto de partida y tarifas) y corre después de cierre-disponibilidad, que espera los 14 días
// cerrados: publica sus propias horas en un día lejano. Crea su equipo ficticio y deja libres las horas que no usa (rechaza lo que sobra).
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const EQUIPMENT = `Videoportero de compra ${suffix}`;
const PRICE = 6500;
const STOCK = 5;
const MINUTES = 60;

let productId = "";
let acceptedNumber = "";

const pesosText = (amount: number) => `RD$${amount.toLocaleString("en-US")}`;
const clock = (minutes: number) => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${minutes >= 12 * 60 ? "p. m." : "a. m."}`;
const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

type Screens = {
  catalog: CatalogPage;
  equipmentCartPage: EquipmentCartPage;
  visitLocationPage: VisitLocationPage;
  appointmentPage: AppointmentPage;
  equipmentConfirmPage: EquipmentConfirmPage;
};

/** Del detalle del equipo a «Revisa y envía»: agrega las unidades, abre el carrito, marca el punto y aparta una hora. Devuelve lo que se vio. */
async function reachReview({ catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm }: Screens, quantity: number, hour: "first" | "last") {
  await catalog.openDetail(productId);
  for (let i = 1; i < quantity; i++) await catalog.quantityMore.click();
  await catalog.order.click();
  await cart.expectOpen();
  await expect(cart.quantity(EQUIPMENT)).toHaveText(String(quantity));
  await cart.continueButton.click();

  await expect(location.step).toContainText("Paso 2 de 4");
  await expect(location.map).toBeVisible();
  await location.fillAddress("Calle de Prueba 3, Los Mameyes", "Santo Domingo Este");
  await location.moveMap("ArrowLeft", 1);
  await location.continueButton.click();

  await appointment.expectOpen();
  const hours = await appointment.hourTimes();
  const start = hour === "first" ? hours[0] : hours[hours.length - 1];
  await appointment.hour(start).click();
  await appointment.continueButton.click();
  await confirm.expectOpen();
  return { start };
}

test.describe("Compra de equipos con instalación (E2E-05, EQU-02, EQU-03, EQU-04, EQU-05)", () => {
  test("el administrador crea un equipo con minutos de instalación y publica horas en un día lejano", async ({
    signInAs, catalogPanel, productsApi, availabilityPage,
  }) => {
    await signInAs("administrator");
    await catalogPanel.open();
    await catalogPanel.create({
      name: EQUIPMENT, model: `FC-${suffix}`, category: "VideoIntercom", price: String(PRICE), stock: String(STOCK), minutes: String(MINUTES),
      description: "Equipo ficticio para la compra.", propertyTypes: ["House"], active: true,
      photo: { name: "equipo.png", mimeType: "image/png", buffer: solidPng(64, 64, [30, 90, 200]) },
    });
    await expect(catalogPanel.row(EQUIPMENT)).toContainText(pesosText(PRICE));
    await expect(catalogPanel.stock(EQUIPMENT)).toHaveText(String(STOCK));
    productId = await productsApi.idOf("Intercom", EQUIPMENT);

    await availabilityPage.open();
    await availabilityPage.chooseDay(12);
    await availabilityPage.setSingleBlock("08:00", "17:00");
    await availabilityPage.apply.click();
    await expect(availabilityPage.notice).toContainText("Horas guardadas");
  });

  test("el cliente agrega dos equipos, ve el carrito, pone su dirección, elige la hora y envía: total = solo los equipos, sin tarifa base ni por distancia (E2E-05, EQU-03, EQU-04, EQU-06)", async ({
    catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm, orderTrackingPage: tracking, page,
  }) => {
    await catalog.openDetail(productId);
    await catalog.quantityMore.click();
    await catalog.order.click();

    // El carrito: línea con foto, precio, cantidad e instalación incluida; sin tarifa por distancia.
    await cart.expectOpen();
    await expect(cart.line(EQUIPMENT)).toHaveCount(1);
    await expect(cart.quantity(EQUIPMENT)).toHaveText("2");
    await expect(cart.price(EQUIPMENT)).toHaveText(pesosText(PRICE * 2));
    await expect(cart.installation(EQUIPMENT)).toContainText("Instalación incluida");
    await expect(cart.image(EQUIPMENT)).toBeVisible();
    await expect(cart.equipmentTotal).toContainText(pesosText(PRICE * 2));
    await expect(cart.distance).toHaveCount(0);
    await expect(cart.subtotal).toContainText(pesosText(PRICE * 2));
    await expect(cart.payment).toContainText("pago inicial");
    await expect(cart.counter).toHaveText("2");
    expect(await cart.overflowsHorizontally()).toBe(false);
    await expect(cart.continueButton).toBeEnabled();
    await cart.continueButton.click();

    // Dirección y punto, igual que en la reparación.
    await expect(location.step).toContainText("Paso 2 de 4");
    await expect(location.map).toBeVisible();
    await location.fillAddress("Calle de Prueba 3, Los Mameyes", "Santo Domingo Este");
    await location.references.fill("Portón negro");
    await location.moveMap("ArrowLeft", 1);
    expect(await location.overflowsHorizontally()).toBe(false);
    await location.continueButton.click();

    // La cita dura lo que la instalación de dos equipos de 60 minutos: 2 horas. No se muestra ninguna tarifa (EQU-06).
    await appointment.expectOpen();
    await expect(appointment.duration).toContainText("2 h");
    await expect(appointment.charge).toHaveCount(0);
    await expect(page.getByTestId("cita-cobro-base")).toHaveCount(0);
    await expect(appointment.total).toHaveCount(0);
    await expect(appointment.distance).toHaveCount(0);
    const hours = await appointment.hourTimes();
    const start = hours[hours.length - 1];
    await appointment.hour(start).click();
    expect(await appointment.overflowsHorizontally()).toBe(false);
    await appointment.continueButton.click();

    // Revisa y envía: solo los equipos; la hora muestra la duración correcta.
    await confirm.expectOpen();
    expect(await confirm.overflowsHorizontally()).toBe(false);
    await expect(confirm.line(EQUIPMENT)).toContainText(`2 × ${pesosText(PRICE)}`);
    await expect(confirm.equipment).toContainText(pesosText(PRICE * 2));
    await expect(confirm.distance).toHaveCount(0);
    await expect(confirm.total).toContainText(pesosText(PRICE * 2));
    await expect(confirm.summary).not.toContainText("Evaluación");
    await expect(confirm.summary).not.toContainText(/distancia/i);
    await expect(confirm.appointment).toContainText(`${clock(minutesOf(start))} a ${clock(minutesOf(start) + 2 * MINUTES)}`);
    await confirm.fillContact({ name: "Ana Pérez", phone: "809 555 0100", email: "equipos.cliente@correo.com" });
    await confirm.terms.check();
    await confirm.send.click();

    await expect(confirm.orderNumber).toHaveText(/^Orden \d{4}$/);
    acceptedNumber = ((await confirm.orderNumber.textContent()) ?? "").replace("Orden ", "");
    await expect(confirm.done).toContainText("Tu cita de instalación está pendiente");
    await expect(confirm.orderTotal).toContainText(pesosText(PRICE * 2));
    await expect(confirm.doneContact).toContainText("equipos.cliente@correo.com");
    await expect(confirm.orderLink).toContainText("/mi-orden/");
    // Enviar vacía el carrito.
    await expect(cart.counter).toHaveText("0");

    // Mi orden muestra los equipos y el mismo total, sin tarifa por distancia.
    await confirm.viewOrder.click();
    await tracking.expectLoaded();
    await expect(tracking.number).toHaveText(`Orden ${acceptedNumber}`);
    await expect(tracking.service).toContainText("Compra de equipos con instalación");
    await expect(tracking.lines).toHaveCount(1);
    await expect(tracking.lines.first()).toContainText(EQUIPMENT);
    await expect(tracking.lines.first()).toContainText(`2 × ${pesosText(PRICE)}`);
    await expect(tracking.distance).toHaveCount(0);
    await expect(tracking.total).toContainText(pesosText(PRICE * 2));
    await expect(tracking.step("visita")).toContainText("Instalación");
    expect(await tracking.overflowsHorizontally()).toBe(false);
  });

  test("el panel ve la orden de equipos con sus líneas, la existencia bajó, y aprobarla la conserva (EQU-05)", async ({
    signInAs, ordersPanelPage: panel, productsApi,
  }) => {
    await signInAs("administrator");
    expect(await productsApi.stockOf("Intercom", productId)).toBe(STOCK - 2);

    await panel.openList();
    const row = panel.rowByNumber(acceptedNumber).first();
    await expect(row).toContainText("Compra de equipos");
    await row.click();
    await expect(panel.number).toHaveText(`Orden ${acceptedNumber}`);
    await expect(panel.lines).toHaveCount(1);
    await expect(panel.lines.first()).toContainText(EQUIPMENT);
    await expect(panel.lines.first()).toContainText(`2 × ${pesosText(PRICE)}`);
    await expect(panel.equipmentSubtotal).toContainText(pesosText(PRICE * 2));
    await expect(panel.distanceFee).toHaveCount(0);
    await expect(panel.visitTotal).toContainText(pesosText(PRICE * 2));
    await expect(panel.repairEquipment).toHaveCount(0);
    // Una compra no se evalúa ni se cierra.
    await expect(panel.evaluate).toHaveCount(0);
    await expect(panel.close).toHaveCount(0);
    expect(await panel.overflowsHorizontally()).toBe(false);

    await panel.approve.click();
    await expect(panel.status).toHaveText("Confirmada");
    await expect(panel.evaluate).toHaveCount(0);
    expect(await productsApi.stockOf("Intercom", productId)).toBe(STOCK - 2);
  });

  test("rechazar una orden de equipos devuelve la existencia (EQU-05)", async ({
    catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm,
    signInAs, ordersPanelPage: panel, productsApi,
  }) => {
    await reachReview({ catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm }, 1, "first");
    await confirm.fillContact({ name: "José Marte", phone: "809 555 0111", email: "equipos.rechazo@correo.com" });
    await confirm.terms.check();
    await confirm.send.click();
    await expect(confirm.orderNumber).toHaveText(/^Orden \d{4}$/);
    const number = ((await confirm.orderNumber.textContent()) ?? "").replace("Orden ", "");

    await signInAs("administrator");
    expect(await productsApi.stockOf("Intercom", productId)).toBe(STOCK - 3);
    await panel.openList();
    await panel.rowByNumber(number).first().click();
    await panel.reject.click();
    await panel.rejectReason.fill("Prueba de existencia");
    await panel.rejectConfirm.click();
    await expect(panel.status).toHaveText("Cancelada");
    expect(await productsApi.stockOf("Intercom", productId)).toBe(STOCK - 2);
  });

  test("REP-08: sin correo la orden de equipos se envía, muestra el enlace y «Ver mi orden» la abre; no llega correo al cliente", async ({
    catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm,
    orderTrackingPage: tracking, signInAs, ordersPanelPage: panel, productsApi, mailbox, context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await reachReview({ catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm }, 1, "first");
    await expect(confirm.phone).toHaveAccessibleName("Celular con WhatsApp");
    await expect(confirm.email).toHaveAccessibleName("Correo (opcional)");
    await expect(confirm.emailHelp).toContainText("Recomendado:");
    await confirm.fillContact({ name: "Pedro Sosa", phone: "8095550133" });
    await confirm.terms.check();
    await confirm.send.click();

    await expect(confirm.orderNumber).toHaveText(/^Orden \d{4}$/);
    const number = ((await confirm.orderNumber.textContent()) ?? "").replace("Orden ", "").trim();
    await expect(confirm.doneContact).toContainText("Te escribiremos por WhatsApp al número 809 555 0133");
    const shownLink = ((await confirm.orderLink.textContent()) ?? "").trim();
    await confirm.copyLink.click();
    await expect(confirm.copyLink).toHaveText("Enlace copiado");
    expect(await confirm.clipboardText()).toBe(shownLink);
    await expect(confirm.copyLink).toHaveText("Copiar enlace", { timeout: 6_000 });
    expect(await confirm.overflowsHorizontally()).toBe(false);

    await mailbox.waitForSubject(`Nueva solicitud ${number}`);
    expect(await mailbox.countWithSubject("Recibimos tu solicitud", number)).toBe(0);

    await confirm.viewOrder.click();
    await tracking.expectLoaded();
    await expect(tracking.number).toHaveText(`Orden ${number}`);

    // Se rechaza para devolver la existencia y dejar libre la hora.
    await signInAs("administrator");
    await panel.openList();
    await panel.rowByNumber(number).first().click();
    await panel.reject.click();
    await panel.rejectReason.fill("Prueba sin correo");
    await panel.rejectConfirm.click();
    await expect(panel.status).toHaveText("Cancelada");
    expect(await productsApi.stockOf("Intercom", productId)).toBe(STOCK - 2);
  });

  test("pedir más unidades que las que quedan se rechaza y dice cuántas quedan; al ajustar el carrito se vuelve a elegir la hora (EQU-02)", async ({
    catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm,
    signInAs, ordersPanelPage: panel, productsApi,
  }) => {
    const left = STOCK - 2;
    await reachReview({ catalog, equipmentCartPage: cart, visitLocationPage: location, appointmentPage: appointment, equipmentConfirmPage: confirm }, left + 1, "first");
    await confirm.fillContact({ name: "Rosa Díaz", phone: "809 555 0122", email: "equipos.existencia@correo.com" });
    await confirm.terms.check();
    await confirm.send.click();

    await expect(confirm.error).toBeVisible();
    await expect(confirm.shortage(EQUIPMENT)).toContainText(`quedan ${left}`);
    await expect(confirm.done).toHaveCount(0);
    await expect(confirm.name).toHaveValue("Rosa Díaz");

    // El carrito se conserva; bajar las unidades hace que la hora apartada con la duración anterior ya no sirva.
    await confirm.fix.click();
    await cart.expectOpen();
    await expect(cart.quantity(EQUIPMENT)).toHaveText(String(left + 1));
    await cart.less(EQUIPMENT).click();
    await expect(cart.quantity(EQUIPMENT)).toHaveText(String(left));
    await confirm.open();
    await expect(confirm.staleHour).toContainText("Cambiaste el carrito");
    await expect(confirm.send).toBeDisabled();

    // Se elige la hora otra vez y se envía: las unidades que quedaban.
    await confirm.staleHourLink.click();
    await appointment.expectOpen();
    await expect(appointment.duration).toContainText(`${left} h`);
    const hours = await appointment.hourTimes();
    await appointment.hour(hours[0]).click();
    await appointment.continueButton.click();
    await confirm.expectOpen();
    await expect(confirm.staleHour).toHaveCount(0);
    await confirm.send.click();
    await expect(confirm.orderNumber).toHaveText(/^Orden \d{4}$/);
    const number = ((await confirm.orderNumber.textContent()) ?? "").replace("Orden ", "");

    // Ya no quedan: la orden se rechaza para dejar libres la existencia y la hora.
    await signInAs("administrator");
    expect(await productsApi.stockOf("Intercom", productId)).toBe(0);
    await panel.openList();
    await panel.rowByNumber(number).first().click();
    await panel.reject.click();
    await panel.rejectReason.fill("Prueba de existencia");
    await panel.rejectConfirm.click();
    await expect(panel.status).toHaveText("Cancelada");
    expect(await productsApi.stockOf("Intercom", productId)).toBe(left);
  });

  test("el carrito marca un equipo que ya no está disponible y no deja continuar hasta quitarlo (EQU-02)", async ({
    signInAs, catalogPanel, catalog, equipmentCartPage: cart,
  }) => {
    await catalog.openDetail(productId);
    await catalog.addToCart.click();
    await expect(catalog.added).toBeVisible();

    // El administrador desactiva el equipo mientras el cliente lo tiene en el carrito (otra sesión del mismo navegador de pruebas).
    await signInAs("administrator");
    await catalogPanel.open();
    await catalogPanel.toggle(EQUIPMENT).click();
    await expect(catalogPanel.status(EQUIPMENT)).toContainText("Inactivo");

    await cart.open();
    await expect(cart.line("no disponible")).toHaveCount(1);
    await expect(cart.continueButton).toBeDisabled();
    await expect(cart.blocked).toBeVisible();
    await cart.remove("no disponible").click();
    await expect(cart.empty).toBeVisible();
    await expect(cart.catalogLink).toHaveAttribute("href", "/equipos");
  });
});
