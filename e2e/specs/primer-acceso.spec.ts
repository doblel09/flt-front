import { expect, test } from "../fixtures";
import { codeForStep, codeOutsideWindow, currentStep } from "../support/totp";
import { saveSecret } from "../support/users";

// Corre primero (los demás proyectos dependen de él): deja dado de alta el segundo paso del administrador.
test.describe("Primer acceso (E2E-21)", () => {
  test("el administrador da de alta su app autenticadora con el QR y entra al panel", async ({
    loginPage,
    enrollmentPage,
    panelPage,
    credentials,
  }) => {
    await loginPage.open();
    expect(await loginPage.overflowsHorizontally()).toBe(false);
    await loginPage.signIn(credentials("administrator"));

    await expect(enrollmentPage.qr).toBeVisible();
    const secret = await enrollmentPage.secretKey();
    expect(secret).toMatch(/^[A-Z2-7]{16,}$/);
    expect(await enrollmentPage.overflowsHorizontally()).toBe(false);

    // Un código que no es el de la clave no la activa.
    await enrollmentPage.enterCode(codeOutsideWindow(secret));
    await expect(enrollmentPage.error.root).toContainText("código");
    await expect(enrollmentPage.qr).toBeVisible();

    // Con el código bueno, entra. La clave se guarda antes de enviarlo para que el resto de las pruebas la tengan.
    const step = currentStep();
    saveSecret("administrator", secret, step);
    await enrollmentPage.enterCode(codeForStep(secret, step));

    await panelPage.expectOpen();
    await panelPage.openMenu();
    await expect(panelPage.role).toHaveText("Administrador");
  });
});
