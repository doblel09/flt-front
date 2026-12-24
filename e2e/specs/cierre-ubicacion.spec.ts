import { expect, test } from "../fixtures";

// Necesita lo que dejó cierre-ajustes (punto de partida y tarifas), así que corre después, con las demás de cierre-*.
test.describe.configure({ mode: "serial" });

test.describe("Ubicación de la visita (E2E-03)", () => {
  test("el administrador escribe el WhatsApp del negocio", async ({ signInAs, settingsPage }) => {
    await signInAs("administrator");
    await settingsPage.open();
    await settingsPage.expectLoaded();

    await settingsPage.fillBusiness({ whatsApp: "+1 809 555 0100" });
    await settingsPage.saveButton.click();

    await expect(settingsPage.saved).toContainText("Cambios guardados");
  });

  test("mover el mapa no calcula; al continuar sí, una vez por punto; a más de 15 km ofrece WhatsApp y no hay cita (TAR-03, TAR-04, TAR-08, SEG-05)", async ({ visitLocationPage: location }) => {
    await location.open();
    expect(await location.overflowsHorizontally()).toBe(false);

    // Sin dirección, ciudad ni punto no se continúa.
    await location.continueButton.click();
    await expect(location.fieldError("direccion")).toBeVisible();
    await expect(location.fieldError("ciudad")).toBeVisible();
    await expect(location.fieldError("mapa")).toBeVisible();

    // TAR-08: mover el mapa no calcula ni muestra mensajes bajo el mapa.
    await location.fillAddress("Calle de Prueba 1", "Santo Domingo Este");
    await location.moveMap("ArrowLeft", 1);
    await location.moveMap("ArrowRight", 1);
    await location.moveMap("ArrowLeft", 1);
    expect(location.quoteRequests).toBe(0);
    await expect(location.status).toHaveCount(0);
    await expect(location.outOfZone).toHaveCount(0);

    // Al pulsar «Continuar» se calcula una vez y se sigue al calendario.
    await location.continueAndWait();
    await location.expectAppointmentStepOpen();
    expect(location.quoteRequests).toBe(1);

    // Volver y continuar con el mismo punto no repite el cálculo.
    await location.goBack();
    await location.continueAndWait();
    await location.expectAppointmentStepOpen();
    expect(location.quoteRequests).toBe(1);
    await location.goBack();

    // Un punto lejos (unos 25 km del punto de partida): al continuar, WhatsApp y sin «Continuar».
    await location.moveMap("ArrowLeft", 4); // cada paso suma unos 2.9 km: del paso 1 (5.8 km) al 5 pasa de 15
    expect(location.quoteRequests).toBe(1);
    await location.continueAndWait();
    await expect(location.outOfZone).toContainText("Estás a más de 15 km");
    expect(location.quoteRequests).toBe(2);
    await expect(location.whatsApp).toHaveAttribute("href", /^https:\/\/wa\.me\/18095550100\?text=/);
    await expect(location.continueButton).toHaveCount(0);
    await expect(location.address).toBeHidden();
    expect(await location.overflowsHorizontally()).toBe(false);

    // Cambiar la ubicación devuelve el formulario con lo escrito.
    await location.changeLocation.click();
    await expect(location.outOfZone).toHaveCount(0);
    await expect(location.address).toHaveValue("Calle de Prueba 1");
    await expect(location.city).toHaveValue("Santo Domingo Este");
  });
});
