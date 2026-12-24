import { expect, test } from "../fixtures";
import { solidPng } from "../support/images";

// Crea productos y facturas, así que corre con las demás de cierre-*. Va antes de cierre-contrasena (el vendedor
// inicia sesión con la contraseña por defecto) y no depende de otras: solo de que cada rol ya tenga su segundo paso.
test.describe.configure({ mode: "serial" });

const suffix = Date.now().toString(36);
const SPARE = `Fuente de prueba ${suffix}`;
const EQUIPMENT = `Videoportero de prueba ${suffix}`;
const ELECTRONIC = `Bocina de prueba ${suffix}`;
const SPARE_STOCK = 3;
const ELECTRONIC_STOCK = 4;

let electronicId = "";
let repairInvoiceId = "";
let electronicInvoiceId = "";

test.describe("Productos en facturas e inventario (E2E-14, FAC-02, FAC-08)", () => {
  test("el administrador factura en blanco con productos del catálogo: el tipo manda, la existencia baja al emitir y vuelve al anular", async ({
    signInAs, catalogPanel, invoicesPage: invoices, productsApi,
  }) => {
    await signInAs("administrator");

    // Productos ficticios: un repuesto con foto generada, un equipo nuevo y un electrónico, los tres desde el panel.
    await catalogPanel.open();
    await catalogPanel.create({
      name: SPARE, model: `FP-${suffix}`, category: "SparePart", price: "2000", stock: String(SPARE_STOCK), minutes: "0",
      description: "Repuesto ficticio para la prueba.", propertyTypes: [], active: true,
      photo: { name: "repuesto.png", mimeType: "image/png", buffer: solidPng(48, 48, [200, 90, 30]) },
    });
    await expect(catalogPanel.title).toBeVisible();
    await expect(catalogPanel.row(SPARE)).toContainText("RD$2,000");
    await expect(catalogPanel.stock(SPARE)).toHaveText(String(SPARE_STOCK));
    await catalogPanel.create({
      name: EQUIPMENT, model: `FE-${suffix}`, category: "VideoIntercom", price: "6500", stock: "5", minutes: "60",
      description: "Equipo ficticio para la prueba.", propertyTypes: ["House"], active: true,
    });
    await expect(catalogPanel.row(EQUIPMENT)).toBeVisible();
    await catalogPanel.openElectronics();
    await catalogPanel.createElectronic({
      name: ELECTRONIC, model: `FB-${suffix}`, category: "Accessory", price: "1800", stock: String(ELECTRONIC_STOCK), usage: "New",
      description: "Electrónico ficticio para la prueba.", active: true,
    });
    await expect(catalogPanel.row(ELECTRONIC)).toContainText("RD$1,800");
    electronicId = await productsApi.idOf("Electronics", ELECTRONIC);

    // Factura de reparación en blanco: el selector ofrece solo repuestos, con su precio.
    await invoices.openList();
    await invoices.create.click();
    await invoices.sourceBlank.click();
    await expect(invoices.typeButtons()).toHaveCount(3);
    await expect(invoices.blankNote).toBeVisible();
    await invoices.addFromCatalog.click();
    await invoices.catalogSearch.fill(suffix);
    await expect(invoices.catalogProductNamed(SPARE)).toContainText("RD$2,000");
    await expect(invoices.catalogProductNamed(EQUIPMENT)).toHaveCount(0);
    await expect(invoices.catalogProductNamed(ELECTRONIC)).toHaveCount(0);
    await invoices.catalogSearch.fill(EQUIPMENT);
    await expect(invoices.catalogEmpty).toBeVisible();
    await invoices.catalogSearch.fill(SPARE);
    await invoices.catalogProductNamed(SPARE).click();

    // La línea queda con nombre y precio fijos; solo se cambia la cantidad.
    await expect(invoices.lineDescription(0)).toHaveValue(SPARE);
    await expect(invoices.lineDescription(0)).toBeDisabled();
    await expect(invoices.linePrice(0)).toBeDisabled();
    await expect(invoices.lineQuantity(0)).toBeEnabled();
    await invoices.fillCustomer();

    // Pedir más de lo que hay: el servidor lo rechaza con el nombre del producto y nada cambia.
    await invoices.lineQuantity(0).fill(String(SPARE_STOCK + 1));
    await expect(invoices.subtotal).toHaveText("RD$8,000");
    expect(await invoices.overflowsHorizontally()).toBe(false);
    await invoices.issue.click();
    await expect(invoices.formError).toContainText(SPARE);
    await expect(invoices.formError).toContainText(/existencia/i);
    await catalogPanel.open();
    await expect(catalogPanel.stock(SPARE)).toHaveText(String(SPARE_STOCK));

    // Con dos unidades emite y la existencia baja. (El borrador del intento anterior queda sin número.)
    await invoices.openCreate();
    await invoices.sourceBlank.click();
    await invoices.addProductFromCatalog(SPARE);
    await invoices.lineQuantity(0).fill("2");
    await invoices.fillCustomer();
    await invoices.issue.click();
    await expect(invoices.heading).toHaveText(/Factura \d{4}/);
    await expect(invoices.status).toHaveText("Emitida");
    await expect(invoices.subtotalDetail).toContainText("RD$4,000");
    repairInvoiceId = invoices.currentInvoiceId();
    await catalogPanel.open();
    await expect(catalogPanel.stock(SPARE)).toHaveText(String(SPARE_STOCK - 2));

    // Anular devuelve la existencia, una sola vez.
    await invoices.openList();
    await invoices.row(repairInvoiceId).click();
    await invoices.voidButton.click();
    await invoices.voidReason.fill("Prueba de inventario");
    await invoices.voidConfirm.click();
    await expect(invoices.status).toHaveText("Anulada");
    await catalogPanel.open();
    await expect(catalogPanel.stock(SPARE)).toHaveText(String(SPARE_STOCK));

    // Electrónicos: el selector ofrece solo productos de esa área; emitir baja su existencia (anular devolviéndola ya se comprobó con el repuesto).
    await invoices.openCreate();
    await invoices.sourceBlank.click();
    await invoices.invoiceType("Electronics").click();
    await invoices.addFromCatalog.click();
    await invoices.catalogSearch.fill(suffix);
    await expect(invoices.catalogProductNamed(ELECTRONIC)).toContainText("RD$1,800");
    await expect(invoices.catalogProductNamed(SPARE)).toHaveCount(0);
    await expect(invoices.catalogProductNamed(EQUIPMENT)).toHaveCount(0);
    await invoices.catalogProductNamed(ELECTRONIC).click();
    await invoices.fillCustomer();
    await invoices.issue.click();
    await expect(invoices.status).toHaveText("Emitida");
    electronicInvoiceId = invoices.currentInvoiceId();
    expect(await productsApi.stockOf("Electronics", electronicId)).toBe(ELECTRONIC_STOCK - 1);
    expect(await invoices.overflowsHorizontally()).toBe(false);
  });

  test("el técnico ve facturas de reparación y de equipos nuevos, no de electrónicos", async ({ signInAs, invoicesPage: invoices, page }) => {
    await signInAs("technician");
    await invoices.openList();
    await expect(invoices.row(repairInvoiceId)).toBeVisible();
    await expect(invoices.row(electronicInvoiceId)).toHaveCount(0);

    await invoices.create.click();
    await invoices.sourceBlank.click();
    await expect(invoices.typeButtons()).toHaveCount(2);
    await expect(invoices.invoiceType("Electronics")).toHaveCount(0);

    await page.goto(`/panel/facturas/${electronicInvoiceId}`);
    await expect(invoices.loadError).toBeVisible();
  });

  test("el vendedor ve «Facturas» solo de electrónicos, factura con un producto del catálogo y la existencia baja", async ({
    signInAs, invoicesPage: invoices, productsApi,
  }) => {
    await signInAs("salesperson");
    await invoices.openMenu();
    await expect(invoices.menuEntry).toBeVisible();
    await invoices.openList();
    await expect(invoices.row(electronicInvoiceId)).toBeVisible();
    await expect(invoices.row(repairInvoiceId)).toHaveCount(0);
    expect(await invoices.overflowsHorizontally()).toBe(false);

    await invoices.create.click();
    await expect(invoices.typeButtons()).toHaveCount(1);
    await expect(invoices.invoiceType("Electronics")).toHaveAttribute("aria-pressed", "true");
    await expect(invoices.sourceOrder).toHaveCount(0);
    await invoices.addProductFromCatalog(ELECTRONIC);
    await invoices.fillCustomer();
    await invoices.issue.click();
    await expect(invoices.status).toHaveText("Emitida");
    expect(await productsApi.stockOf("Electronics", electronicId)).toBe(ELECTRONIC_STOCK - 2);
  });
});
