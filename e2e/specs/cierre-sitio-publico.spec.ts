import { expect, test } from "../fixtures";

// Cambia el WhatsApp del negocio, así que corre con las demás de cierre-*.
test.describe.configure({ mode: "serial" });

const CUSTOMER_PAGES: [path: string, subject: string][] = [
  ["/", "la página de inicio"],
  ["/nosotros", "la página Nosotros"],
  ["/contacto", "la página de contacto"],
  ["/terminos", "los términos y el uso de datos"],
  ["/reparar", "la solicitud de reparación"],
  ["/reparar/ubicacion", "la solicitud de reparación"],
  ["/mi-orden/CODIGO-DE-PRUEBA", "el seguimiento de mi orden"],
];

test.describe("WhatsApp en todas las pantallas del cliente (E2E-17, SEG-04)", () => {
  test("el administrador escribe el WhatsApp del negocio y aparece en las pantallas del cliente, con la página que se veía", async ({
    signInAs,
    businessApi,
    site,
    panelPage,
  }) => {
    await signInAs("administrator");
    await businessApi.setWhatsApp("+1 809 555 0100");

    for (const [path, subject] of CUSTOMER_PAGES) {
      await site.open(path);
      await expect(site.whatsApp, path).toBeVisible();
      await expect(site.whatsApp, path).toHaveAttribute("href", /^https:\/\/wa\.me\/18095550100\?text=/);
      expect(await site.whatsAppMessage(), path).toBe(`Hola, estoy viendo ${subject} en el sitio de FLT Technologies.`);
      expect(await site.overflowsHorizontally(), path).toBe(false);
    }

    // Contacto muestra el número escrito; el pie, el mismo.
    await site.open("/contacto");
    await expect(site.contactWhatsApp).toHaveText("+1 809 555 0100");

    // En el panel no aparece.
    await panelPage.open();
    await panelPage.expectOpen();
    await expect(site.whatsApp).toHaveCount(0);
  });

  test("en el acceso al panel no aparece", async ({ loginPage, site }) => {
    await loginPage.open();
    await expect(loginPage.title).toBeVisible();
    await expect(site.whatsApp).toHaveCount(0);
    await expect(site.header).toHaveCount(0);
  });
});
