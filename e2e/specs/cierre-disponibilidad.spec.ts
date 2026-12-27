import { expect, test } from "../fixtures";
import type { AvailabilityPage } from "../pages/AvailabilityPage";

/** Los cuadros del calendario en la primera fila: cuántos caben (3 en celular, 7 en escritorio). */
async function cellsInFirstRow(availability: AvailabilityPage) {
  const tops = await availability.days.evaluateAll((cells) => cells.map((c) => Math.round(c.getBoundingClientRect().top)));
  return tops.filter((top) => top === tops[0]).length;
}

/** Los días 9, 11 y 13 (índices), salteados, con 9:00 a 1:00; deja todo cerrado al final. */
async function alternateDays(availability: AvailabilityPage) {
  await availability.open();
  await availability.chooseDays([9, 11, 13]);
  await expect(availability.chosen).toHaveText("3 días elegidos");
  await expect(availability.day(10)).toHaveAttribute("aria-pressed", "false");
  await availability.setSingleBlock("09:00", "13:00");
  await expect(availability.apply).toHaveText("Aplicar a 3 días");
  await availability.apply.click();
  await expect(availability.notice).toContainText("Horas aplicadas a 3 días");
  for (const i of [9, 11, 13]) await expect(availability.day(i)).toContainText("9:00 a 1:00");
  for (const i of [8, 10, 12]) await expect(availability.day(i)).not.toContainText("9:00 a 1:00");
  await expect(availability.chosen).toHaveText("3 días elegidos"); // tras aplicar, la selección se queda
  await expect(availability.day(9)).toHaveAttribute("aria-pressed", "true");
}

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

    // DIS-04 y DIS-06: «Rango» encendida, del tercer al séptimo día, todos los días de la semana: 5 días.
    await availability.chooseRange(2, 6);
    await expect(availability.chosen).toHaveText("5 días elegidos");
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
    await expect(availability.confirmation).toContainText("3 de los 5 días elegidos ya tienen horas");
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

  test("elegir días salteados y un rango en celular, con cuadros de al menos 44 px y sin desbordar (DIS-06)", async ({ signInAs, availabilityPage: availability }) => {
    await signInAs("technician");
    await alternateDays(availability);
    expect(await cellsInFirstRow(availability)).toBe(3);
    expect((await availability.day(0).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect((await availability.rangeBox.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    expect(await availability.overflowsHorizontally()).toBe(false);

    // Un cuadro tocado otra vez se quita; «Limpiar» quita todos.
    await availability.day(9).click();
    await expect(availability.chosen).toHaveText("2 días elegidos");
    await availability.clear.click();
    await expect(availability.chosen).toHaveText("Ningún día elegido");
    await expect(availability.apply).toBeDisabled();

    // «Rango»: el primer y el último día marcan todo lo de en medio; apagarla conserva la selección y deja quitar uno.
    await availability.chooseRange(8, 12, { sunday: true });
    await expect(availability.chosen).toHaveText("5 días elegidos");
    await expect(availability.weekdays).toBeVisible();
    await availability.rangeBox.uncheck();
    await expect(availability.weekdays).toHaveCount(0);
    await expect(availability.chosen).toHaveText("5 días elegidos");
    await availability.day(10).click();
    await expect(availability.chosen).toHaveText("4 días elegidos");
    await expect(availability.day(10)).toHaveAttribute("aria-pressed", "false");

    // Limpieza: deja cerrados los 3 días de arriba para no estorbar a las demás pruebas.
    await availability.chooseDays([9, 11, 13]);
    await availability.closeChosenDays();
    for (const i of [9, 11, 13]) await expect(availability.day(i)).toContainText("Cerrado");
  });

  test.describe("en escritorio (1280 px)", () => {
    test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

    test("los cuadros salen en 7 columnas y se eligen días salteados y un rango (DIS-06)", async ({ signInAs, availabilityPage: availability }) => {
      await signInAs("technician");
      await alternateDays(availability);
      expect(await cellsInFirstRow(availability)).toBe(7);
      expect(await availability.overflowsHorizontally()).toBe(false);

      // «Rango» con «Solo estos días»: del 9.º al 14.º día sin el domingo: se salta el que caiga.
      await availability.chooseRange(8, 13, { sunday: false });
      const marked = await availability.chosenDays.count();
      expect(marked).toBeGreaterThanOrEqual(5); // seis días seguidos, menos a lo más un domingo
      await expect(availability.chosenDays.filter({ hasText: "Dom" })).toHaveCount(0);
      await expect(availability.chosen).toHaveText(`${marked} días elegidos`);
      await expect(availability.apply).toHaveText(`Aplicar a ${marked} días`);

      await availability.chooseDays([9, 11, 13]);
      await availability.closeChosenDays();
      for (const i of [9, 11, 13]) await expect(availability.day(i)).toContainText("Cerrado");
    });
  });
});
