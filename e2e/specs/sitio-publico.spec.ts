import { expect, test } from "../fixtures";

// Primero celular: 360 px de ancho, también en el proyecto de escritorio.
test.use({ viewport: { width: 360, height: 740 } });

test.describe("Sitio público", () => {
  test("el menú del celular abre, navega y muestra el carrito (E2E-16)", async ({ site }) => {
    await site.open("/");
    await expect(site.homeTitle).toContainText("¿Sabes quién llega antes de abrir?");
    expect(await site.overflowsHorizontally()).toBe(false);

    await expect(site.cart).toBeVisible();
    await expect(site.cartCount).toHaveText("0");
    await expect(site.menu).toHaveCount(0);

    await site.menuButton.click();
    await expect(site.menu).toBeVisible();
    for (const link of ["inicio", "reparar", "nosotros", "contacto"] as const) await expect(site.menuLink(link)).toBeVisible();

    await site.menuLink("nosotros").click();
    await expect(site.aboutTitle).toBeVisible();
    await expect(site.menu).toHaveCount(0);
    expect(await site.overflowsHorizontally()).toBe(false);

    await site.menuButton.click();
    await site.menuLink("contacto").click();
    await expect(site.contact).toBeVisible();
    await expect(site.cart).toBeVisible();
    expect(await site.overflowsHorizontally()).toBe(false);
  });

  test("el pie muestra la ciudad y los términos mandan a Contacto para pedir los datos (SEG-07)", async ({ site }) => {
    await site.open("/terminos");

    await expect(site.terms).toBeVisible();
    await expect(site.footerCity).toHaveText("Santo Domingo Este");
    expect(await site.overflowsHorizontally()).toBe(false);

    await site.termsContactLink.click();
    await expect(site.dataSection).toBeVisible();
  });
});
