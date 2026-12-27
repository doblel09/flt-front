import { expect, test } from "../fixtures";
import { TINY_PNG, FilesApiPage } from "../pages/FilesApiPage";
import { attempt, expectOk } from "../support/cleanup";
import { solidPng } from "../support/images";

// Cabeceras de seguridad de la web y topes por visitante (028.9: END-05, END-06, END-07).
//
// Corre con las cabeceras activas y falla si falta una en la respuesta de una página o si la consola del navegador muestra una
// violación de la política de contenido. Recorre el mapa (público y de Ajustes), la subida y la vista de una foto, un formulario
// público, el panel y /completar. Usa un solo inicio de sesión de administrador (el E2E está cerca del tope de la ventana de códigos).
//
// Corre después de cierre-ajustes (necesita el punto de partida). Publica horas en un día lejano (índice 6) y lo cierra al terminar;
// la orden de prueba se rechaza, los apartados se sueltan, la clave del chatbot y el borrador se anulan: todo en un `finally`.
// Los topes de subidas de fotos están en cierre-topes-fotos, que corre al final porque deja fotos sin usar.
const API_URL = process.env.E2E_API_URL ?? "http://localhost:5080";
const suffix = Date.now().toString(36);
const DAY = 6;
const REASON = "Limpieza de la prueba de cabeceras";
const HOLDS_MESSAGE = "Ya tienes 2 horas apartadas. Termina tu solicitud con una de ellas o espera a que se libere una.";

test.describe("Cabeceras de seguridad y topes por visitante (END-05, END-06, END-07)", () => {
  test("las páginas públicas llevan las cuatro cabeceras y la consola no muestra violaciones, con el mapa y la subida de una foto (END-05, END-06)", async ({
    securityHeaders: security,
    repairEquipmentPage: equipment,
    visitLocationPage: location,
  }) => {
    await security.watch();

    for (const path of ["/", "/nosotros", "/contacto", "/terminos", "/estado", "/acceso", "/reparar"]) await security.open(path);
    await security.open("/ruta-que-no-existe", 404);

    // Un formulario público con la subida de una foto (conexión con la API) y su vista previa.
    await equipment.open();
    await equipment.addPhotos([{ name: "cabeceras.png", mimeType: "image/png", buffer: solidPng(8, 8, [30, 80, 200]) }]);
    await expect(equipment.photo("cabeceras.png")).toHaveAttribute("data-status", "ready");

    // El mapa del formulario (teselas de OpenStreetMap, iconos de Leaflet).
    await security.open("/reparar/ubicacion");
    await expect(location.map).toBeVisible();
    await security.expectTilesSettled();

    security.expectNoViolations();
  });

  test("el panel, el mapa de Ajustes, la foto de una orden, /completar y los topes de apartados, con un solo inicio de sesión (END-05, END-06, END-07)", async ({
    page,
    signInAs,
    securityHeaders: security,
    settingsPage,
    ordersApi,
    ordersPanelPage: panel,
    chatbotDrafts,
    completeDraft,
    appointmentPage: appointment,
    visitorLimits: limits,
  }) => {
    test.setTimeout(180_000);
    await security.watch();
    await signInAs("administrator");

    const cleanup: (() => Promise<unknown>)[] = [];
    try {
      // El panel y el mapa donde se marca el punto de partida.
      await security.open("/panel/ajustes");
      await settingsPage.expectLoaded();
      await expect(settingsPage.map).toBeVisible();
      await security.expectTilesSettled();

      // Horas para los apartados y la orden de la foto.
      const date = await limits.publishDay(DAY);
      cleanup.push(() => limits.closeDay(DAY));

      // END-07: dos apartados; cambiar de hora (reemplazar) no suma; el tercero distinto da 429 por la pantalla.
      const first = await limits.hold(date, (await limits.freeHours(date))[0]);
      expect(first.status()).toBe(200);
      const firstId = ((await first.json()) as { id: string }).id;
      cleanup.push(() => limits.release(firstId));
      const second = await limits.hold(date, (await limits.freeHours(date))[0]);
      expect(second.status()).toBe(200);
      const secondId = ((await second.json()) as { id: string }).id;
      cleanup.push(() => limits.release(secondId));

      const changed = await limits.hold(date, (await limits.freeHours(date))[0], firstId);
      expect(changed.status(), "cambiar de hora no debe sumar").toBe(200);
      const changedId = ((await changed.json()) as { id: string }).id;
      cleanup.push(() => limits.release(changedId));

      await appointment.open();
      await limits.day(date).click();
      const hours = await appointment.hourTimes();
      await appointment.hour(hours[hours.length - 1]).click();
      await expect(appointment.error).toContainText(HOLDS_MESSAGE);
      await expect(appointment.continueButton).toBeDisabled();

      // Otro visitante (sin las cookies de este) sí puede apartar y crear su orden, con una foto subida con la política activa.
      const uploaded = await new FilesApiPage(page.request).upload(TINY_PNG, "orden.png", "image/png");
      expect(uploaded.status()).toBe(201);
      const photoId = ((await uploaded.json()) as { id: string }).id;
      const freeHours = await ordersApi.freeHours(date);
      const order = await ordersApi.create(date, freeHours[Math.floor(freeHours.length / 2)], `cabeceras.${suffix}@example.com`, { photoIds: [photoId] });
      cleanup.push(async () => expectOk(await page.request.post(`${API_URL}/v1/panel/orders/${order.id}/appointment/reject`, { data: { reason: REASON } })));

      // La foto de la orden viene del almacenamiento (URL temporal) y se ve en el detalle del panel.
      await security.open("/panel/ordenes");
      await panel.open(); // espera la lista
      await panel.openOrder(order.id);
      await security.expectOrderPhotoLoaded();

      // /completar con un borrador real del chatbot.
      const key = await page.request.post(`${API_URL}/v1/panel/api-keys`, { data: { name: `Cabeceras ${suffix}` } });
      expect(key.ok()).toBe(true);
      const { id: keyId, secret } = (await key.json()) as { id: string; secret: string };
      cleanup.push(async () => expectOk(await page.request.delete(`${API_URL}/v1/panel/api-keys/${keyId}`)));
      const draft = await chatbotDrafts.repair(secret, `e2e-cabeceras-${suffix}`);
      cleanup.push(async () => expectOk(await page.request.delete(`${API_URL}/v1/panel/drafts/${draft.id}`)));
      await security.open(draft.path);
      await expect(completeDraft.name).toBeVisible();

      security.expectNoViolations();
    } finally {
      for (const step of cleanup.reverse()) await attempt("limpieza de cierre-cabeceras-seguridad", step);
    }
  });
});
