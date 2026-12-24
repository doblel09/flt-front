import { expect, test } from "../fixtures";

test.describe("Acceso al panel (E2E-21)", () => {
  test("entra con contraseña y código, y al salir cierra la sesión", async ({
    loginPage,
    secondStepPage,
    panelPage,
    credentials,
    codes,
  }) => {
    await loginPage.open();
    await loginPage.signIn(credentials("technician"));
    await secondStepPage.enterCode(codes.next("technician"));

    await panelPage.expectOpen();
    await panelPage.openMenu();
    await expect(panelPage.role).toHaveText("Técnico");

    await panelPage.signOut.click();
    await loginPage.expectOpen();

    // Con la sesión cerrada, el panel ya no se abre.
    await panelPage.open();
    await loginPage.expectOpen();
  });

  test("sin sesión, abrir el panel manda al acceso", async ({ loginPage, panelPage }) => {
    await panelPage.open();

    await loginPage.expectOpen();
    await expect(panelPage.welcome).toBeHidden();
  });

  test("una contraseña incorrecta muestra el error y después se puede entrar", async ({
    loginPage,
    secondStepPage,
    panelPage,
    credentials,
    codes,
  }) => {
    await loginPage.open();
    await loginPage.signIn({ ...credentials("technician"), password: "Incorrecta-123!" });

    await expect(loginPage.error.root).toContainText("El correo o la contraseña son incorrectos");

    await loginPage.signIn(credentials("technician"));
    await secondStepPage.enterCode(codes.next("technician"));
    await panelPage.expectOpen();
  });

  test("un código equivocado no deja entrar", async ({ loginPage, secondStepPage, panelPage, credentials, codes }) => {
    await loginPage.open();
    await loginPage.signIn(credentials("salesperson"));

    expect(await secondStepPage.enterCodeAndGetStatus(codes.wrong("salesperson"))).toBe(401);
    await expect(secondStepPage.error.root).toContainText("El código no es válido");
    await expect(panelPage.welcome).toBeHidden();

    // Con el código bueno sí (y eso reinicia la cuenta de intentos).
    await secondStepPage.enterCode(codes.next("salesperson"));
    await panelPage.expectOpen();
  });

  test("la pantalla de acceso no ofrece registrarse", async ({ loginPage }) => {
    await loginPage.open();

    await expect(loginPage.registerOption).toHaveCount(0);
    expect(await loginPage.overflowsHorizontally()).toBe(false);
  });

  test("un código ya usado no vuelve a entrar, ni uno de un intervalo anterior; uno nuevo sí", async ({
    loginPage,
    secondStepPage,
    panelPage,
    credentials,
    codes,
  }) => {
    await loginPage.open();
    await loginPage.signIn(credentials("technician"));
    const used = codes.next("technician");
    const usedStep = codes.lastStep("technician");
    await secondStepPage.enterCode(used);
    await panelPage.expectOpen();
    await panelPage.openMenu();
    await panelPage.signOut.click();
    await loginPage.expectOpen();

    await loginPage.signIn(credentials("technician"));

    // El mismo código.
    expect(await secondStepPage.enterCodeAndGetStatus(used)).toBe(401);
    await expect(secondStepPage.error.root).toContainText("El código no es válido");
    // El de un intervalo anterior al ya usado (todavía dentro de la ventana).
    expect(await secondStepPage.enterCodeAndGetStatus(codes.forStep("technician", usedStep - 1))).toBe(401);
    await expect(panelPage.welcome).toBeHidden();

    // Uno nuevo sí entra.
    await secondStepPage.enterCode(codes.next("technician"));
    await panelPage.expectOpen();
  });
});

test.describe("Cambio de persona en la misma pestaña (E2E-21)", () => {
  test("al salir y entrar otra persona sin recargar, el panel es el de la nueva sesión", async ({
    signInAs,
    loginPage,
    secondStepPage,
    panelPage,
    credentials,
    codes,
  }) => {
    await signInAs("technician");
    await panelPage.openMenu();
    await expect(panelPage.menuIntercom).toBeVisible();
    await panelPage.signOut.click();
    await loginPage.expectOpen();

    // La pantalla de acceso vuelve limpia (sin el código ni el paso anterior) y se puede entrar como otro rol.
    await loginPage.signIn(credentials("salesperson"));
    await secondStepPage.enterCode(codes.next("salesperson"));

    await panelPage.expectOpen();
    await panelPage.openMenu();
    await expect(panelPage.role).toHaveText("Vendedor");
    await panelPage.openMenu();
    await expect(panelPage.menuElectronics).toBeVisible();
    await expect(panelPage.menuIntercom).toHaveCount(0);
  });
});
