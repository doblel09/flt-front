import type { Browser } from "@playwright/test";
import { expect, test } from "../fixtures";
import { AvailabilityPage } from "../pages/AvailabilityPage";
import { CatalogPanelPage } from "../pages/CatalogPanelPage";
import { ChatbotKeySection } from "../pages/ChatbotKeySection";
import type { CompleteDraftPage } from "../pages/CompleteDraftPage";
import { LoginPage } from "../pages/LoginPage";
import { PanelPage } from "../pages/PanelPage";
import { SecondStepPage } from "../pages/SecondStepPage";
import { SettingsPage } from "../pages/SettingsPage";
import { solidPng } from "../support/images";
import { TotpCodes, credentialsOf } from "../support/users";

// Borradores de orden del chatbot (028.5: BOR-01 a BOR-06, BOR-09, BOR-11, BOR-12). El modelo y n8n no se usan: el borrador lo crea
// el spec con la API del chatbot (la clave se crea desde Ajustes, como en cierre-clave-chatbot) y un identificador de conversación opaco.
//
// Orden alfabético de los cierre-*: corre después de cierre-ajustes (punto de partida y tarifas) y antes de cierre-catalogo-*,
// cierre-clave-chatbot (máximo de 2 claves activas) y cierre-disponibilidad (espera los 14 días cerrados). Por eso:
//  - la clave se anula y la disponibilidad que publica (día 12 de intercomunicación) se cierra;
//  - todas las órdenes que crea (cita o recogida) se rechazan o se cancelan, para que no queden citas ni horas ocupadas;
//  - sus productos quedan inactivos y las horas del punto de recogida cerradas.
// Todo eso lo hace `cleanUp` en un `afterAll`, así que corre aunque una prueba falle (en modo serial las siguientes se saltan).
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const EQUIPMENT = `Videoportero de borrador ${suffix}`;
const ELECTRONIC = `Laptop de borrador ${suffix}`;
const POINT = `Punto de borrador ${suffix}`;
const POINT_ADDRESS = "Calle Ficticia 12, Santo Domingo Este";
const WHATSAPP = "+1 809 555 0100"; // ficticio
const WHATSAPP_MESSAGE = "Hola, mi enlace para completar la orden ya no funciona. ¿Me ayudan?";
const PRICE = 6500;
const ELECTRONIC_PRICE = 18000;
const MINUTES = 60;

const pesosText = (amount: number) => `RD$${amount.toLocaleString("en-US")}`;
const conversation = (name: string) => `e2e-${suffix}-${name}`;

const customer = (letter: string) => ({ name: `Cliente ${letter} de Borrador`, phone: "809 555 0123", email: `borrador.${suffix}.${letter}@example.com` });

// Lo que se comparte entre las pruebas (corren en orden).
const shared = {
  secret: "", equipmentId: "", electronicId: "", pointId: "", intercomDate: "", pickupDate: "",
  webNumber: "", repairNumber: "", installationNumber: "", electronicsNumber: "", doubleNumber: "",
  openDraftId: "", openDraftPath: "",
};

/** Reparación: de los datos a la hora elegida, con la dirección dentro de la cobertura. No envía. */
async function fillRepair(draft: CompleteDraftPage, who: ReturnType<typeof customer>, hour: "first" | "last") {
  await draft.fillContact(who);
  await draft.property("House").check();
  await draft.fillAddress("Calle de Prueba 7, Los Mameyes", "Santo Domingo Este");
  await draft.moveMap("ArrowLeft", 1);
  await draft.expectFitsViewport(); // paso 1 con todo lleno y el mapa
  await draft.continueToVisitStep();
  const hours = await draft.visitHourTimes();
  await draft.expectFitsViewport(); // paso 2: calendario y horas de la reparación
  await draft.chooseVisitHour(hour === "first" ? hours[0] : hours[hours.length - 1]);
}

const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";
const REASON = "Limpieza de la prueba de borradores";

/**
 * Limpieza que corre siempre (también si una prueba falla a la mitad): deja la base como la encontró para los cierre-* que siguen.
 * Es de mejor esfuerzo: cada paso es independiente y un error en uno no impide los demás. Entra como administrador en un contexto aparte
 * (el código del segundo paso se toma del intervalo siguiente, como en cualquier otro inicio de sesión del E2E).
 *  - Anula los borradores abiertos y la clave del chatbot.
 *  - Rechaza (reparación e instalación) o cancela (recogida) las órdenes que creó; eso libera horas y devuelve la existencia.
 *  - Cierra el día de intercomunicación y las horas del punto de recogida, y desactiva sus productos.
 */
async function cleanUp(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await new LoginPage(page).open();
    await new LoginPage(page).signIn(credentialsOf("administrator"));
    await new SecondStepPage(page).enterCode(new TotpCodes().next("administrator"));
    await new PanelPage(page).expectOpen();

    const attempt = async (step: () => Promise<unknown>) => {
      try {
        await step();
      } catch {
        /* mejor esfuerzo: se sigue con lo demás */
      }
    };

    await attempt(() => page.request.post(`${API_URL}/v1/panel/drafts/revoke-open`));

    await attempt(async () => {
      const response = await page.request.get(`${API_URL}/v1/panel/orders`);
      const listed = (await response.json()) as { id: string; number: string; customer: string; type: string }[];
      const numbers = [shared.webNumber, shared.repairNumber, shared.installationNumber, shared.electronicsNumber, shared.doubleNumber].filter(Boolean);
      const mine = listed.filter((o) => numbers.includes(o.number) || /^Cliente [A-Z] de Borrador$/.test(o.customer) || o.customer === `Doble envío ${suffix}`);
      for (const order of mine)
        await attempt(() =>
          page.request.post(`${API_URL}/v1/panel/orders/${order.id}/${order.type === "Store" ? "cancel" : "appointment/reject"}`, { data: { reason: REASON } }),
        );
    });

    if (shared.pointId && shared.pickupDate)
      await attempt(() => page.request.put(`${API_URL}/v1/panel/pickup-points/${shared.pointId}/availability`, { data: { date: shared.pickupDate, blocks: [] } }));

    await attempt(async () => {
      const availability = new AvailabilityPage(page);
      await availability.open();
      await availability.chooseDay(12);
      await availability.closeChosenDays();
    });

    await attempt(async () => {
      await new SettingsPage(page).open();
      await new ChatbotKeySection(page).revokeAllActive();
    });

    for (const [area, name] of [["intercom", EQUIPMENT], ["electronics", ELECTRONIC]] as const)
      await attempt(async () => {
        const catalog = new CatalogPanelPage(page);
        await (area === "intercom" ? catalog.open() : catalog.openElectronics());
        const status = catalog.status(name);
        await status.waitFor({ timeout: 10_000 });
        if (((await status.textContent()) ?? "").trim() === "Activo") {
          await catalog.toggle(name).click();
          await expect(status).toHaveText("Inactivo");
        }
      });
  } finally {
    await context.close();
  }
}

test.describe("Borradores del chatbot (E2E: BOR-01 a BOR-06, BOR-09, BOR-11, BOR-12)", () => {
  // Corre pase lo que pase en las pruebas de arriba (si una falla, las demás se saltan, pero esto no).
  test.afterAll(async ({ browser }) => {
    test.setTimeout(180_000);
    await cleanUp(browser, test.info().project.use.baseURL);
  });

  test("preparación: el administrador crea la clave del chatbot, un equipo, horas de intercomunicación y un punto de recogida", async ({
    signInAs, settingsPage, chatbotKeys: keys, catalogPanel, productsApi, availabilityPage, storeSetup, businessApi,
  }) => {
    await signInAs("administrator");
    await businessApi.setWhatsApp(WHATSAPP); // «Pedir un enlace nuevo» necesita el WhatsApp del negocio

    // El máximo es 2 claves activas: se deja la lista limpia y se crea una sola, que se anula en la última prueba.
    await settingsPage.open();
    await keys.revokeAllActive();
    shared.secret = await keys.create(`e2e borradores ${suffix}`);
    await keys.finishSecretDialog();

    await catalogPanel.open();
    await catalogPanel.create({
      name: EQUIPMENT, model: `FB-${suffix}`, category: "VideoIntercom", price: String(PRICE), stock: "6", minutes: String(MINUTES),
      description: "Equipo ficticio para el borrador.", propertyTypes: ["House"], active: true,
      photo: { name: "equipo.png", mimeType: "image/png", buffer: solidPng(64, 64, [30, 90, 200]) },
    });
    await expect(catalogPanel.row(EQUIPMENT)).toContainText(pesosText(PRICE)); // espera a que termine de guardar
    shared.equipmentId = await productsApi.idOf("Intercom", EQUIPMENT);

    // Horas de intercomunicación en un día lejano (el 12.º); se cierran en la última prueba.
    await availabilityPage.open();
    await availabilityPage.chooseDay(12);
    shared.intercomDate = await availabilityPage.dateOfDay(12);
    await availabilityPage.setSingleBlock("08:00", "17:00");
    await availabilityPage.apply.click();
    await expect(availabilityPage.notice).toContainText("Horas guardadas");

    const point = await storeSetup.createPointWithHours(POINT, POINT_ADDRESS, 3, 3, "08:00", "12:00");
    shared.pointId = point.id;
    shared.pickupDate = point.date;
  });

  test("preparación: el vendedor publica un electrónico con existencia", async ({ signInAs, catalogPanel, productsApi }) => {
    await signInAs("salesperson");
    await catalogPanel.openElectronics();
    await catalogPanel.createElectronic({
      name: ELECTRONIC, model: `LB-${suffix}`, category: "Laptop", price: String(ELECTRONIC_PRICE), stock: "5", usage: "New",
      description: "Laptop ficticia de prueba.", active: true,
      photo: { name: "laptop.png", mimeType: "image/png", buffer: solidPng(64, 48, [30, 60, 200]) },
    });
    await expect(catalogPanel.row(ELECTRONIC)).toContainText(pesosText(ELECTRONIC_PRICE));
    shared.electronicId = await productsApi.idOf("Electronics", ELECTRONIC);
  });

  test("reparación: el cliente abre el enlace del chat, completa sus datos, elige la hora y la orden nace (BOR-04, BOR-05, BOR-06)", async ({
    ordersApi, chatbotDrafts, completeDraft: draft,
  }) => {
    // Una orden de la web, para ver después «Web» junto a la del chatbot.
    const [webDate] = await ordersApi.daysWithHours();
    const webHours = await ordersApi.freeHours(webDate);
    shared.webNumber = (await ordersApi.create(webDate, webHours[0], `web.${suffix}@example.com`)).number;

    const created = await chatbotDrafts.repair(shared.secret, conversation("reparacion"));
    await draft.openSummary(created.path);

    // El resumen es lo del chat: sin datos personales ni precio de la visita.
    await expect(draft.badge).toHaveText("Preparado en el chat");
    await expect(draft.service).toContainText("Evaluación de intercomunicador");
    await expect(draft.equipment).toContainText("Marca Ficticia · KS-100");
    await expect(draft.symptoms).toContainText("No suena al tocar el timbre");
    await expect(draft.expiry).toHaveText("Este enlace es privado y vence en 24 horas.");
    await expect(draft.step).toHaveText("Paso 1 de 2");
    await draft.expectFitsViewport();

    // Sin datos no avanza.
    await draft.continueLocation.click();
    await expect(draft.propertyError).toHaveText("Elige dónde está instalado.");
    await expect(draft.step).toHaveText("Paso 1 de 2");

    const who = customer("R");
    await fillRepair(draft, who, "first");
    await draft.expectFitsViewport();

    // Sin aceptar los términos no se envía; con ellos, la orden nace.
    await draft.sendVisit.click();
    await expect(draft.termsError).toBeVisible();
    await draft.terms.check();
    await draft.sendVisit.click();

    await expect(draft.done).toBeVisible();
    await expect(draft.orderNumber).toHaveText(/^Orden \d{4}$/);
    shared.repairNumber = ((await draft.orderNumber.textContent()) ?? "").replace("Orden ", "");
    await expect(draft.linkUsed).toContainText("El enlace del chat ya no se puede usar.");
    await draft.expectFitsViewport();

    // Un enlace usado da el mismo aviso que uno que no existe, sin contenido (BOR-06).
    await draft.open(created.path);
    await draft.expectInvalid();
    await draft.expectFitsViewport();
  });

  test("instalación: el enlace abre en el día que se eligió en el chat y el total es solo de los equipos (BOR-04, BOR-11)", async ({
    chatbotDrafts, completeDraft: draft,
  }) => {
    const created = await chatbotDrafts.installation(shared.secret, conversation("instalacion"), [{ productId: shared.equipmentId, quantity: 2 }], shared.intercomDate);
    await draft.openSummary(created.path);

    await expect(draft.lines).toContainText(EQUIPMENT);
    await expect(draft.lines).toContainText(`2 × ${pesosText(PRICE)}`);
    await expect(draft.summaryTotal).toContainText(pesosText(PRICE * 2));
    await expect(draft.chatDay).toContainText("Día elegido en el chat");
    await expect(draft.property("House")).toHaveCount(0); // la instalación no pregunta el inmueble
    await draft.expectFitsViewport(); // paso 1: resumen con el nombre largo del equipo y el pago inicial

    // Correo muy largo y sin espacios: tampoco debe desbordar la pantalla de éxito.
    await draft.fillContact({ ...customer("I"), email: `cliente.con.un.correo.muy.largo.para.probar.el.desborde.${suffix}@example.com` });
    await draft.fillAddress("Calle de Prueba 8, Los Mameyes, Santo Domingo Este, residencial Ficticio, torre 3, apartamento 12-B", "Santo Domingo Este");
    await draft.moveMap("ArrowLeft", 1);
    await draft.expectFitsViewport();
    await draft.continueToVisitStep();

    // El calendario abre en el día del chat y lo marca; la hora la elige el cliente.
    await expect(draft.visitChatDayLegend).toBeVisible();
    const hours = await draft.visitHourTimes();
    await draft.expectFitsViewport(); // paso 2: calendario con el día del chat y las horas de la instalación
    await draft.chooseVisitHour(hours[hours.length - 1]);
    await draft.terms.check();
    await draft.sendVisit.click();

    await expect(draft.done).toBeVisible();
    await expect(draft.orderLinkUrl).toContainText("/mi-orden/");
    await draft.expectFitsViewport(); // éxito con el enlace de la orden y el correo largos
    shared.installationNumber = ((await draft.orderNumber.textContent()) ?? "").replace("Orden ", "");
    await expect(draft.doneTotal).toContainText(pesosText(PRICE * 2)); // el total sale del servidor, sin tarifa de distancia
    await expect(draft.doneTotal).toContainText("pago inicial");
  });

  test("electrónicos: el cliente confirma el punto, elige la hora de recogida y envía (BOR-04, BOR-11)", async ({ chatbotDrafts, completeDraft: draft }) => {
    const created = await chatbotDrafts.electronics(shared.secret, conversation("electronicos"), shared.pointId, [{ productId: shared.electronicId, quantity: 1 }], shared.pickupDate);
    await draft.openSummary(created.path);

    await expect(draft.lines).toContainText(ELECTRONIC);
    await expect(draft.summaryTotal).toContainText(pesosText(ELECTRONIC_PRICE));
    await expect(draft.pickupPoint).toContainText(POINT);
    await expect(draft.pickupPoint).toContainText(POINT_ADDRESS);
    await draft.expectFitsViewport(); // paso 1 de electrónicos: resumen y punto de recogida

    await draft.fillContact(customer("E"));
    await draft.continueToPickupStep();
    await expect(draft.pickupChatDayLegend).toBeVisible();
    await draft.expectFitsViewport(); // paso 2 sin hora elegida

    // Sin hora no se envía; el día del chat sale marcado y la hora la elige el cliente.
    await draft.terms.check();
    await draft.sendPickup.click();
    await expect(draft.pickupHoursError).toBeVisible();
    await expect(draft.pickupChatDayLegend).toBeVisible();
    await draft.choosePickupHour("09:00");
    await expect(draft.pickupTotal).toContainText(pesosText(ELECTRONIC_PRICE));
    await draft.expectFitsViewport(); // paso 2 con hora, total y términos
    await draft.sendPickup.click();

    await expect(draft.done).toBeVisible();
    await draft.expectFitsViewport(); // éxito de la recogida
    shared.electronicsNumber = ((await draft.orderNumber.textContent()) ?? "").replace("Orden ", "");
    await expect(draft.doneTotal).toContainText(pesosText(ELECTRONIC_PRICE));
    await expect(draft.linkUsed).toBeVisible();
  });

  test("enlace inexistente o alterado: el mismo aviso sin contenido y «Pedir un enlace nuevo» abre WhatsApp (BOR-06)", async ({
    chatbotDrafts, completeDraft: draft,
  }) => {
    const created = await chatbotDrafts.repair(shared.secret, conversation("para-anular"));
    shared.openDraftId = created.id;
    shared.openDraftPath = created.path;

    // Alterado: el último carácter cambia. Inexistente: un código cualquiera.
    const last = created.code.slice(-1);
    const tampered = `${created.code.slice(0, -1)}${last === "A" ? "B" : "A"}`;
    for (const code of [tampered, "no-existe-este-enlace", "a".repeat(43)]) {
      await draft.open(`/completar/${code}`);
      await draft.expectInvalid();
      await expect(draft.invalid).toContainText("Este enlace ya no funciona");
      await expect(draft.newLink).toContainText("Pedir un enlace nuevo");
      const target = await draft.newLinkTarget();
      expect(target.url).toBe("https://wa.me/18095550100");
      expect(target.text).toBe(WHATSAPP_MESSAGE);
      await expect(draft.home).toBeVisible();
      await draft.expectFitsViewport();
    }

    // El enlace verdadero sigue sirviendo (no se gastó ni se anuló nada).
    await draft.openSummary(created.path);
    await expect(draft.invalid).toHaveCount(0);
  });

  test("el administrador anula un borrador en Ajustes y su enlace deja de funcionar (BOR-12)", async ({
    signInAs, settingsPage, draftsSection: drafts, completeDraft: draft,
  }) => {
    await signInAs("administrator");
    await settingsPage.open();
    await drafts.expectLoaded();
    expect(await settingsPage.overflowsHorizontally()).toBe(false);

    // El borrador abierto está en la lista, con su resumen y su conversación abreviada, sin datos personales.
    await expect(drafts.row(shared.openDraftId)).toContainText("Abierto");
    await expect(drafts.row(shared.openDraftId)).toContainText("Reparación");
    await expect(drafts.row(shared.openDraftId)).not.toContainText(/@|809/);
    await expect(drafts.revokeButton(shared.openDraftId)).toBeVisible();

    // Cancelar no cambia nada; confirmar lo deja Anulado y sin botón.
    await drafts.revokeButton(shared.openDraftId).click();
    await expect(drafts.dialog).toContainText("¿Anular este borrador?");
    await expect(drafts.dialog).toContainText("El enlace dejará de funcionar de inmediato. El cliente verá que ya no es válido.");
    await drafts.cancelRevoke.click();
    await expect(drafts.dialog).toHaveCount(0);
    await expect(drafts.row(shared.openDraftId)).toContainText("Abierto");
    await drafts.revoke(shared.openDraftId);
    expect(await settingsPage.overflowsHorizontally()).toBe(false);

    // Al recargar sigue anulado, y el enlace da el mismo aviso que uno vencido.
    await settingsPage.open();
    await drafts.expectLoaded();
    await expect(drafts.row(shared.openDraftId)).toContainText("Anulado");
    await expect(drafts.revokeButton(shared.openDraftId)).toHaveCount(0);
    await draft.open(shared.openDraftPath);
    await draft.expectInvalid();
  });

  test("el técnico no ve la sección de borradores ni puede pedirlos a la API (BOR-12)", async ({
    signInAs, settingsPage, draftsSection: drafts, chatbotKeys: keys, storeSetup,
  }) => {
    await signInAs("technician");
    await settingsPage.open();
    await settingsPage.expectLoaded();

    await expect(drafts.section).toHaveCount(0);
    await expect(keys.section).toHaveCount(0);
    expect(await storeSetup.panelStatus("/v1/panel/drafts")).toBe(403);
  });

  test("doble envío: dos clics seguidos en «Enviar» crean una sola orden (BOR-05)", async ({ chatbotDrafts, completeDraft: draft }) => {
    const created = await chatbotDrafts.repair(shared.secret, conversation("doble"));
    await draft.openSummary(created.path);
    const who = { ...customer("D"), name: `Doble envío ${suffix}` };
    await fillRepair(draft, who, "first");
    await draft.terms.check();

    await draft.sendVisit.dblclick();
    await expect(draft.done).toBeVisible();
    shared.doubleNumber = ((await draft.orderNumber.textContent()) ?? "").replace("Orden ", "");
    expect(shared.doubleNumber).toMatch(/^\d{4}$/);
  });

  test("el administrador ve el canal de cada orden en el panel: «Chatbot» y «Web» (BOR-09)", async ({ signInAs, ordersPanelPage: panel }) => {
    await signInAs("administrator");
    await panel.open();
    expect(await panel.overflowsHorizontally()).toBe(false);

    // Lista: cada orden con su canal en texto.
    for (const number of [shared.repairNumber, shared.installationNumber, shared.electronicsNumber, shared.doubleNumber])
      await expect(panel.channelOfRow(number).first()).toHaveText("Chatbot");
    await expect(panel.channelOfRow(shared.webNumber).first()).toHaveText("Web");

    // El doble envío dejó una sola orden de ese cliente.
    await expect(panel.rowsOfCustomer(`Doble envío ${suffix}`)).toHaveCount(1);

    // Detalle: la del chatbot muestra «Origen de la orden»; la de la web, solo la insignia.
    await panel.rowByNumber(shared.repairNumber).first().click();
    await expect(panel.channelBadge).toHaveText("Chatbot");
    await expect(panel.originCard).toContainText("Origen de la orden");
    await expect(panel.channelText).toHaveText("Chatbot");
    await expect(panel.originCard).toContainText("La preparó el chat y la completó el cliente en su enlace. Los datos los escribió él.");
    expect(await panel.overflowsHorizontally()).toBe(false);

    await panel.open();
    await panel.rowByNumber(shared.webNumber).first().click();
    await expect(panel.channelBadge).toHaveText("Web");
    await expect(panel.originCard).toHaveCount(0);

  });
});
