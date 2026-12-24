import { expect, test } from "../fixtures";

test.describe("Permisos por rol (E2E-15)", () => {
  test("el técnico solo ve intercomunicación", async ({ signInAs, panelPage }) => {
    await signInAs("technician");

    await panelPage.openMenu();
    await expect(panelPage.menuIntercom).toBeVisible();
    await expect(panelPage.menuElectronics).toHaveCount(0);
    expect(await panelPage.overflowsHorizontally()).toBe(false);

    await panelPage.openIntercomByAddress();
    await expect(panelPage.intercomTitle).toBeVisible();

    // Escribir la dirección de la tienda no abre nada: la pantalla dice que no tiene permiso.
    await panelPage.openElectronicsByAddress();
    await expect(panelPage.noPermission).toContainText("No tienes permiso");
    await expect(panelPage.electronicsTitle).toHaveCount(0);
  });

  test("el vendedor solo ve electrónicos", async ({ signInAs, panelPage }) => {
    await signInAs("salesperson");

    await panelPage.openMenu();
    await expect(panelPage.menuElectronics).toBeVisible();
    await expect(panelPage.menuIntercom).toHaveCount(0);

    await panelPage.openElectronicsByAddress();
    await expect(panelPage.electronicsTitle).toBeVisible();

    await panelPage.openIntercomByAddress();
    await expect(panelPage.noPermission).toContainText("No tienes permiso");
    await expect(panelPage.intercomTitle).toHaveCount(0);
  });

  test("el administrador ve las dos áreas", async ({ signInAs, panelPage }) => {
    await signInAs("administrator");

    await panelPage.openMenu();
    await expect(panelPage.menuIntercom).toBeVisible();
    await expect(panelPage.menuElectronics).toBeVisible();
    expect(await panelPage.overflowsHorizontally()).toBe(false);

    await panelPage.openIntercomByAddress();
    await expect(panelPage.intercomTitle).toBeVisible();
    await panelPage.openElectronicsByAddress();
    await expect(panelPage.electronicsTitle).toBeVisible();
    await expect(panelPage.noPermission).toHaveCount(0);
  });
});
