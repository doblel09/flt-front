import { expect, test } from "../fixtures";

// Estas pruebas publican horas de verdad en la base, así que corren al final con las demás de cierre-*.
test.describe.configure({ mode: "serial" });

test.describe("Disponibilidad de intercomunicación (E2E-11)", () => {
  test("el técnico publica un rango de días, reemplaza horas con confirmación, y todo sigue al recargar (DIS-01, DIS-02, DIS-04)", async ({
    signInAs,
    availabilityPage: availability,
  }) => {
    await signInAs("technician");
    await availability.openMenu();
    await expect(availability.menuEntry).toBeVisible();
    await availability.menuEntry.click();
    await availability.expectLoaded();

    // DIS-02: 14 días, todos cerrados al inicio.
    for (let i = 0; i < 14; i++) await expect(availability.day(i)).toContainText("Cerrado");
    expect(await availability.overflowsHorizontally()).toBe(false);

    // DIS-04: del tercer al séptimo día, todos los días de la semana: 5 días.
    await availability.chooseRange(2, 6);
    await availability.setSingleBlock("08:00", "12:00");
    await expect(availability.apply).toHaveText("Aplicar a 5 días");
    await availability.apply.click();
    await expect(availability.notice).toContainText("Horas aplicadas a 5 días");
    for (let i = 2; i <= 6; i++) await expect(availability.day(i)).toContainText("8:00 a 12:00");
    await expect(availability.day(1)).toContainText("Cerrado");
    await expect(availability.day(7)).toContainText("Cerrado");

    // Recargar: siguen ahí.
    await availability.open();
    for (let i = 2; i <= 6; i++) await expect(availability.day(i)).toContainText("8:00 a 12:00");

    // Reemplazar horas existentes pide confirmar; cancelar no cambia nada.
    await availability.chooseRange(4, 8);
    await availability.setSingleBlock("09:00", "11:00");
    await availability.apply.click();
    await expect(availability.confirmation).toContainText("3 días");
    await availability.cancelReplace.click();
    await expect(availability.confirmation).toHaveCount(0);
    await expect(availability.day(4)).toContainText("8:00 a 12:00");

    await availability.apply.click();
    await availability.replace.click();
    await expect(availability.notice).toContainText("Horas aplicadas a 5 días");
    for (let i = 4; i <= 8; i++) await expect(availability.day(i)).toContainText("9:00 a 11:00");
    await expect(availability.day(3)).toContainText("8:00 a 12:00");
  });

  test("un día con dos bloques, uno cruzado se explica, y cerrar un día lo deja «Cerrado» (DIS-01)", async ({ signInAs, availabilityPage: availability }) => {
    await signInAs("technician");
    await availability.open();

    await availability.chooseDay(0);
    await availability.setSingleBlock("08:00", "12:00");
    await availability.addHours.click();
    await availability.block(1).from.fill("11:00");
    await availability.block(1).to.fill("15:00");
    await availability.apply.click();
    await expect(availability.error).toContainText("se cruzan");
    await expect(availability.day(0)).toContainText("Cerrado"); // no se envió nada

    await availability.block(1).from.fill("13:00");
    await availability.apply.click();
    await expect(availability.notice).toContainText("Horas guardadas");
    await expect(availability.day(0)).toContainText("8:00 a 12:00 · 1:00 a 3:00");

    await availability.chooseDay(0);
    await availability.markClosed.click();
    await availability.apply.click();
    await expect(availability.notice).toContainText("Horas guardadas");
    await expect(availability.day(0)).toContainText("Cerrado");
    expect(await availability.overflowsHorizontally()).toBe(false);
  });
});
