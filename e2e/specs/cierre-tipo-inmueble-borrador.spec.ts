import { expect, test } from "../fixtures";
import type { CompleteDraftPage } from "../pages/CompleteDraftPage";
import { attempt, closeIntercomDay, closeOrders, deactivateProduct, revokeActiveApiKeys, withAdminApi } from "../support/cleanup";

// Tipo de inmueble en el borrador (028.8): el chatbot manda propertyType y apartmentCount y `/completar` los muestra elegidos con «Del chat».
// Los borradores los crea el spec con la API del chatbot (clave creada desde Ajustes, como en cierre-capacidad-centrales). El modelo y n8n no se usan.
//
// Se llama cierre-* porque necesita el punto de partida, el número de WhatsApp y las tarifas de cierre-ajustes. Corre solo en cierre-movil
// (360 px); la comprobación de 1280 px cambia el tamaño de la ventana dentro de la misma prueba. Orden alfabético: corre después de
// cierre-reparacion-* y cierre-sitio-publico y antes de cierre-ubicacion, cierre-usuarios y cierre-visitas. Publica sus propias horas
// (día 12) y, en `afterAll` (corre aunque una prueba falle): rechaza las órdenes que crea, cierra ese día, anula la clave del chatbot
// y deja inactivo su producto, para no estorbar a los demás.
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const INTERCOM_DAY = 12;
const REASON = "Limpieza de la prueba de tipo de inmueble";
const PRODUCT = `Teléfono de prueba tipo ${suffix}`;
const BUILDING = { name: `Cliente Tipo Edificio ${suffix}`, phone: "809 555 0150", email: `tipo.edificio.${suffix}@example.com` };
const HOUSE = { name: `Cliente Tipo Casa ${suffix}`, phone: "809 555 0151", email: `tipo.casa.${suffix}@example.com` };
const STREET = "Calle del Tipo 7, Los Mameyes";
const CITY = "Santo Domingo Este";

const shared = { secret: "", productId: "", buildingNumber: "", houseNumber: "", noTypePath: "" };

/** Datos, dirección, punto del mapa y hora de la visita del paso 1 al paso 2. No envía. */
async function fillVisit(draft: CompleteDraftPage, contact: typeof BUILDING, hourFromEnd: number) {
  await draft.fillContact(contact);
  await draft.fillAddress(STREET, CITY);
  await draft.moveMap("ArrowLeft", 1);
  await draft.continueToVisitStep();
  const hours = await draft.visitHourTimes();
  await draft.chooseVisitHour(hours[hours.length - 1 - hourFromEnd]);
}

/** Envía la solicitud y devuelve el número de la orden. */
async function send(draft: CompleteDraftPage) {
  await draft.terms.check();
  await draft.sendVisit.click();
  await expect(draft.done).toBeVisible();
  await expect(draft.orderNumber).toHaveText(/^Orden \d{4}$/);
  return ((await draft.orderNumber.textContent()) ?? "").replace("Orden ", "").trim();
}

async function cleanUp() {
  await withAdminApi(async (api) => {
    const numbers = [shared.buildingNumber, shared.houseNumber].filter(Boolean);
    const customers = [BUILDING.name, HOUSE.name];
    await attempt("rechazar las órdenes", () => closeOrders(api, (o) => numbers.includes(o.number) || customers.includes(o.customer), REASON));
    await attempt("cerrar el día de intercomunicación", () => closeIntercomDay(api, INTERCOM_DAY));
    await attempt("anular la clave del chatbot", () => revokeActiveApiKeys(api));
    if (shared.productId) await attempt("desactivar el producto", () => deactivateProduct(api, shared.productId));
  });
}

test.describe("Tipo de inmueble en el borrador del chat (E2E 028.8)", () => {
  test.afterAll(async () => {
    test.setTimeout(90_000);
    await cleanUp();
  });

  test("preparación: el administrador publica horas y crea la clave del chatbot", async ({ signInAs, availabilityPage, settingsPage, chatbotKeys: keys }) => {
    await signInAs("administrator");
    await availabilityPage.publishDay(INTERCOM_DAY, "08:00", "17:00");

    await settingsPage.open();
    await keys.revokeAllActive();
    shared.secret = await keys.create(`e2e tipo inmueble ${suffix}`);
    await keys.finishSecretDialog();
  });

  test("reparación con Edificio y 24 apartamentos: ambos llegan elegidos con «Del chat»; Casa los quita, Edificio recupera la cantidad; se completa y el panel muestra 24", async ({
    chatbotDrafts, completeDraft: draft, signInAs, ordersPanelPage: panel,
  }) => {
    const created = await chatbotDrafts.repair(shared.secret, `e2e-tipo-edificio-${suffix}`, { propertyType: "Building", apartmentCount: 24 });
    await draft.openSummary(created.path);

    await expect(draft.typeField).toBeVisible();
    await expect(draft.property("Building")).toBeChecked();
    await expect(draft.typeChat).toHaveText("Del chat");
    await expect(draft.apartmentsField).toBeVisible();
    await expect(draft.apartments).toHaveValue("24");
    await expect(draft.apartmentsChatTag).toHaveText("Del chat");

    // Cambiar a Casa quita «Del chat» del selector y la cantidad.
    await draft.property("House").check();
    await expect(draft.property("House")).toBeChecked();
    await expect(draft.typeChat).toHaveCount(0);
    await expect(draft.apartmentsField).toHaveCount(0);

    // Volver a Edificio: la cantidad reaparece con lo que mandó el chat.
    await draft.property("Building").check();
    await expect(draft.typeChat).toHaveText("Del chat");
    await expect(draft.apartmentsField).toBeVisible();
    await expect(draft.apartments).toHaveValue("24");

    await fillVisit(draft, BUILDING, 0);
    shared.buildingNumber = await send(draft);

    await signInAs("administrator");
    await panel.open();
    await panel.rowByNumber(shared.buildingNumber).first().click();
    await expect(panel.channelBadge).toHaveText("Chatbot");
    await expect(panel.apartmentCount).toContainText("Apartamentos del edificio");
    await expect(panel.apartmentCount).toContainText("24");
  });

  test("reparación con Casa: llega elegida con «Del chat», sin cantidad, y se completa", async ({ chatbotDrafts, completeDraft: draft, signInAs, ordersPanelPage: panel }) => {
    const created = await chatbotDrafts.repair(shared.secret, `e2e-tipo-casa-${suffix}`, { propertyType: "House" });
    await draft.openSummary(created.path);

    await expect(draft.property("House")).toBeChecked();
    await expect(draft.typeChat).toHaveText("Del chat");
    await expect(draft.apartmentsField).toHaveCount(0);

    await fillVisit(draft, HOUSE, 1);
    shared.houseNumber = await send(draft);

    await signInAs("administrator");
    await panel.open();
    await panel.rowByNumber(shared.houseNumber).first().click();
    await expect(panel.number).toBeVisible();
    await expect(panel.apartmentCount).toHaveCount(0);
  });

  test("instalación con Apartamento: llega elegido con «Del chat»", async ({ signInAs, catalogPanel: panel, productsApi, chatbotDrafts, completeDraft: draft }) => {
    await signInAs("administrator");
    await panel.open();
    await panel.create({
      name: PRODUCT, model: `TT-${suffix}`, category: "AudioIntercom", price: "3500", stock: "5", minutes: "30",
      description: "Teléfono ficticio para la prueba.", propertyTypes: ["Apartment"], active: true,
    });
    await expect(panel.row(PRODUCT)).toContainText("RD$3,500");
    shared.productId = await productsApi.idOf("Intercom", PRODUCT);

    const created = await chatbotDrafts.installation(shared.secret, `e2e-tipo-apto-${suffix}`, [{ productId: shared.productId, quantity: 1 }], undefined, { propertyType: "Apartment" });
    await draft.openSummary(created.path);

    await expect(draft.property("Apartment")).toBeChecked();
    await expect(draft.typeChat).toHaveText("Del chat");
    await expect(draft.apartmentsField).toHaveCount(0);
  });

  test("reparación sin tipo: ninguna opción marcada y sin «Del chat», como hasta ahora", async ({ chatbotDrafts, completeDraft: draft }) => {
    const created = await chatbotDrafts.repair(shared.secret, `e2e-tipo-ninguno-${suffix}`);
    shared.noTypePath = created.path;
    await draft.openSummary(created.path);

    await expect(draft.typeField).toBeVisible();
    await draft.expectNoPropertySelected();
    await expect(draft.typeChat).toHaveCount(0);
    await expect(draft.apartmentsField).toHaveCount(0);
  });

  test("a 360 y 1280 px «Continuar» y «Enviar solicitud» ocupan toda la columna y «Continuar» no se solapa con el botón de WhatsApp", async ({ page, completeDraft: draft }) => {
    for (const viewport of [{ width: 360, height: 740 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize(viewport);
      await draft.openSummary(shared.noTypePath);

      await draft.fillContact(BUILDING);
      await draft.fillAddress(STREET, CITY);
      await draft.expectContinueFillsColumn();
      await draft.expectContinueClearOfWhatsApp();
      if (viewport.width === 360) await draft.expectFitsViewport();

      await draft.property("House").check();
      await draft.moveMap("ArrowLeft", 1);
      await draft.continueToVisitStep();
      await expect(draft.sendVisit).toBeVisible();
      await draft.expectSendFillsColumn();
    }
  });
});
