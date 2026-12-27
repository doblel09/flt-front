import { expect, test } from "../fixtures";
import { AppointmentPage } from "../pages/AppointmentPage";

// Necesita el punto de partida y las tarifas de cierre-ajustes. Publica horas con el administrador (el técnico lo desactiva cierre-usuarios).
test.describe.configure({ mode: "serial" });

test.describe("Horas disponibles y apartados (E2E-10)", () => {
  test("el administrador publica horas y ve la agenda de la semana (DIS-02, CIT-01)", async ({ signInAs, availabilityPage, agendaPage }) => {
    await signInAs("administrator");
    await availabilityPage.open();
    await availabilityPage.chooseDay(2);
    await availabilityPage.setSingleBlock("08:00", "17:00");
    await availabilityPage.apply.click();
    await expect(availabilityPage.notice).toContainText("Horas guardadas");
    await expect(availabilityPage.error).toHaveCount(0);

    await agendaPage.openMenu();
    await agendaPage.menuEntry.click();
    await agendaPage.expectLoaded();
    await expect(agendaPage.range).toContainText("Visitas de intercomunicación");
    await expect(agendaPage.legend).toContainText("Viaje entre visitas");
    await agendaPage.expectClosedDayShown();
    await expect(agendaPage.next).toBeEnabled();
    expect(await agendaPage.overflowsHorizontally()).toBe(false);
  });

  test("dos clientes eligen la misma hora: el segundo recibe otras horas y conserva sus datos (CIT-04, CIT-05)", async ({ browser }) => {
    const viewport = { width: 360, height: 740 };
    const first = await browser.newContext({ viewport, baseURL: "http://localhost:3000" });
    const second = await browser.newContext({ viewport, baseURL: "http://localhost:3000" });
    try {
      const a = new AppointmentPage(await first.newPage());
      const b = new AppointmentPage(await second.newPage());

      // Los dos ven las mismas horas; el primero aparta la primera hora libre.
      await b.open();
      await a.open();
      await expect(a.hours.first()).toBeVisible();
      const taken = (await a.hourTimes())[0];
      await expect(a.hour(taken)).toBeVisible();
      await expect(b.hour(taken)).toBeVisible();
      await expect(a.total).toContainText("RD$");
      expect(await a.overflowsHorizontally()).toBe(false);
      await a.hour(taken).click();
      await expect(a.hour(taken)).toHaveAttribute("aria-pressed", "true");
      await expect(a.continueButton).toBeEnabled();

      // El segundo pide la misma hora: se le dice y se le muestran las que quedan, en el mismo paso y con su cobro.
      const totalBefore = (await b.total.textContent()) ?? "";
      await b.hour(taken).click();
      await expect(b.error).toContainText("Esa hora ya no está disponible");
      await expect(b.hour(taken)).toHaveCount(0);
      await expect(b.hours.first()).toBeVisible();
      await expect(b.total).toHaveText(totalBefore);
      await expect(b.continueButton).toBeDisabled();

      // Elige otra de las que le ofrecieron y puede continuar.
      const other = (await b.hourTimes())[0];
      await b.hour(other).click();
      await expect(b.hour(other)).toHaveAttribute("aria-pressed", "true");
      await expect(b.continueButton).toBeEnabled();
    } finally {
      await first.close();
      await second.close();
    }
  });
});
