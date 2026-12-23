import { expect, test } from "../fixtures";
import { SEEDED_FAILED_EMAILS } from "../support/emails";

// Los correos fallidos los siembra global-setup directamente en la base: aquí solo se prueba lo que ve cada rol.
test.describe("Correos no enviados (E2E-COR)", () => {
  test("el administrador ve los correos que fallaron, con su motivo, sin desbordar la pantalla", async ({ signInAs, failedEmailsPage }) => {
    await signInAs("administrator");

    await failedEmailsPage.open();

    await expect(failedEmailsPage.title).toHaveText("Correos no enviados");
    await expect(failedEmailsPage.intro).toContainText("Ya no se volverán a intentar");
    for (const email of SEEDED_FAILED_EMAILS) await failedEmailsPage.expectEntry(email.id, email);
    expect(await failedEmailsPage.overflowsHorizontally()).toBe(false);
    await expect(failedEmailsPage.empty).toHaveCount(0);
  });

  test("el administrador puede volver a «Hoy»", async ({ signInAs, failedEmailsPage, panelPage }) => {
    await signInAs("administrator");
    await failedEmailsPage.open();

    await failedEmailsPage.backToToday.click();

    await panelPage.expectOpen();
  });

  for (const role of ["technician", "salesperson"] as const) {
    test(`${role === "technician" ? "el técnico" : "el vendedor"} no tiene permiso y no ve ningún correo`, async ({ signInAs, failedEmailsPage }) => {
      await signInAs(role);

      await failedEmailsPage.open();

      await expect(failedEmailsPage.noPermission).toContainText("No tienes permiso");
      await expect(failedEmailsPage.title).toHaveCount(0);
      await expect(failedEmailsPage.entry(SEEDED_FAILED_EMAILS[0].id)).toHaveCount(0);
    });
  }
});
