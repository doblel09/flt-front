import { expect, test } from "../fixtures";
import type { CompleteDraftPage } from "../pages/CompleteDraftPage";
import type { RepairConfirmPage } from "../pages/RepairConfirmPage";
import type { RepairEquipmentPage } from "../pages/RepairEquipmentPage";
import type { VisitLocationPage } from "../pages/VisitLocationPage";
import type { AppointmentPage } from "../pages/AppointmentPage";
import { attempt, closeIntercomDay, closeOrders, deactivateProduct, revokeActiveApiKeys, withAdminApi } from "../support/cleanup";

// Capacidad de centrales y apartamentos del edificio (028.7: CAP-01, CAP-03, CAP-05, CAP-06, CAP-07). El modelo y n8n no se usan: el
// borrador lo crea el spec con la API del chatbot (clave creada desde Ajustes, como en cierre-borradores-aviso).
//
// Se llama cierre-* porque necesita el punto de partida y las tarifas de cierre-ajustes. Orden alfabético: corre después de
// cierre-borradores y antes de cierre-catalogo-*, cierre-clave-chatbot (máximo de 2 claves activas) y cierre-disponibilidad
// (espera los 14 días cerrados). Por eso publica sus propias horas (día 12, el mismo que usan los borradores) y, en `afterAll`
// (corre aunque una prueba falle): rechaza las órdenes que crea, cierra ese día, anula la clave del chatbot y deja sus dos productos
// inactivos, para no dejar datos que estorben a otros specs.
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const CENTRAL = `Central de prueba ${suffix}`;
const PHONE = `Teléfono de prueba ${suffix}`;
const INTERCOM_DAY = 12;
const REASON = "Limpieza de la prueba de capacidad";
const WEB = { name: `Cliente Edificio Web ${suffix}`, phone: "809 555 0140", email: `edificio.${suffix}@example.com` };
const WEB_NO_COUNT = { name: `Cliente Edificio Sin Cantidad ${suffix}`, phone: "809 555 0141", email: `edificio.sin.${suffix}@example.com` };
const CHAT = { name: `Cliente Edificio Chat ${suffix}`, phone: "809 555 0142", email: `edificio.chat.${suffix}@example.com` };
const STREET = "Calle de Capacidad 9, Los Mameyes";
const CITY = "Santo Domingo Este";

const shared = { secret: "", centralId: "", phoneId: "", webNumber: "", noCountNumber: "", chatNumber: "" };

type Hour = "first" | "last";
type WebPages = {
  equipment: RepairEquipmentPage;
  location: VisitLocationPage;
  appointment: AppointmentPage;
  confirm: RepairConfirmPage;
};

/** Reparación web de un edificio, del paso 1 al número de orden. `apartments` vacío deja el campo sin llenar. */
async function sendWebBuildingRepair({ equipment, location, appointment, confirm }: WebPages, who: typeof WEB, apartments: string, hour: Hour) {
  await equipment.open();
  await equipment.fill({ brand: "Kocom", model: "KS-100", symptoms: ["NoRing"], property: "Building" });
  await expect(equipment.apartmentsField).toBeVisible();
  if (apartments) await equipment.apartments.fill(apartments);
  await equipment.continueButton.click();

  await expect(location.step).toContainText("Paso 2 de 4");
  await expect(location.map).toBeVisible();
  await location.fillAddress(STREET, CITY);
  await location.moveMap("ArrowLeft", 1);
  await location.continueButton.click();

  await appointment.expectOpen();
  const hours = await appointment.hourTimes();
  await appointment.hour(hour === "first" ? hours[0] : hours[hours.length - 1]).click();
  await appointment.continueButton.click();

  await confirm.expectOpen();
  await confirm.fillContact(who);
  await confirm.terms.check();
  await confirm.send.click();
  await expect(confirm.orderNumber).toHaveText(/^Orden \d{4}$/);
  return ((await confirm.orderNumber.textContent()) ?? "").replace("Orden ", "").trim();
}

/** Reparación del chat: de los datos del cliente (con Edificio) a la hora elegida. No envía. */
async function fillChatRepair(draft: CompleteDraftPage) {
  await draft.fillContact(CHAT);
  await draft.property("Building").check();
  await draft.fillAddress(STREET, CITY);
  await draft.moveMap("ArrowLeft", 1);
  await draft.continueToVisitStep();
  const hours = await draft.visitHourTimes();
  await draft.chooseVisitHour(hours[hours.length - 1]);
}

/**
 * Limpieza de mejor esfuerzo, por la API con la sesión del administrador: rechaza las tres órdenes que creó el spec, cierra el día de
 * intercomunicación que publicó, anula la clave del chatbot y deja inactivos los dos productos. Cada paso es independiente y tiene tope.
 */
async function cleanUp() {
  await withAdminApi(async (api) => {
    const numbers = [shared.webNumber, shared.noCountNumber, shared.chatNumber].filter(Boolean);
    const customers = [WEB.name, WEB_NO_COUNT.name, CHAT.name];
    await attempt("rechazar las órdenes", () => closeOrders(api, (o) => numbers.includes(o.number) || customers.includes(o.customer), REASON));
    await attempt("cerrar el día de intercomunicación", () => closeIntercomDay(api, INTERCOM_DAY));
    await attempt("anular la clave del chatbot", () => revokeActiveApiKeys(api));
    for (const id of [shared.centralId, shared.phoneId].filter(Boolean)) await attempt("desactivar un producto", () => deactivateProduct(api, id));
  });
}

test.describe("Capacidad de centrales y apartamentos del edificio (E2E: CAP-01, CAP-03, CAP-05, CAP-06, CAP-07)", () => {
  test.afterAll(async () => {
    test.setTimeout(90_000);
    await cleanUp();
  });

  test("el administrador pone la capacidad a una central: 1000 da error, 60 se guarda, el teléfono no la lleva y los electrónicos no tienen el campo (CAP-01)", async ({
    signInAs, catalogPanel: panel, productsApi,
  }) => {
    await signInAs("administrator");
    await panel.open();

    // 1000 no pasa: se avisa en el campo y no se guarda.
    await panel.add.click();
    await panel.formTitle.waitFor();
    await expect(panel.capacityField).toBeVisible();
    await expect(panel.capacityHelp).toContainText("Solo para centrales");
    await panel.fill({
      name: CENTRAL, model: `CC-${suffix}`, category: "AudioIntercom", price: "25000", stock: "3", minutes: "120",
      description: "Central ficticia para la prueba.", propertyTypes: ["Building"], capacity: "1000", active: true,
    });
    await panel.save.click();
    await expect(panel.capacityError).toBeVisible();
    await expect(panel.capacityError).toContainText("entre 1 y 999");
    await expect(panel.formTitle).toBeVisible(); // sigue en el formulario

    // 60 sí.
    await panel.capacity.fill("60");
    await panel.save.click();
    await expect(panel.title).toBeVisible();
    await expect(panel.row(CENTRAL)).toContainText("RD$25,000");
    shared.centralId = await productsApi.idOf("Intercom", CENTRAL);

    // La edición la trae guardada.
    await panel.openProduct(CENTRAL);
    await expect(panel.capacity).toHaveValue("60");

    // Un equipo que no es central (un teléfono): sin capacidad.
    await panel.open();
    await panel.create({
      name: PHONE, model: `TP-${suffix}`, category: "AudioIntercom", price: "3500", stock: "5", minutes: "30",
      description: "Teléfono ficticio para la prueba.", propertyTypes: ["Apartment"], active: true,
    });
    await expect(panel.row(PHONE)).toContainText("RD$3,500");
    shared.phoneId = await productsApi.idOf("Intercom", PHONE);

    // Los electrónicos no tienen el campo.
    await panel.openNewElectronicByAddress();
    await expect(panel.formTitle).toBeVisible();
    await expect(panel.capacityField).toHaveCount(0);
    await expect(panel.capacity).toHaveCount(0);
  });

  test("el cliente ve «Capacidad: hasta 60 apartamentos» en el catálogo y la ficha; el teléfono no muestra la línea (CAP-03)", async ({ catalog }) => {
    await catalog.open();
    await expect(catalog.title).toBeVisible();
    await catalog.search.fill(CENTRAL);
    await expect(catalog.card(CENTRAL)).toBeVisible();
    await expect(catalog.cardCapacity(shared.centralId)).toHaveText("Capacidad: hasta 60 apartamentos");
    expect(await catalog.overflowsHorizontally()).toBe(false);
    await catalog.card(CENTRAL).getByRole("link", { name: "Ver equipo" }).click();
    await expect(catalog.name).toHaveText(CENTRAL);
    await expect(catalog.capacity).toHaveText("Capacidad: hasta 60 apartamentos");

    await catalog.open();
    await catalog.search.fill(PHONE);
    await expect(catalog.card(PHONE)).toBeVisible();
    await expect(catalog.cardCapacity(shared.phoneId)).toHaveCount(0);
    await catalog.card(PHONE).getByRole("link", { name: "Ver equipo" }).click();
    await expect(catalog.name).toHaveText(PHONE);
    await expect(catalog.capacity).toHaveCount(0);
  });

  test("preparación: el administrador publica horas y crea la clave del chatbot", async ({ signInAs, availabilityPage, settingsPage, chatbotKeys: keys }) => {
    await signInAs("administrator");
    await availabilityPage.publishDay(INTERCOM_DAY, "08:00", "17:00");

    await settingsPage.open();
    await keys.revokeAllActive();
    shared.secret = await keys.create(`e2e capacidad ${suffix}`);
    await keys.finishSecretDialog();
  });

  test("reparación web: el campo solo aparece con Edificio, 1000 da error y con 24 la orden del panel muestra «Apartamentos del edificio: 24» (CAP-05, CAP-07)", async ({
    repairEquipmentPage: equipment, visitLocationPage: location, appointmentPage: appointment, repairConfirmPage: confirm,
    signInAs, ordersPanelPage: panel,
  }) => {
    await equipment.open();
    await equipment.chooseBrand("Kocom");
    await equipment.symptom("NoRing").check();
    for (const property of ["House", "Apartment"] as const) {
      await equipment.property(property).check();
      await expect(equipment.apartmentsField).toHaveCount(0);
    }
    await equipment.property("Building").check();
    await expect(equipment.apartmentsField).toBeVisible();
    await expect(equipment.apartmentsHelp).toBeVisible();
    await equipment.apartments.fill("1000");
    await equipment.continueButton.click();
    await expect(equipment.apartmentsError).toBeVisible();
    await expect(location.step).toHaveCount(0);

    // Al volver a Casa el campo se va, y con él lo escrito.
    await equipment.property("House").check();
    await expect(equipment.apartmentsField).toHaveCount(0);
    await equipment.property("Building").check();
    await expect(equipment.apartments).toHaveValue("");

    shared.webNumber = await sendWebBuildingRepair({ equipment, location, appointment, confirm }, WEB, "24", "first");

    await signInAs("administrator");
    await panel.open();
    await panel.rowByNumber(shared.webNumber).first().click();
    await expect(panel.apartmentCount).toContainText("Apartamentos del edificio");
    await expect(panel.apartmentCount).toContainText("24");
  });

  test("reparación web de un edificio sin cantidad: se crea y el detalle no trae la fila (CAP-06, CAP-07)", async ({
    repairEquipmentPage: equipment, visitLocationPage: location, appointmentPage: appointment, repairConfirmPage: confirm,
    signInAs, ordersPanelPage: panel,
  }) => {
    shared.noCountNumber = await sendWebBuildingRepair({ equipment, location, appointment, confirm }, WEB_NO_COUNT, "", "last");

    await signInAs("administrator");
    await panel.open();
    await panel.rowByNumber(shared.noCountNumber).first().click();
    await expect(panel.number).toBeVisible();
    await expect(panel.repairEquipment).toBeVisible(); // el detalle ya cargó la tarjeta «Equipo»
    await expect(panel.apartmentCount).toHaveCount(0);
  });

  test("borrador del chat con 24 apartamentos: «Completar» lo muestra prellenado con «Del chat», se completa y la orden del panel muestra 24 (CAP-05, CAP-07)", async ({
    chatbotDrafts, completeDraft: draft, signInAs, ordersPanelPage: panel,
  }) => {
    const created = await chatbotDrafts.repair(shared.secret, `e2e-capacidad-${suffix}`, { apartmentCount: 24 });
    await draft.openSummary(created.path);

    // Con Casa o Apartamento no hay campo; con Edificio aparece con el valor del chat.
    for (const property of ["House", "Apartment"] as const) {
      await draft.property(property).check();
      await expect(draft.apartmentsField).toHaveCount(0);
    }
    await draft.property("Building").check();
    await expect(draft.apartmentsField).toBeVisible();
    await expect(draft.apartments).toHaveValue("24");
    await expect(draft.apartmentsChatTag).toHaveText("Del chat");

    await fillChatRepair(draft);
    await draft.terms.check();
    await draft.sendVisit.click();
    await expect(draft.done).toBeVisible();
    await expect(draft.orderNumber).toHaveText(/^Orden \d{4}$/);
    shared.chatNumber = ((await draft.orderNumber.textContent()) ?? "").replace("Orden ", "").trim();

    await signInAs("administrator");
    await panel.open();
    await panel.rowByNumber(shared.chatNumber).first().click();
    await expect(panel.channelBadge).toHaveText("Chatbot");
    await expect(panel.apartmentCount).toContainText("Apartamentos del edificio");
    await expect(panel.apartmentCount).toContainText("24");
  });
});
