import { expect, test } from "../fixtures";

// Estas pruebas cambian datos del negocio (tarifas, marcas, cuentas), así que corren al final, con las demás de cierre-*.
test.describe.configure({ mode: "serial" });

test.describe("Ajustes del negocio (E2E-24)", () => {
  test("el administrador completa los datos, marca el punto, cambia marcas y cuentas, y todo sigue al recargar (TAR-01, TAR-02, REP-06)", async ({
    signInAs,
    settingsPage,
  }) => {
    await signInAs("administrator");
    await settingsPage.open();
    await settingsPage.expectLoaded();

    // Sin punto de partida no se ofrecen visitas.
    await expect(settingsPage.noStartPoint).toContainText("no se ofrecen visitas");
    await expect(settingsPage.mapCoordinates).toContainText("Sin punto de partida");
    expect(await settingsPage.overflowsHorizontally()).toBe(false);

    // Mapa, tarifas y datos del negocio.
    await settingsPage.moveMapWithKeyboard();
    await expect(settingsPage.mapCoordinates).toContainText("Punto de partida:");
    await expect(settingsPage.noStartPoint).toHaveCount(0);
    const point = await settingsPage.mapCoordinates.innerText();
    await settingsPage.setRates({ base: "1200", perKm: "55.5", coverage: "15", buffer: "20" });
    await settingsPage.fillBusiness({ email: "ventas@flt.example", phone: "809-555-0100", address: "Dirección de prueba 1" });

    // Marcas: se aplican al instante.
    await expect(settingsPage.brand("Kocom")).toBeVisible();
    await settingsPage.removeBrand("Golmar");
    await expect(settingsPage.brand("Golmar")).toHaveCount(0);
    await settingsPage.addBrand("Door Bird");
    await expect(settingsPage.brand("Door Bird")).toBeVisible();
    await expect(settingsPage.brandName).toHaveValue("");

    // Cuenta bancaria nueva y guardado de todo.
    await settingsPage.addAccount("Banco de Prueba", "000111222", "Titular de Prueba");
    await settingsPage.saveButton.click();
    await expect(settingsPage.saved).toContainText("Cambios guardados");
    await expect(settingsPage.saveError).toHaveCount(0);

    // Recargar: todo sigue ahí.
    await settingsPage.open();
    await settingsPage.expectLoaded();
    await expect(settingsPage.mapCoordinates).toHaveText(point);
    await expect(settingsPage.noStartPoint).toHaveCount(0);
    await expect(settingsPage.rate("base")).toHaveValue("1200");
    await expect(settingsPage.rate("perKm")).toHaveValue("55.5");
    await expect(settingsPage.rate("buffer")).toHaveValue("20");
    await expect(settingsPage.business("email")).toHaveValue("ventas@flt.example");
    await expect(settingsPage.business("phone")).toHaveValue("809-555-0100");
    await expect(settingsPage.business("address")).toHaveValue("Dirección de prueba 1");
    await expect(settingsPage.brand("Door Bird")).toBeVisible();
    await expect(settingsPage.brand("Golmar")).toHaveCount(0);
    await expect(settingsPage.accountRow("Banco de Prueba")).toBeVisible();
    expect(await settingsPage.overflowsHorizontally()).toBe(false);
  });

  test("una marca repetida o «Otra» se rechaza con su mensaje y quita una cuenta al guardar", async ({ signInAs, settingsPage }) => {
    await signInAs("administrator");
    await settingsPage.open();
    await settingsPage.expectLoaded();

    await settingsPage.addBrand("kocom");
    await expect(settingsPage.brandError).toContainText("Esa marca ya existe");
    await settingsPage.addBrand("Otra");
    await expect(settingsPage.brandError).toContainText("Otra");

    // «Golmar» se había quitado: agregarla de nuevo la reactiva.
    await settingsPage.addBrand("golmar");
    await expect(settingsPage.brand("Golmar")).toBeVisible();

    await settingsPage.accountRow("Banco de Prueba").getByRole("button", { name: "Quitar cuenta" }).click();
    await settingsPage.saveButton.click();
    await expect(settingsPage.saved).toBeVisible();
    await settingsPage.open();
    await settingsPage.expectLoaded();
    await expect(settingsPage.accountRow("Banco de Prueba")).toHaveCount(0);
  });

  test("el técnico ve sus tarifas y marcas, no los datos del negocio, y un número inválido se explica sin enviar nada (TAR-02)", async ({
    signInAs,
    settingsPage,
  }) => {
    await signInAs("technician");
    await settingsPage.openMenu();
    await expect(settingsPage.menuEntry).toBeVisible();
    await settingsPage.open();
    await settingsPage.expectLoaded();

    await expect(settingsPage.brandsSection).toBeVisible();
    await expect(settingsPage.businessSection).toHaveCount(0);
    await expect(settingsPage.accountsSection).toHaveCount(0);
    await expect(settingsPage.rate("base")).toHaveValue("1200"); // lo que guardó el administrador

    await settingsPage.setRates({ perKm: "-5" });
    await settingsPage.saveButton.click();
    await expect(settingsPage.rateError("perKm")).toContainText("0 en adelante");
    await expect(settingsPage.saved).toHaveCount(0);

    await settingsPage.setRates({ perKm: "60" });
    await settingsPage.saveButton.click();
    await expect(settingsPage.saved).toBeVisible();
    await settingsPage.open();
    await settingsPage.expectLoaded();
    await expect(settingsPage.rate("perKm")).toHaveValue("60");
    expect(await settingsPage.overflowsHorizontally()).toBe(false);
  });
});
