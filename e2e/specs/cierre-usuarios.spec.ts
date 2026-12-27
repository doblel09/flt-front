import { expect, test } from "../fixtures";
import { LoginPage } from "../pages/LoginPage";
import { PanelPage } from "../pages/PanelPage";
import { SecondStepPage } from "../pages/SecondStepPage";
import { credentialsOf } from "../support/users";

// Desactiva al técnico y lo vuelve a activar: al terminar, todo queda como estaba.
test.describe("Usuarios en Ajustes (E2E-23)", () => {
  test("el administrador ve a los tres, sin botón en su fila, y llega a «Cambiar mi contraseña»", async ({
    signInAs, panelPage, settingsPage, recoverPage,
  }) => {
    await signInAs("administrator");
    await settingsPage.openMenu();
    await expect(settingsPage.menuEntry).toBeVisible();
    await settingsPage.menuEntry.click();

    await expect(settingsPage.title).toHaveText("Ajustes");
    await expect(settingsPage.usersTitle).toHaveText("Usuarios");
    const admin = credentialsOf("administrator");
    await expect(settingsPage.entry(admin.email)).toContainText("(tú)");
    await expect(settingsPage.entry(admin.email)).toContainText("Es el único administrador activo. No se puede desactivar.");
    await expect(settingsPage.entry(admin.email).getByRole("button")).toHaveCount(0);
    for (const role of ["technician", "salesperson"] as const) {
      await settingsPage.expectUserState(credentialsOf(role).email, "Activo");
    }
    expect(await settingsPage.overflowsHorizontally()).toBe(false);

    await settingsPage.changeMyPassword.click();
    await recoverPage.expectOpen();
    await panelPage.open(); // la sesión sigue abierta
    await panelPage.expectOpen();
  });

  test("desactivar al técnico corta su sesión al instante y activarlo lo deja entrar otra vez", async ({
    signInAs, settingsPage, codes, browser,
  }, testInfo) => {
    const technician = credentialsOf("technician");

    // El técnico entra en otro navegador y deja su sesión abierta.
    const other = await browser.newContext({ ...testInfo.project.use });
    try {
      const page = await other.newPage();
      const login = new LoginPage(page);
      const secondStep = new SecondStepPage(page);
      const panel = new PanelPage(page);
      await login.open();
      await login.signIn(technician);
      await secondStep.enterCode(codes.next("technician"));
      await panel.expectOpen();

      // El administrador cancela una vez, y después confirma.
      await signInAs("administrator");
      await settingsPage.open();
      await settingsPage.deactivate(technician.email);
      await expect(settingsPage.dialog).toContainText("Su sesión se cerrará de inmediato");
      await expect(settingsPage.cancel).toBeFocused();
      await settingsPage.cancel.click();
      await expect(settingsPage.dialog).toHaveCount(0);
      await settingsPage.expectUserState(technician.email, "Activo");

      await settingsPage.deactivate(technician.email);
      await settingsPage.confirm.click();
      await expect(settingsPage.notice).toContainText("ya no puede entrar al panel.");
      await settingsPage.expectUserState(technician.email, "Desactivado");

      // USR-04: la sesión que estaba abierta deja de servir en su siguiente petición.
      await page.reload();
      await login.expectOpen();

      // Y con sus datos correctos tampoco entra.
      await login.signIn(technician);
      await expect(login.error.root).toContainText("incorrectos");

      // Al activarlo vuelve a entrar.
      await settingsPage.activate(technician.email);
      await expect(settingsPage.notice).toContainText("ya puede entrar al panel.");
      await settingsPage.expectUserState(technician.email, "Activo");
      await login.open();
      await login.signIn(technician);
      await secondStep.enterCode(codes.next("technician"));
      await panel.expectOpen();
    } finally {
      await other.close();
    }
  });

  // El técnico entra a Ajustes (007: sus tarifas y marcas), pero no a Usuarios. El vendedor cambia su contraseña en
  // cierre-contrasena (que corre antes en esta misma corrida); que no tiene permiso lo prueban las pruebas de componentes y la API.
  test("el técnico no ve Usuarios en Ajustes", async ({ signInAs, settingsPage }) => {
    await signInAs("technician");
    await settingsPage.openMenu();
    await expect(settingsPage.menuEntry).toBeVisible();

    await settingsPage.open();
    await settingsPage.expectLoaded();

    await expect(settingsPage.usersTitle).toHaveCount(0);
    await expect(settingsPage.businessSection).toHaveCount(0);
  });
});
