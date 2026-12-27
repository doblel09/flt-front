import { expect, test } from "../fixtures";
import { solidPng } from "../support/images";

// Crea y desactiva un producto, así que corre con las demás de cierre-*. No depende de otras: solo de que el técnico ya tenga su segundo paso (primer-acceso).
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const NAME = `Videoportero de prueba ${suffix}`;

test.describe("Catálogo de equipos (EQU-01, EQU-08)", () => {
  test("el técnico crea un producto, el cliente lo encuentra con filtros, lo abre y lo agrega al carrito; al desactivarlo desaparece", async ({
    page,
    signInAs,
    panelPage,
    catalogPanel,
    catalog,
  }) => {
    await signInAs("technician");

    // El técnico ve «Catálogo» en el menú y crea el producto con una imagen generada en el momento.
    await catalogPanel.openMenu();
    await expect(catalogPanel.menuEntry).toBeVisible();
    await catalogPanel.menuEntry.click();
    await expect(catalogPanel.title).toBeVisible();
    expect(await catalogPanel.overflowsHorizontally()).toBe(false);

    await catalogPanel.create({
      name: NAME,
      model: `FT-${suffix}`,
      category: "VideoIntercom",
      price: "6500",
      stock: "8",
      minutes: "60",
      description: "Producto ficticio para la prueba.",
      propertyTypes: ["Apartment"],
      active: true,
      photo: [
        { name: "equipo.png", mimeType: "image/png", buffer: solidPng(64, 48, [30, 60, 200]) },
        { name: "equipo-vertical.png", mimeType: "image/png", buffer: solidPng(48, 64, [200, 90, 30]) },
      ],
    });
    await expect(catalogPanel.title).toBeVisible();
    await expect(catalogPanel.status(NAME)).toHaveText("Activo");
    await expect(catalogPanel.row(NAME)).toContainText("RD$6,500");
    expect(await catalogPanel.overflowsHorizontally()).toBe(false);

    // El cliente (sin cambiar de sesión: el catálogo es público) lo encuentra en el catálogo.
    await catalog.open();
    await expect(catalog.title).toBeVisible();
    await catalog.search.fill(NAME);
    await expect(catalog.card(NAME)).toBeVisible();
    await expect(catalog.card(NAME)).toContainText("Incluye instalación");
    await expect(catalog.card(NAME)).toContainText("RD$6,500");
    expect(await catalog.overflowsHorizontally()).toBe(false);

    // Filtros: categoría, tipo de inmueble y precio.
    await catalog.chooseCategory("AudioIntercom");
    await expect(catalog.empty).toBeVisible();
    await catalog.chooseCategory("VideoIntercom");
    await expect(catalog.card(NAME)).toBeVisible();
    await catalog.chooseProperty("House");
    await expect(catalog.empty).toBeVisible();
    await catalog.chooseProperty("Apartment");
    await expect(catalog.card(NAME)).toBeVisible();
    await catalog.minPrice.fill("7000");
    await expect(catalog.empty).toBeVisible();
    await catalog.minPrice.fill("6000");
    await catalog.maxPrice.fill("7000");
    await expect(catalog.card(NAME)).toBeVisible();

    // Detalle: precio, imagen descargada, cantidad, carrito y «Ordenar» (021) habilitado.
    const id = await catalog.idOf(NAME);
    await catalog.card(NAME).getByRole("link", { name: "Ver equipo" }).click();
    await expect(catalog.name).toHaveText(NAME);
    await expect(catalog.price).toHaveText("RD$6,500");
    expect(await catalog.mainImageLoaded()).toBe(true);

    // EQU-09: la foto se amplía, se acerca, se pasa a la otra y se cierra con Escape, en celular y en escritorio.
    for (const size of [{ width: 360, height: 740 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize(size);
      await catalog.viewer.open.click();
      await expect(catalog.viewer.dialog).toBeVisible();
      await expect(catalog.viewer.counter).toHaveText("1 de 2");
      expect(await catalog.viewer.imageLoaded()).toBe(true);
      expect(await catalog.viewer.scale()).toBe(1);
      await expect(catalog.viewer.zoomOut).toBeDisabled();
      await catalog.viewer.zoomIn.click();
      await expect(catalog.viewer.hint).toBeVisible();
      expect(await catalog.viewer.scale()).toBeGreaterThan(1);
      await catalog.viewer.next.click();
      await expect(catalog.viewer.counter).toHaveText("2 de 2");
      expect(await catalog.viewer.scale()).toBe(1);
      await catalog.viewer.next.click();
      await expect(catalog.viewer.counter).toHaveText("1 de 2");
      expect(await catalog.viewer.overflowsHorizontally()).toBe(false);
      await page.keyboard.press("Escape");
      await expect(catalog.viewer.dialog).toHaveCount(0);
      await expect(catalog.viewer.open).toBeFocused();
    }
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(catalog.order).toBeEnabled();
    await expect(catalog.order).not.toContainText("Disponible pronto");
    await expect(catalog.warranty).toHaveCount(0); // la garantía de equipos nuevos no está configurada: no se inventa
    expect(await catalog.overflowsHorizontally()).toBe(false);

    await expect(catalog.cartCount).toHaveText("0");
    await catalog.addToCart.click();
    await expect(catalog.added).toBeVisible();
    await expect(catalog.cartCount).toHaveText("1");

    // El carrito sobrevive a recargar la página.
    await page.reload();
    await expect(catalog.cartCount).toHaveText("1");

    // El técnico lo desactiva y deja de aparecer, también por su dirección.
    await catalogPanel.open();
    await catalogPanel.toggle(NAME).click();
    await expect(catalogPanel.status(NAME)).toHaveText("Inactivo");

    await catalog.open();
    await catalog.search.fill(NAME);
    await expect(catalog.empty).toBeVisible();
    await catalog.openDetail(id);
    await expect(catalog.notFound).toBeVisible();
    await expect(catalog.backLink).toBeVisible();

    // En el panel sigue, con «Activar».
    await panelPage.open();
    await catalogPanel.open();
    await expect(catalogPanel.toggle(NAME)).toHaveText("Activar");
  });

  // 023: el vendedor ya ve «Catálogo», pero solo su pestaña de electrónicos; lo de intercomunicación sigue cerrado para él.
  test("el vendedor no ve la pestaña de intercomunicación ni puede crear un equipo", async ({ signInAs, panelPage, catalogPanel }) => {
    await signInAs("salesperson");
    await panelPage.expectOpen();
    await catalogPanel.openMenu();
    await expect(catalogPanel.menuEntry).toBeVisible();
    await catalogPanel.open();
    await expect(catalogPanel.electronicsTab).toBeVisible();
    await expect(catalogPanel.intercomTab).toHaveCount(0);
    await catalogPanel.openNewIntercomByAddress();
    await expect(catalogPanel.forbidden).toBeVisible();
  });
});
