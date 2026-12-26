import { expect, test } from "../fixtures";
import type { CompleteDraftPage } from "../pages/CompleteDraftPage";
import { attempt, closeIntercomDay, closeOrders, revokeActiveApiKeys, withAdminApi } from "../support/cleanup";

// Aviso de orden completada (028.6: AVI-01, AVI-03, AVI-04, AVI-06, AVI-08). n8n y WhatsApp no se usan: el compose del E2E apunta
// `Notices__WebhookUrl` a un receptor simulado (`notice-receiver`, e2e/notice-receiver) que verifica la firma con un secreto de prueba
// y guarda lo recibido; la tarea de fondo de la API corre cada segundo. El borrador lo crea el spec con la API del chatbot.
//
// Orden alfabético de los cierre-*: este archivo corre justo antes de cierre-borradores y después de cierre-ajustes (punto de partida y
// tarifas, sin horas de intercomunicación). Por eso publica sus propias horas (día 12, igual que cierre-borradores, que lo tolera abierto o
// cerrado) y, en `afterAll` (corre aunque una prueba falle): cierra ese día, anula la clave del chatbot (máximo de 2 activas) y rechaza las
// dos órdenes que crea, para no dejar horas ocupadas.
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const WHO = { name: `Cliente Aviso ${suffix}`, phone: "809 555 0188", email: `aviso.${suffix}@example.com` };
const STREET = "Calle de Aviso 7, Los Mameyes";
const CITY = "Santo Domingo Este";

const shared = { secret: "", draftId: "", chatNumber: "", chatOrderId: "", webNumber: "" };

/** Reparación: de los datos a la hora elegida, con la dirección dentro de la cobertura. No envía. */
async function fillRepair(draft: CompleteDraftPage) {
  await draft.fillContact(WHO);
  await draft.property("House").check();
  await draft.fillAddress(STREET, CITY);
  await draft.moveMap("ArrowLeft", 1);
  await draft.continueToVisitStep();
  const hours = await draft.visitHourTimes();
  await draft.chooseVisitHour(hours[hours.length - 1]);
}

const REASON = "Limpieza de la prueba del aviso";
const INTERCOM_DAY = 12; // el mismo día lejano que usa cierre-borradores, que lo tolera abierto o cerrado

/**
 * Limpieza de mejor esfuerzo, por la API con la sesión del administrador (sin pantallas): rechaza las dos órdenes que creó el spec,
 * cierra el día de intercomunicación que publicó y anula la clave del chatbot. Cada paso es independiente y tiene su tope de tiempo.
 */
async function cleanUp() {
  await withAdminApi(async (api) => {
    const numbers = [shared.chatNumber, shared.webNumber].filter(Boolean);
    await attempt("rechazar las órdenes", () => closeOrders(api, (o) => numbers.includes(o.number) || o.customer === WHO.name, REASON));
    await attempt("cerrar el día de intercomunicación", () => closeIntercomDay(api, INTERCOM_DAY));
    await attempt("anular la clave del chatbot", () => revokeActiveApiKeys(api));
  });
}

test.describe("Aviso de orden completada (E2E: AVI-01, AVI-03, AVI-04, AVI-06, AVI-08)", () => {
  test.afterAll(async () => {
    test.setTimeout(60_000);
    await cleanUp();
  });

  test("preparación: el administrador crea la clave del chatbot y hay una orden de la web para comparar", async ({
    signInAs, settingsPage, chatbotKeys: keys, availabilityPage, ordersApi,
  }) => {
    await signInAs("administrator");

    // Horas de intercomunicación propias (cierre-ajustes no las publica): el mismo día lejano y la misma preparación de cierre-borradores.
    // Se cierran en la limpieza, para que cierre-disponibilidad encuentre los 14 días cerrados.
    await availabilityPage.publishDay(INTERCOM_DAY, "08:00", "17:00");

    await settingsPage.open();
    await keys.revokeAllActive();
    shared.secret = await keys.create(`e2e aviso ${suffix}`);
    await keys.finishSecretDialog();

    const [date] = await ordersApi.daysWithHours();
    const hours = await ordersApi.freeHours(date);
    shared.webNumber = (await ordersApi.create(date, hours[0], `web.aviso.${suffix}@example.com`)).number;
  });

  test("el cliente completa el borrador del chat y la orden nace con el canal Chatbot (AVI-01)", async ({ chatbotDrafts, completeDraft: draft }) => {
    const created = await chatbotDrafts.repair(shared.secret, `e2e-aviso-${suffix}`);
    shared.draftId = created.id;
    await draft.openSummary(created.path);
    await fillRepair(draft);
    await draft.terms.check();
    await draft.sendVisit.click();

    await expect(draft.done).toBeVisible();
    await expect(draft.orderNumber).toHaveText(/^Orden \d{4}$/);
    shared.chatNumber = ((await draft.orderNumber.textContent()) ?? "").replace("Orden ", "");
  });

  test("el receptor simulado recibe un solo aviso con firma válida, solo los campos permitidos y nada del cliente (AVI-03, AVI-04, AVI-06)", async ({
    noticeReceiver,
  }) => {
    // La tarea de fondo lo manda en el siguiente segundo: se consulta hasta que llegue.
    await expect.poll(async () => (await noticeReceiver.ofDraft(shared.draftId)).length, { timeout: 60_000, intervals: [500, 1_000] }).toBeGreaterThan(0);

    const notices = await noticeReceiver.ofDraft(shared.draftId);
    expect(notices).toHaveLength(1); // el éxito del primer intento no se reintenta ni se duplica
    const [notice] = notices;

    expect(notice.valid).toBe(true); // sha256=HMAC-SHA256(secreto de prueba, "{hora}.{cuerpo}")
    expect(notice.timestamp).toMatch(/^\d{10}$/);
    expect(notice.noticeId).toBe(notice.json.noticeId);

    // Lista blanca: exactamente estos campos.
    expect(Object.keys(notice.json).sort()).toEqual(
      ["appointment", "channel", "createdAt", "draftId", "event", "noticeId", "orderNumber", "total", "trackingCode", "type"].sort(),
    );
    expect(notice.json).toMatchObject({ event: "order.completed", draftId: shared.draftId, orderNumber: shared.chatNumber, type: "Repair", channel: "Chatbot" });
    expect(notice.json.trackingCode).toMatch(/^[A-Za-z0-9_-]{8,}$/);
    expect(notice.json.appointment).toMatchObject({ date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), time: expect.stringMatching(/^\d{2}:\d{2}$/) });

    // Nunca nombre, teléfono, correo ni dirección del cliente.
    for (const personal of [WHO.name, WHO.phone, "8095550188", WHO.email, "Calle de Aviso", "Los Mameyes"])
      expect(notice.body).not.toContain(personal);
  });

  test("el administrador ve la tarjeta «Aviso por WhatsApp» de la orden del chat, en Enviado y sin datos personales (AVI-08)", async ({
    signInAs, ordersPanelPage: panel, noticeCard: notice,
  }) => {
    await signInAs("administrator");
    await panel.open();
    shared.chatOrderId = await panel.idOfRow(shared.chatNumber);
    await panel.rowByNumber(shared.chatNumber).first().click();

    await expect(panel.channelBadge).toHaveText("Chatbot");
    await expect(panel.originCard).toBeVisible();
    await notice.expectLoaded();
    await expect(notice.card).toContainText("Aviso por WhatsApp");
    // El envío ya llegó al receptor; la API lo marca Enviado al recibir el 200 (recarga hasta verlo, sin esperas fijas).
    await notice.reloadUntilStatus("Enviado");
    await expect(notice.card).toContainText(/Enviado el \d{1,2} \w{3} \d{4}, \d{1,2}:\d{2} [ap]\. m\. \(hora de Santo Domingo\)\./);
    await expect(notice.attempts).toHaveText("1 intento");
    await expect(notice.lastAttempt).not.toHaveText(/Sin intentos|Aún sin intentos/);
    await expect(notice.card).toContainText("El aviso no incluye datos personales.");
    await expect(notice.card.getByRole("button")).toHaveCount(0); // sin reenvío
    await expect(notice.card).not.toContainText(WHO.name);
    await expect(notice.card).not.toContainText(/https?:|notice-receiver|secret/i); // ni la dirección ni el secreto
    expect(await panel.overflowsHorizontally()).toBe(false);
  });

  test("una orden de la web no tiene tarjeta de aviso", async ({ signInAs, ordersPanelPage: panel, noticeCard: notice }) => {
    await signInAs("administrator");
    await panel.open();
    await panel.rowByNumber(shared.webNumber).first().click();

    await expect(panel.channelBadge).toHaveText("Web");
    await expect(panel.originCard).toHaveCount(0);
    await expect(notice.loading).toHaveCount(0);
    await expect(notice.card).toHaveCount(0);
  });

  test("el técnico no ve la tarjeta y la API le niega el aviso (AVI-08)", async ({ signInAs, ordersPanelPage: panel, noticeCard: notice, storeSetup }) => {
    await signInAs("technician");
    await panel.open();
    await panel.rowByNumber(shared.chatNumber).first().click();

    await expect(panel.originCard).toBeVisible(); // la orden del chat sí la ve, el aviso no
    await expect(notice.card).toHaveCount(0);
    expect(await storeSetup.panelStatus(`/v1/panel/orders/${shared.chatOrderId}/notice`)).toBe(403);
  });

  test("el vendedor tampoco: la API le niega el aviso (AVI-08)", async ({ signInAs, storeSetup }) => {
    await signInAs("salesperson");

    expect(await storeSetup.panelStatus(`/v1/panel/orders/${shared.chatOrderId}/notice`)).toBe(403);
  });
});
