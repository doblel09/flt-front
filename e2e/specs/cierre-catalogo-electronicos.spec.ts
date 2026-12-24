import { expect, test } from "../fixtures";
import { solidPng } from "../support/images";

// Crea electrónicos, así que corre con las demás de cierre-*. Va antes de cierre-contrasena (el vendedor inicia sesión con la
// contraseña por defecto) y no depende de otras: solo de que cada rol ya tenga su segundo paso (primer-acceso). Corre a 360 px.
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const NEW_NAME = `Laptop de prueba ${suffix}`;
const USED_NAME = `Móvil de prueba ${suffix}`;
const BRAND = `MarcaPropia${suffix}`;
const BRAND_NAME = `Teléfono de marca propia ${suffix}`;
const CONDITION = "Pantalla con un rayón fino y batería al 85 %";

test.describe("Catálogo de electrónicos (TIE-06)", () => {
  test("el vendedor publica un nuevo y un usado (el usado exige su condición) y el cliente los distingue, filtra y abre", async ({
    page, signInAs, catalogPanel, electronicsShop: shop,
  }) => {
    await signInAs("salesperson");

    // El vendedor ve «Catálogo» solo con la pestaña de electrónicos.
    await catalogPanel.openMenu();
    await expect(catalogPanel.menuEntry).toBeVisible();
    await catalogPanel.menuEntry.click();
    await expect(catalogPanel.title).toBeVisible();
    await expect(catalogPanel.electronicsTab).toHaveAttribute("aria-selected", "true");
    await expect(catalogPanel.intercomTab).toHaveCount(0);
    expect(await catalogPanel.overflowsHorizontally()).toBe(false);

    // Un nuevo, con imagen generada.
    await catalogPanel.createElectronic({
      name: NEW_NAME, model: `LN-${suffix}`, category: "Laptop", price: "32000", stock: "3", usage: "New",
      description: "Procesador, memoria y disco de prueba.", active: true,
      photo: { name: "laptop.png", mimeType: "image/png", buffer: solidPng(64, 48, [30, 60, 200]) },
    });
    await expect(catalogPanel.title).toBeVisible();
    await expect(catalogPanel.row(NEW_NAME)).toContainText("RD$32,000");
    await expect(catalogPanel.row(NEW_NAME)).toContainText("Nuevo");

    // Un usado sin condición no se publica: el formulario lo dice y no guarda nada.
    await catalogPanel.add.click();
    await catalogPanel.formTitle.waitFor();
    await catalogPanel.fillElectronic({
      name: USED_NAME, model: `MU-${suffix}`, category: "Mobile", price: "9000", stock: "1", usage: "Used", condition: "   ",
      description: "Capacidad y color de prueba.", active: true,
      photo: [
        { name: "movil.png", mimeType: "image/png", buffer: solidPng(64, 48, [200, 90, 30]) },
        { name: "movil-vertical.png", mimeType: "image/png", buffer: solidPng(48, 64, [30, 140, 90]) },
      ],
    });
    await catalogPanel.save.click();
    await expect(catalogPanel.conditionError).toContainText("Describe la condición");
    await expect(catalogPanel.saved).toHaveCount(0);

    // Con la condición, se guarda.
    await catalogPanel.fillCondition(CONDITION);
    await catalogPanel.save.click();
    await expect(catalogPanel.title).toBeVisible();
    await expect(catalogPanel.row(USED_NAME)).toContainText("Usado");
    await expect(catalogPanel.status(USED_NAME)).toHaveText("Activo");
    expect(await catalogPanel.overflowsHorizontally()).toBe(false);

    // El cliente (sin cambiar de sesión: la tienda es pública) los ve en la tienda, desde el menú.
    await shop.openFromMenu();
    await expect(shop.title).toBeVisible();
    await expect(shop.footerLink).toBeVisible();
    await shop.search.fill(suffix);
    await expect(shop.card(NEW_NAME)).toBeVisible();
    await expect(shop.card(USED_NAME)).toBeVisible();
    await expect(shop.badge(NEW_NAME)).toHaveText("Nuevo");
    await expect(shop.badge(USED_NAME)).toHaveText("Usado");
    expect(await shop.overflowsHorizontally()).toBe(false);

    // Filtra por estado.
    await shop.toggleState("Used");
    await expect(shop.card(USED_NAME)).toBeVisible();
    await expect(shop.card(NEW_NAME)).toHaveCount(0);
    await shop.toggleState("Used");
    await shop.toggleState("New");
    await expect(shop.card(NEW_NAME)).toBeVisible();
    await expect(shop.card(USED_NAME)).toHaveCount(0);
    await shop.toggleState("New");
    await expect(shop.card(USED_NAME)).toBeVisible();

    // El detalle del usado muestra su condición, el pago al recoger y que se puede ordenar (025).
    await shop.openDetail(USED_NAME);
    await expect(shop.name).toHaveText(USED_NAME);
    await expect(shop.price).toHaveText("RD$9,000");
    await expect(shop.state).toContainText("Usado");
    await expect(shop.state).toContainText(CONDITION);
    await expect(shop.payment).toContainText("Efectivo o transferencia");
    expect(await shop.mainImageLoaded()).toBe(true);

    // EQU-09: la foto se amplía, se acerca, se pasa a la otra y se cierra con Escape, en celular y en escritorio.
    for (const size of [{ width: 360, height: 740 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize(size);
      await shop.viewer.open.click();
      await expect(shop.viewer.dialog).toBeVisible();
      await expect(shop.viewer.counter).toHaveText("1 de 2");
      expect(await shop.viewer.imageLoaded()).toBe(true);
      await shop.viewer.zoomIn.click();
      expect(await shop.viewer.scale()).toBeGreaterThan(1);
      await shop.viewer.previous.click();
      await expect(shop.viewer.counter).toHaveText("2 de 2");
      await shop.viewer.previous.click();
      await expect(shop.viewer.counter).toHaveText("1 de 2");
      expect(await shop.viewer.scale()).toBe(1);
      expect(await shop.viewer.overflowsHorizontally()).toBe(false);
      await page.keyboard.press("Escape");
      await expect(shop.viewer.dialog).toHaveCount(0);
      await expect(shop.viewer.open).toBeFocused();
    }
    await page.setViewportSize({ width: 360, height: 740 });
    // 025: ya se puede ordenar y agregar al carrito.
    await expect(shop.order).toBeEnabled();
    await expect(shop.order).toContainText("Ordenar");
    await expect(shop.addToCart).toBeVisible();
    expect(await shop.overflowsHorizontally()).toBe(false);
  });

  test("el vendedor edita el usado, lo desactiva y deja de aparecer; las intercomunicaciones no se mezclan", async ({
    signInAs, catalogPanel, electronicsShop: shop, catalog,
  }) => {
    await signInAs("salesperson");
    await catalogPanel.openElectronics();
    await expect(catalogPanel.row(USED_NAME)).toBeVisible();

    await catalogPanel.openProduct(USED_NAME);
    await expect(catalogPanel.formTitle).toHaveText("Editar producto");
    await catalogPanel.setUsage("New");
    await catalogPanel.save.click();
    await expect(catalogPanel.saved).toBeVisible();
    await shop.open();
    await shop.search.fill(USED_NAME);
    await expect(shop.badge(USED_NAME)).toHaveText("Nuevo");

    await catalogPanel.openElectronics();
    await catalogPanel.toggle(USED_NAME).click();
    await expect(catalogPanel.status(USED_NAME)).toHaveText("Inactivo");
    await shop.open();
    await shop.search.fill(USED_NAME);
    await expect(shop.empty).toBeVisible();

    // La tienda de equipos no muestra electrónicos.
    await catalog.open();
    await catalog.search.fill(NEW_NAME);
    await expect(catalog.empty).toBeVisible();
  });

  test("el vendedor escribe su propia marca (sin lista de intercomunicación) y el cliente la ve en la tarjeta y el detalle, sin filtro de marca (TIE-10)", async ({
    signInAs, catalogPanel, electronicsShop: shop,
  }) => {
    await signInAs("salesperson");
    await catalogPanel.openNewElectronicByAddress();
    await catalogPanel.formTitle.waitFor();

    // «Marca» es un campo de texto con su ayuda, no la lista de Ajustes.
    await expect(catalogPanel.brand).toBeEditable();
    await expect(catalogPanel.brandHelp).toContainText("Escribe la marca. Es opcional.");
    await expect(catalogPanel.brand.locator("option")).toHaveCount(0);

    await catalogPanel.fillElectronic({
      name: BRAND_NAME, model: `MP-${suffix}`, brand: BRAND, category: "Mobile", price: "7000", stock: "2", usage: "New",
      description: "Teléfono de prueba con marca escrita.", active: true,
      photo: { name: "marca.png", mimeType: "image/png", buffer: solidPng(64, 48, [20, 140, 90]) },
    });
    await catalogPanel.save.click();
    await expect(catalogPanel.title).toBeVisible();
    expect(await catalogPanel.overflowsHorizontally()).toBe(false);

    // Al crear otro, la marca ya escrita se sugiere.
    await catalogPanel.add.click();
    await catalogPanel.formTitle.waitFor();
    await expect(catalogPanel.brandSuggestion(BRAND)).toHaveCount(1);

    // El cliente la ve en la tarjeta y el detalle, y el filtro «Marca» no existe.
    await shop.open();
    await shop.search.fill(suffix);
    await expect(shop.card(BRAND_NAME)).toBeVisible();
    await expect(shop.cardBrand(BRAND_NAME)).toHaveText(BRAND);
    await expect(shop.brandFilter()).toHaveCount(0);
    // La búsqueda por texto también encuentra por marca.
    await shop.search.fill(BRAND);
    await expect(shop.card(BRAND_NAME)).toBeVisible();
    expect(await shop.overflowsHorizontally()).toBe(false);
    await shop.openDetail(BRAND_NAME);
    await expect(shop.brandAndModel).toContainText(BRAND);
  });

  test("el técnico no ve la pestaña de electrónicos ni puede crear uno", async ({ signInAs, catalogPanel }) => {
    await signInAs("technician");

    await catalogPanel.open();
    await expect(catalogPanel.intercomTab).toHaveAttribute("aria-selected", "true");
    await expect(catalogPanel.electronicsTab).toHaveCount(0);
    await catalogPanel.openNewElectronicByAddress();
    await expect(catalogPanel.forbidden).toBeVisible();
  });
});
