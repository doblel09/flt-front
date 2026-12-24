import { expect, test } from "../fixtures";
import { TINY_PNG } from "../pages/FilesApiPage";

// Necesita lo que dejó cierre-ajustes (punto de partida y tarifas). Publica sus propias horas.
test.describe.configure({ mode: "serial" });

const photo = (name: string) => ({ name, mimeType: "image/png", buffer: TINY_PNG });

test.describe("Solicitud de reparación (E2E-01, E2E-02, E2E-04, E2E-20)", () => {
  test("el administrador publica horas para que haya a dónde llegar", async ({ signInAs, availabilityPage }) => {
    await signInAs("administrator");
    await availabilityPage.open();
    await availabilityPage.chooseDay(3);
    await availabilityPage.setSingleBlock("08:00", "17:00");
    await availabilityPage.apply.click();
    await expect(availabilityPage.notice).toContainText("Horas guardadas");
  });

  test("elegir otra marca y otro problema muestra los dos campos y no deja continuar vacíos (E2E-02, REP-06, REP-07)", async ({ repairEquipmentPage: equipment, visitLocationPage: location }) => {
    await equipment.open();
    await expect(equipment.otherBrand).toHaveCount(0);
    await expect(equipment.description).toHaveCount(0);

    await equipment.chooseBrand("Otra");
    await equipment.symptom("Other").check();
    await equipment.property("Apartment").check();
    await expect(equipment.otherBrand).toBeVisible();
    await expect(equipment.description).toBeVisible();

    await equipment.continueButton.click();
    await expect(equipment.fieldError("otra-marca")).toBeVisible();
    await expect(equipment.fieldError("descripcion")).toBeVisible();

    await equipment.otherBrand.fill("Fermax");
    await equipment.description.fill("Se apaga cuando llueve");
    await equipment.continueButton.click();
    await expect(equipment.fieldError("otra-marca")).toHaveCount(0);
    await expect(location.step).toContainText("Paso 2 de 4");
  });

  test("una foto demasiado grande se avisa antes de subirla y el formulario conserva lo escrito (E2E-20, IMG-01)", async ({ repairEquipmentPage: equipment }) => {
    await equipment.open();
    await equipment.fill({ brand: "Kocom", model: "KS-100", symptoms: ["NoRing"], property: "House" });

    await equipment.addPhotos([photo("buena.png"), { name: "grande.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(10 * 1024 * 1024 + 1) }]);

    await expect(equipment.photoError("grande.jpg")).toContainText("10 MB");
    await expect(equipment.photo("buena.png")).toHaveAttribute("data-status", "ready");
    await expect(equipment.photoError("buena.png")).toHaveCount(0);
    await expect(equipment.model).toHaveValue("KS-100");
    await expect(equipment.symptom("NoRing")).toBeChecked();

    // La cuarta foto no entra.
    await equipment.addPhotos([photo("dos.png"), photo("tres.png"), photo("cuatro.png")]);
    await expect(equipment.photosLimit).toContainText("hasta 3");
    await expect(equipment.addPhoto).toHaveCount(0);
  });

  test("de la marca al número de orden, con 3 fotos, sin aceptar y luego aceptando los términos (E2E-01, E2E-04, REP-01, SEG-06, TAR-05)", async ({
    repairEquipmentPage: equipment,
    visitLocationPage: location,
    appointmentPage: appointment,
    repairConfirmPage: confirm,
    orderTrackingPage: tracking,
    mailbox,
  }) => {
    // Paso 1
    await equipment.open();
    await equipment.fill({ brand: "Kocom", model: "KS-100", symptoms: ["NoRing", "NoAudio"], property: "House" });
    await equipment.addPhotos([photo("uno.png"), photo("dos.png"), photo("tres.png")]);
    for (const name of ["uno.png", "dos.png", "tres.png"]) await expect(equipment.photo(name)).toHaveAttribute("data-status", "ready");
    await equipment.continueButton.click();

    // Paso 2
    await expect(location.step).toContainText("Paso 2 de 4");
    await expect(location.map).toBeVisible();
    await location.fillAddress("Calle de Prueba 1, Los Mameyes", "Santo Domingo Este");
    await location.references.fill("Portón negro");
    await location.moveMap("ArrowLeft", 1);
    await location.continueButton.click();

    // Paso 3: se elige la última hora del día (otras pruebas usan las primeras).
    await appointment.expectOpen();
    const hours = await appointment.hourTimes();
    await appointment.hour(hours[hours.length - 1]).click();
    const quoted = (await appointment.total.textContent()) ?? "";
    await appointment.continueButton.click();

    // Paso 4
    await confirm.expectOpen();
    expect(await confirm.overflowsHorizontally()).toBe(false);
    await expect(confirm.service).toContainText("Evaluación de intercomunicador");
    await expect(confirm.address).toContainText("Calle de Prueba 1, Los Mameyes, Santo Domingo Este");
    await expect(confirm.appointment).toContainText(/(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo) \d+, \d+:\d\d [ap]\. m\./);
    await expect(confirm.total).toContainText(quoted.replace("Total", "").trim());
    await expect(confirm.termsLink).toHaveAttribute("href", "/terminos");

    // E2E-04: sin aceptar los términos se avisa y no se crea la orden.
    const contact = { name: "Ana Pérez", phone: "809 555 0100", email: "ana.cliente@correo.com" };
    await confirm.fillContact(contact);
    await expect(confirm.terms).not.toBeChecked();
    await confirm.send.click();
    await expect(confirm.termsError).toBeVisible();
    await expect(confirm.done).toHaveCount(0);

    // Aceptando, se envía y llega el número de orden, con el mismo cobro que se vio (TAR-05).
    await confirm.terms.check();
    await confirm.send.click();
    await expect(confirm.orderNumber).toHaveText(/^Orden \d{4}$/);
    await expect(confirm.done).toContainText("Tu cita está pendiente");
    await expect(confirm.doneContact).toContainText(contact.email);
    await expect(confirm.copyLink).toHaveText("Copiar enlace");
    const shownLink = ((await confirm.orderLink.textContent()) ?? "").trim();

    // Los correos de la solicitud (REP-01): llegan al cliente.
    const text = await mailbox.waitForEmail(contact.email, "Recibimos tu solicitud");
    expect(text).toContain("Evaluación de intercomunicador");
    expect(text).toContain("Calle de Prueba 1, Los Mameyes, Santo Domingo Este");
    expect(text).toContain(quoted.replace("Total", "").trim().replace("RD$", "RD$"));

    // E2E de seguimiento (013): el enlace del correo abre la orden, sin notas internas ni datos privados; uno inventado no.
    const link = text.match(/https?:\/\/\S+\/mi-orden\/[A-Za-z0-9_-]+/)?.[0];
    expect(link).toBeDefined();
    expect(shownLink.split("/mi-orden/")[1]).toBe(link!.split("/mi-orden/")[1]); // el enlace de la pantalla es el del correo
    await tracking.open(link!);
    await tracking.expectLoaded();
    await expect(tracking.number).toHaveText(/^Orden \d{4}$/);
    await expect(tracking.title).toHaveText("Tu cita está pendiente");
    await expect(tracking.step("recibida")).toHaveAttribute("data-done", "true");
    await expect(tracking.step("cita")).toContainText("La estamos revisando");
    await expect(tracking.service).toContainText("Evaluación de intercomunicador Kocom");
    await expect(tracking.address).toContainText("Calle de Prueba 1, Los Mameyes, Santo Domingo Este");
    await expect(tracking.total).toContainText(quoted.replace("Total", "").trim());
    expect(await tracking.overflowsHorizontally()).toBe(false);
    await expect(tracking.text("809 555 0100")).toHaveCount(0);

    await tracking.open("/mi-orden/enlace-que-no-existe");
    await expect(tracking.notFound).toContainText("No encontramos esa orden");
  });

  test("REP-08: sin correo se envía igual, se ve el enlace de la orden, se copia 4 segundos y no llega correo al cliente", async ({
    repairEquipmentPage: equipment,
    visitLocationPage: location,
    appointmentPage: appointment,
    repairConfirmPage: confirm,
    orderTrackingPage: tracking,
    mailbox,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await equipment.open();
    await equipment.fill({ brand: "Kocom", model: "KS-200", symptoms: ["NoRing"], property: "House" });
    await equipment.continueButton.click();
    await expect(location.step).toContainText("Paso 2 de 4");
    await expect(location.map).toBeVisible();
    await location.fillAddress("Calle de Prueba 2, Los Mameyes", "Santo Domingo Este");
    await location.moveMap("ArrowLeft", 1);
    await location.continueButton.click();
    await appointment.expectOpen();
    const hours = await appointment.hourTimes();
    await appointment.hour(hours[hours.length - 2]).click();
    await appointment.continueButton.click();

    // Paso 4: celular con WhatsApp, correo opcional con su recomendación; un correo mal escrito se avisa y la ayuda sigue.
    await confirm.expectOpen();
    await expect(confirm.phone).toHaveAccessibleName("Celular con WhatsApp");
    await expect(confirm.email).toHaveAccessibleName("Correo (opcional)");
    await expect(confirm.emailHelp).toContainText("Si no lo pones, te escribimos por WhatsApp.");
    await confirm.fillContact({ name: "Luis Gómez", phone: "809-555-0177" });
    await confirm.email.fill("luis@correo");
    await confirm.terms.check();
    await confirm.send.click();
    await expect(confirm.emailError).toBeVisible();
    await expect(confirm.emailHelp).toBeVisible();
    await expect(confirm.done).toHaveCount(0);

    await confirm.email.fill("");
    await confirm.send.click();
    await expect(confirm.orderNumber).toHaveText(/^Orden \d{4}$/);
    const number = ((await confirm.orderNumber.textContent()) ?? "").replace("Orden ", "").trim();
    await expect(confirm.doneContact).toContainText("Te escribiremos por WhatsApp al número 809 555 0177");
    await expect(confirm.orderLink).toContainText("/mi-orden/");
    expect(await confirm.overflowsHorizontally()).toBe(false);

    // Copiar: dice «Enlace copiado» y a los 4 segundos vuelve a «Copiar enlace».
    const shownLink = ((await confirm.orderLink.textContent()) ?? "").trim();
    await confirm.copyLink.click();
    await expect(confirm.copyLink).toHaveText("Enlace copiado");
    await expect(confirm.copyStatus).toContainText("Copiado.");
    expect(await confirm.clipboardText()).toBe(shownLink);
    await expect(confirm.copyLink).toHaveText("Copiar enlace", { timeout: 6_000 });

    // No llega el correo de «recibimos tu solicitud» a nadie; sí el aviso al técnico.
    await mailbox.waitForSubject(`Nueva solicitud ${number}`);
    expect(await mailbox.countWithSubject("Recibimos tu solicitud", number)).toBe(0);

    // «Ver mi orden» abre el seguimiento con el mismo número.
    await confirm.viewOrder.click();
    await tracking.expectLoaded();
    await expect(tracking.number).toHaveText(`Orden ${number}`);
  });
});
