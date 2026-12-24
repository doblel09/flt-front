import { expect, test } from "../fixtures";

// Crea puntos y publica horas, así que corre con las demás de cierre-*. Va antes de cierre-contrasena (el vendedor inicia sesión
// con la contraseña por defecto) y antes de cierre-usuarios (usa al técnico). Corre a 360 px.
// El cupo agotado de un punto no se prueba aquí: las recogidas las crea la orden de tienda (025) y hoy no hay una vía pública.
// Esa regla (TIE-01) la cubren las pruebas de integración de PickupHoursTests.
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const POINT = `Punto de prueba ${suffix}`;
const OTHER = `Segundo punto ${suffix}`;
const ADDRESS = "Calle Ficticia 123, Santo Domingo Este";

test.describe("Puntos de recogida (TIE-01, DIS-03)", () => {
  test("el administrador crea un punto, la pantalla valida los campos y el punto sin horas no se ofrece al cliente", async ({
    signInAs, pickupPoints: points, pickupApi,
  }) => {
    await signInAs("administrator");
    await points.openMenu();
    await expect(points.menuEntry).toBeVisible();
    await points.menuEntry.click();
    await points.expectLoaded();
    expect(await points.overflowsHorizontally()).toBe(false);

    // Vacío o inválido: dice qué campos y no guarda.
    await points.add.click();
    await points.capacity.fill("0");
    await points.save.click();
    await expect(points.nameError).toBeVisible();
    await expect(points.addressError).toBeVisible();
    await expect(points.capacityError).toContainText("1 o más");
    await expect(points.notice).toHaveCount(0);
    expect(await points.overflowsHorizontally()).toBe(false);

    await points.fill({ name: POINT, address: ADDRESS, capacity: "2" });
    await points.save.click();
    await expect(points.notice).toHaveText("Punto guardado.");
    await expect(points.card(POINT)).toContainText(ADDRESS);
    await expect(points.status(POINT)).toHaveText("Activo");
    await expect(points.nextHours(POINT)).toHaveText("Sin horas publicadas");
    await expect(points.capacityOf(POINT)).toHaveText("2 órdenes");
    expect(await points.overflowsHorizontally()).toBe(false);

    // Un segundo punto, que se desactiva al editarlo.
    await points.add.click();
    await points.fill({ name: OTHER, address: ADDRESS, capacity: "1" });
    await points.save.click();
    await expect(points.card(OTHER)).toBeVisible();
    await points.edit(OTHER).click();
    await points.active.uncheck();
    await points.save.click();
    await expect(points.status(OTHER)).toHaveText("Inactivo");
    await expect(points.capacityOf(OTHER)).toHaveText("1 orden");

    // Sin horas publicadas, el cliente no ve ninguno.
    const names = (await pickupApi.publicPoints()).map((p) => p.name);
    expect(names).not.toContain(POINT);
    expect(names).not.toContain(OTHER);

    // Recargar: siguen ahí.
    await points.open();
    await points.expectLoaded();
    await expect(points.card(POINT)).toBeVisible();
  });

  test("el vendedor publica horas de un punto, el cliente las ve y el vendedor no administra puntos", async ({
    signInAs, availabilityPage: availability, pickupPoints: points, pickupApi,
  }) => {
    await signInAs("salesperson");

    // No ve la entrada de Puntos de recogida ni entra por la dirección.
    await points.openMenu();
    await expect(points.menuEntry).toHaveCount(0);
    await points.open();
    await expect(points.noPermission).toBeVisible();
    await expect(points.add).toHaveCount(0);

    // Disponibilidad: solo Electrónicos, por punto.
    await availability.openMenu();
    await availability.menuEntry.click();
    await expect(availability.areaButton("intercom")).toHaveCount(0);
    await availability.pointButton(POINT).waitFor();
    await availability.choosePoint(POINT);
    for (let i = 0; i < 14; i++) await expect(availability.day(i)).toContainText("Cerrado");
    expect(await availability.overflowsHorizontally()).toBe(false);

    // Un día con 4 horas enteras (de 8:00 a 12:00), a tres días de hoy.
    await availability.chooseDay(3);
    await availability.setSingleBlock("08:00", "12:00");
    await availability.apply.click();
    await expect(availability.notice).toContainText("Horas guardadas");
    await expect(availability.day(3)).toContainText("8:00 a 12:00");

    // El segundo punto (inactivo) también se puede preparar, pero el cliente no lo ve.
    await availability.choosePoint(OTHER);
    await availability.chooseDay(3);
    await availability.setSingleBlock("14:00", "16:00");
    await availability.apply.click();
    await expect(availability.notice).toContainText("Horas guardadas");

    // El cliente (API pública, sin sesión): el punto con horas sí, el inactivo no; solo las horas enteras publicadas.
    const date = await availability.dateOfDay(3);
    const publicPoint = (await pickupApi.publicPoints()).find((p) => p.name === POINT);
    expect(publicPoint?.address).toBe(ADDRESS);
    expect((await pickupApi.publicPoints()).map((p) => p.name)).not.toContain(OTHER);
    const hours = await pickupApi.publicHours(publicPoint!.id);
    expect(hours.days).toHaveLength(14);
    expect(hours.days.find((d) => d.date === date)?.slots.map((s) => s.start)).toEqual(["08:00", "09:00", "10:00", "11:00"]);
    expect(hours.days.filter((d) => d.date !== date).every((d) => d.slots.length === 0)).toBe(true);

    // Cambiar un punto no toca al otro: las horas de POINT siguen igual.
    await availability.open();
    await availability.choosePoint(POINT);
    await expect(availability.day(3)).toContainText("8:00 a 12:00");
  });

  test("el administrador ve las próximas horas del punto y «Publicar horas» abre ese punto en Disponibilidad", async ({
    signInAs, pickupPoints: points, availabilityPage: availability,
  }) => {
    await signInAs("administrator");
    await points.openMenu();
    await points.menuEntry.click();
    await points.expectLoaded();
    await expect(points.nextHours(POINT)).toContainText("8:00 a 12:00");
    await expect(points.nextHours(OTHER)).toContainText("2:00 a 4:00");

    await points.publishHours(OTHER).click();
    await availability.expectLoaded();
    await expect(availability.areaButton("electronics")).toHaveAttribute("aria-pressed", "true");
    await expect(availability.pointButton(OTHER)).toHaveAttribute("aria-pressed", "true");
    await expect(availability.day(3)).toContainText("2:00 a 4:00");
  });

  test("el técnico no tiene acceso a las horas de los puntos ni a Puntos de recogida", async ({
    signInAs, availabilityPage: availability, pickupPoints: points, pickupApi,
  }) => {
    await signInAs("technician");
    await points.openMenu();
    await expect(points.menuEntry).toHaveCount(0);
    await points.open();
    await expect(points.noPermission).toBeVisible();

    // Disponibilidad solo trae intercomunicación: sin selector de área ni de punto.
    await availability.open();
    await expect(availability.areaButton("electronics")).toHaveCount(0);
    await expect(availability.pointButton(POINT)).toHaveCount(0);

    // Y el servidor lo niega aunque se pida por la dirección.
    const id = await pickupApi.publicPointId(POINT);
    expect(await pickupApi.panelStatus(`/v1/panel/pickup-points/${id}/availability`)).toBe(403);
    expect(await pickupApi.panelStatus("/v1/panel/pickup-points")).toBe(403);
  });
});
