import { PanelMenuComponent } from "../components/PanelMenuComponent";
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** Ajustes (/panel/ajustes): negocio, visitas y tarifas, marcas, cuentas y Usuarios. En computadora hay tabla y en celular tarjetas. */
export class SettingsPage {
  readonly title: Locator;
  readonly usersTitle: Locator;
  readonly notice: Locator;
  readonly actionError: Locator;
  readonly dialog: Locator;
  readonly confirm: Locator;
  readonly cancel: Locator;
  readonly changeMyPassword: Locator;
  readonly menuEntry: Locator;
  readonly noPermission: Locator;
  readonly loading: Locator;
  readonly saveButton: Locator;
  readonly saved: Locator;
  readonly saveError: Locator;
  readonly businessSection: Locator;
  readonly ratesSection: Locator;
  readonly brandsSection: Locator;
  readonly accountsSection: Locator;
  readonly noStartPoint: Locator;
  readonly map: Locator;
  readonly mapPin: Locator;
  readonly mapCoordinates: Locator;
  readonly brandName: Locator;
  readonly brandError: Locator;
  readonly addBrandButton: Locator;
  readonly addAccountButton: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId("ajustes-titulo");
    this.usersTitle = page.getByTestId("usuarios-titulo");
    this.notice = page.getByTestId("usuarios-aviso");
    this.actionError = page.getByTestId("usuarios-error-accion");
    this.dialog = page.getByRole("dialog");
    this.confirm = page.getByTestId("usuarios-confirmar");
    this.cancel = page.getByTestId("usuarios-cancelar");
    this.changeMyPassword = page.getByTestId("usuarios-cambiar-contrasena");
    this.menuEntry = page.getByTestId("panel-menu-ajustes");
    this.noPermission = page.getByTestId("panel-sin-permiso");
    this.loading = page.getByTestId("ajustes-cargando");
    this.saveButton = page.getByTestId("ajustes-guardar");
    this.saved = page.getByTestId("ajustes-guardado");
    this.saveError = page.getByTestId("ajustes-error-guardar");
    this.businessSection = page.getByTestId("negocio-seccion");
    this.ratesSection = page.getByTestId("tarifas-seccion");
    this.brandsSection = page.getByTestId("marcas-seccion");
    this.accountsSection = page.getByTestId("cuentas-seccion");
    this.noStartPoint = page.getByTestId("tarifas-sin-punto");
    this.map = page.getByTestId("tarifas-mapa");
    this.mapPin = page.getByTestId("tarifas-mapa-pin");
    this.mapCoordinates = page.getByTestId("tarifas-mapa-coordenadas");
    this.brandName = page.getByTestId("marcas-nombre");
    this.brandError = page.getByTestId("marcas-error");
    this.addBrandButton = page.getByTestId("marcas-agregar");
    this.addAccountButton = page.getByTestId("cuentas-agregar");
  }

  /** En celular abre el menú de áreas; con la barra lateral no hace nada. */
  async openMenu() {
    await new PanelMenuComponent(this.page).open();
  }

  async open() {
    await this.page.goto("/panel/ajustes");
  }

  /** La fila (o tarjeta) visible de ese usuario, buscada por su correo. */
  entry(email: string): Locator {
    return this.page.locator('[data-testid^="usuarios-fila-"]:visible, [data-testid^="usuarios-tarjeta-"]:visible').filter({ hasText: email });
  }

  async expectUserState(email: string, state: "Activo" | "Desactivado") {
    await expect(this.entry(email)).toContainText(state);
  }

  async deactivate(email: string) {
    await this.entry(email).getByRole("button", { name: /^Desactivar a / }).click();
  }

  async activate(email: string) {
    await this.entry(email).getByRole("button", { name: /^Activar a / }).click();
  }

  /** Espera a que Ajustes termine de cargar (el mapa y las secciones). */
  async expectLoaded() {
    await expect(this.ratesSection).toBeVisible();
    await expect(this.loading).toHaveCount(0);
  }

  /** Mueve el mapa con el teclado (las flechas), como lo haría quien no usa el ratón: el punto es el centro. */
  async moveMapWithKeyboard(presses = 3) {
    await this.map.focus();
    for (let i = 0; i < presses; i++) await this.page.keyboard.press("ArrowRight");
  }

  async setRates(values: { base?: string; perKm?: string; coverage?: string; buffer?: string }) {
    const fields = { base: "tarifas-base", perKm: "tarifas-km", coverage: "tarifas-cobertura", buffer: "tarifas-margen" } as const;
    for (const [key, testId] of Object.entries(fields)) {
      const value = values[key as keyof typeof fields];
      if (value !== undefined) await this.page.getByTestId(testId).fill(value);
    }
  }

  rate(field: "base" | "perKm" | "coverage" | "buffer"): Locator {
    return this.page.getByTestId({ base: "tarifas-base", perKm: "tarifas-km", coverage: "tarifas-cobertura", buffer: "tarifas-margen" }[field]);
  }

  rateError(field: "base" | "perKm" | "coverage" | "buffer"): Locator {
    return this.page.getByTestId(`${{ base: "tarifas-base", perKm: "tarifas-km", coverage: "tarifas-cobertura", buffer: "tarifas-margen" }[field]}-error`);
  }

  async fillBusiness(values: { name?: string; email?: string; phone?: string; whatsApp?: string; address?: string }) {
    const fields = { name: "negocio-nombre", email: "negocio-correo", phone: "negocio-telefono", whatsApp: "negocio-whatsapp", address: "negocio-direccion" } as const;
    for (const [key, testId] of Object.entries(fields)) {
      const value = values[key as keyof typeof fields];
      if (value !== undefined) await this.page.getByTestId(testId).fill(value);
    }
  }

  business(field: "name" | "email" | "phone" | "whatsApp" | "address"): Locator {
    return this.page.getByTestId({ name: "negocio-nombre", email: "negocio-correo", phone: "negocio-telefono", whatsApp: "negocio-whatsapp", address: "negocio-direccion" }[field]);
  }

  brand(name: string): Locator {
    return this.page.locator('[data-testid^="marcas-item-"]').filter({ hasText: name });
  }

  async addBrand(name: string) {
    await this.brandName.fill(name);
    await this.addBrandButton.click();
  }

  async removeBrand(name: string) {
    await this.brandsSection.getByRole("button", { name: `Quitar ${name}` }).click();
  }

  /** Agrega una fila nueva y la llena; se guarda con «Guardar cambios». */
  async addAccount(bank: string, number: string, holder: string) {
    await this.addAccountButton.click();
    await this.page.locator('[data-testid^="cuentas-banco-nueva-"]').last().fill(bank);
    await this.page.locator('[data-testid^="cuentas-numero-nueva-"]').last().fill(number);
    await this.page.locator('[data-testid^="cuentas-titular-nueva-"]').last().fill(holder);
  }

  accountRow(bank: string): Locator {
    return this.page.locator('[data-testid^="cuentas-fila-"]').filter({ has: this.page.locator(`input[value="${bank}"]`) });
  }

  async overflowsHorizontally() {
    return this.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  }
}
