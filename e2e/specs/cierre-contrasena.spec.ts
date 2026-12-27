import { expect, test } from "../fixtures";
import { credentialsOf } from "../support/users";

const NEW_PASSWORD = "Contrasena-Nueva-2026!";

// Cambia la contraseña del vendedor, así que va al final y en orden: cada prueba usa lo que dejó la anterior.
test.describe.configure({ mode: "serial" });

test.describe("Cambio de contraseña por enlace (E2E-22)", () => {
  let usedLink = "";

  test("pide el enlace, lo abre desde el buzón, guarda la contraseña y entra con la nueva", async ({
    loginPage, recoverPage, setPasswordPage, secondStepPage, panelPage, codes, mailbox,
  }) => {
    const { email, password: oldPassword } = credentialsOf("salesperson");

    // Desde el acceso, «Olvidé mi contraseña».
    await loginPage.open();
    await loginPage.forgotPassword.click();
    await recoverPage.expectOpen();
    await recoverPage.requestLink(email);
    await recoverPage.expectSent();
    expect(await recoverPage.overflowsHorizontally()).toBe(false);

    // El enlace llega al buzón; al abrirlo se pide la contraseña nueva.
    usedLink = await mailbox.waitForPasswordLink(email);
    expect(new URL(usedLink).hash.length).toBeGreaterThan(40);
    await setPasswordPage.openLink(usedLink);
    await setPasswordPage.expectForm();
    expect(await setPasswordPage.overflowsHorizontally()).toBe(false);

    // Validaciones en la pantalla, antes de llamar a la API.
    await setPasswordPage.saveWith("Corta-1!");
    await expect(setPasswordPage.firstError).toHaveText("Usa al menos 12 caracteres.");
    await setPasswordPage.saveWith(NEW_PASSWORD, NEW_PASSWORD + "x");
    await expect(setPasswordPage.secondError).toHaveText("Las contraseñas no son iguales.");

    // Guardar vuelve al acceso con el aviso, y el enlace ya no queda en la dirección.
    await setPasswordPage.saveWith(NEW_PASSWORD);
    await loginPage.expectOpen();
    await expect(loginPage.passwordSaved).toHaveText("Contraseña guardada. Entra con la nueva.");

    // La vieja ya no sirve (E2E-22d).
    await loginPage.signIn({ email, password: oldPassword });
    await expect(loginPage.error.root).toContainText("incorrectos");

    // La nueva sí, con su código de siempre: el segundo paso no cambió.
    await loginPage.open();
    await loginPage.signIn({ email, password: NEW_PASSWORD });
    await secondStepPage.enterCode(codes.next("salesperson"));
    await panelPage.expectOpen();

    // Y llegó el aviso de que la contraseña cambió.
    await mailbox.waitForEmail(email, "Tu contraseña cambió");
  });

  test("el mismo enlace no se puede usar otra vez y ofrece pedir otro (E2E-22b)", async ({ setPasswordPage, recoverPage }) => {
    // Abrir el enlace no lo gasta: la pantalla no sabe que ya se usó hasta que se intenta guardar.
    await setPasswordPage.openLink(usedLink);
    await setPasswordPage.expectForm();
    await setPasswordPage.saveWith("Otra-Contrasena-2026!");

    await expect(setPasswordPage.invalidLink).toContainText("El enlace venció o ya se usó. Pide otro.");
    await expect(setPasswordPage.first).toHaveCount(0);
    expect(await setPasswordPage.overflowsHorizontally()).toBe(false);

    await setPasswordPage.askAnother.click();
    await recoverPage.expectOpen();
  });

  test("abrir la pantalla sin enlace dice lo mismo", async ({ setPasswordPage }) => {
    await setPasswordPage.openLink("/acceso/contrasena");

    await expect(setPasswordPage.invalidLink).toBeVisible();
  });

  test("un correo sin cuenta ve la misma pantalla y no recibe nada (E2E-22c)", async ({ recoverPage, mailbox }) => {
    const unknown = "nadie@ejemplo.com";

    await recoverPage.open();
    await recoverPage.requestLink(unknown);
    await recoverPage.expectSent();

    // Se pide también el de una cuenta real: los correos salen en orden, así que cuando llega el suyo
    // el anterior ya tuvo su oportunidad y se sabe que no hay nada para la cuenta que no existe.
    const { email } = credentialsOf("technician");
    await recoverPage.open();
    await recoverPage.requestLink(email);
    await mailbox.waitForPasswordLink(email);
    expect(await mailbox.subjectsTo(unknown)).toEqual([]);
  });
});
